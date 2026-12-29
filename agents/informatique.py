import time
import os, json, urllib.request, urllib.error, urllib.parse, base64, re
from datetime import datetime, timezone, timedelta

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]
SITE_URL = os.environ.get("SITE_URL", "https://discount-live.fr")
GH_TOKEN = os.environ.get("GH_TOKEN", "")
GH_REPO = os.environ.get("GITHUB_REPOSITORY", "liveinfohh-byte/ma-boutique")
MODE = os.environ.get("AGENT_MODE", "full")

def sb_get(table, query=""):
    url = f"{SUPABASE_URL}/rest/v1/{table}" + (f"?{query}" if query else "")
    req = urllib.request.Request(url, headers={
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json"
    })
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())

def gh_get_file(path):
    if not GH_TOKEN:
        return ""
    url = f"https://api.github.com/repos/{GH_REPO}/contents/{path}"
    req = urllib.request.Request(url, headers={
        "Authorization": f"Bearer {GH_TOKEN}",
        "Accept": "application/vnd.github+json",
        "User-Agent": "DiscountLive-Agent"
    })
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.loads(r.read().decode())
            if data.get("encoding") == "base64":
                return base64.b64decode(data["content"]).decode("utf-8", errors="ignore")
    except Exception:
        pass
    return ""

def gh_file_exists(path):
    if not GH_TOKEN:
        return None
    url = f"https://api.github.com/repos/{GH_REPO}/contents/{path}"
    req = urllib.request.Request(url, headers={
        "Authorization": f"Bearer {GH_TOKEN}",
        "Accept": "application/vnd.github+json",
        "User-Agent": "DiscountLive-Agent"
    })
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status == 200
    except Exception:
        return False

def check_url(url):
    try:
        req = urllib.request.Request(url, method="GET", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status
    except Exception as e:
        return f"erreur: {e}"

def send_tg(text):
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text[:4000],
        "parse_mode": "HTML"
    }).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data)
    for essai in range(4):  # coupure réseau passagère : on réessaie
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.read()
            break
        except OSError:
            if essai == 3: raise
            time.sleep(5 * (essai + 1))

def parse_date(s):
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None

def has_img(p):
    return bool(p.get("image_url") or p.get("image"))

def has_desc(p):
    return bool((p.get("description") or p.get("desc") or "").strip())

def audit_seo(html, nom_fichier):
    points = []
    score = 0
    total = 0

    # Title
    total += 20
    m = re.search(r"<title>(.*?)</title>", html, re.I | re.S)
    if m:
        titre = m.group(1).strip()
        if 20 <= len(titre) <= 70:
            score += 20
        elif len(titre) > 70:
            points.append(f"{nom_fichier} : title trop long ({len(titre)} car.)")
            score += 10
        else:
            points.append(f"{nom_fichier} : title trop court ({len(titre)} car.)")
            score += 10
    else:
        points.append(f"{nom_fichier} : balise <title> absente")

    # Meta description
    total += 20
    m = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\'](.*?)["\']', html, re.I | re.S)
    if m:
        desc = m.group(1).strip()
        if 100 <= len(desc) <= 170:
            score += 20
        else:
            points.append(f"{nom_fichier} : meta description trop {'longue' if len(desc) > 170 else 'courte'} ({len(desc)} car.)")
            score += 10
    else:
        points.append(f"{nom_fichier} : meta description absente")

    # Canonical
    total += 15
    if re.search(r'<link[^>]+rel=["\']canonical["\']', html, re.I):
        score += 15
    else:
        points.append(f"{nom_fichier} : balise canonical absente")

    # Open Graph
    total += 15
    og_count = 0
    for prop in ["og:title", "og:description", "og:image"]:
        if re.search(rf'property=["\']{prop}["\']', html, re.I):
            og_count += 1
    score += og_count * 5
    if og_count < 3:
        points.append(f"{nom_fichier} : Open Graph incomplet ({og_count}/3)")

    # Données structurées : Product sur une fiche produit, boutique/site sur les autres pages
    total += 30
    attendu = "Product" if "produit" in nom_fichier else "(ClothingStore|Store|WebSite|Organization|CollectionPage|ItemList)"
    if re.search(r'application/ld\+json', html, re.I) and re.search(r'"@type"\s*:\s*"' + attendu + '"', html, re.I):
        score += 30
    else:
        points.append(f"{nom_fichier} : données structurées (JSON-LD) absentes")

    return score, total, points


# ======================= CONTRÔLES RENFORCÉS =======================
import ssl, socket
from urllib.parse import urljoin, urlparse

CLE_PUBLIQUE = "sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG"  # déjà publique dans script.js


def lire(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "DiscountLive-Agent"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:
        return f"erreur: {e}", ""


def jours_avant_expiration_ssl(host):
    ctx = ssl.create_default_context()
    with socket.create_connection((host, 443), timeout=15) as sock:
        with ctx.wrap_socket(sock, server_hostname=host) as ss:
            fin = datetime.strptime(ss.getpeercert()["notAfter"], "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
    return (fin - datetime.now(timezone.utc)).days


def controles_renforces(now, prods, commandes, rouges, jaunes, infos):
    host = urlparse(SITE_URL).netloc

    # 1. Certificat HTTPS
    try:
        j = jours_avant_expiration_ssl(host)
        if j < 14: rouges.append(f"Certificat HTTPS expire dans {j} jours")
        else: infos.append(f"🔐 HTTPS valide encore {j} jours")
    except Exception as e:
        rouges.append(f"Certificat HTTPS illisible : {e}")

    # 2. Liens cassés : toutes les pages du sitemap + chaque lien/image interne qu'elles contiennent
    st, sm = lire(SITE_URL + "/sitemap.xml")
    pages = re.findall(r"<loc>(.*?)</loc>", sm) if st == 200 else []
    if not pages:
        rouges.append("sitemap.xml illisible ou vide")
    for extra in ["/", "/404.html", "/script.js", "/style.css", "/retours.js", "/extras.js", "/marketing.js", "/animations.js", "/plus.js", "/categories.js", "/collection.js", "/robots.txt"]:
        u = SITE_URL + extra
        if u not in pages: pages.append(u)
    deja, casses, lents = set(), [], []
    for page in pages:
        t0 = datetime.now(timezone.utc)
        st, html = lire(page)
        duree = (datetime.now(timezone.utc) - t0).total_seconds()
        if st != 200 and not page.endswith("/404.html"):
            casses.append(f"{page} → {st}")
            continue
        if duree > 3: lents.append(f"{page} ({duree:.1f} s)")
        if page.endswith(".html") or page.endswith("/"):
            if "/produit/" in page:
                if '"@type": "Product"' not in html and '"@type":"Product"' not in html:
                    jaunes.append(f"SEO — {page} sans données Product")
                if not re.search(r'<meta[^>]+name="description"', html): jaunes.append(f"SEO — {page} sans meta description")
            for lien in re.findall(r'(?:href|src)="([^"#]+)"', html):
                if lien.startswith(("mailto:", "tel:", "javascript:", "data:")): continue
                u = urljoin(page, lien)
                if urlparse(u).netloc != host or u in deja: continue
                deja.add(u)
                s2, _ = lire(u)
                if s2 != 200: casses.append(f"{u} (lien depuis {urlparse(page).path or '/'}) → {s2}")
    for c in casses[:10]: rouges.append(f"Lien cassé : {c}")
    for l in lents[:5]: jaunes.append(f"Page lente : {l}")
    infos.append(f"🔗 {len(pages)} pages et {len(deja)} liens internes vérifiés")

    # 3. Ce qu'un inconnu peut voir (clé publique)
    for t in ["commandes", "factures", "newsletter", "retours", "mails_a_valider"]:
        try:
            req = urllib.request.Request(f"{SUPABASE_URL}/rest/v1/{t}?select=*&limit=1",
                headers={"apikey": CLE_PUBLIQUE, "Authorization": f"Bearer {CLE_PUBLIQUE}"})
            with urllib.request.urlopen(req, timeout=15) as r:
                if json.loads(r.read().decode() or "[]"):
                    rouges.append(f"FUITE : la table « {t} » est lisible par le public !")
        except Exception:
            pass

    # 4. Agents GitHub en échec sur 24 h
    if GH_TOKEN:
        try:
            depuis = (now - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M:%SZ")
            def executions(filtre="", robot="", nombre=100):
                req = urllib.request.Request(
                    f"https://api.github.com/repos/{GH_REPO}/actions/{robot}runs?per_page={nombre}&created=%3E{depuis}{filtre}",
                    headers={"Authorization": f"Bearer {GH_TOKEN}", "Accept": "application/vnd.github+json", "User-Agent": "DiscountLive-Agent"})
                with urllib.request.urlopen(req, timeout=20) as r:
                    return json.loads(r.read().decode())
            echecs, derniere = {}, {}
            racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            for run in executions("&status=failure").get("workflow_runs", []):  # du plus récent au plus ancien
                if not os.path.exists(os.path.join(racine, str(run.get("path") or "").split("@")[0])):
                    continue  # robot supprimé depuis : son ancien échec n'a plus d'importance
                nom = run.get("name")
                echecs.setdefault(nom, []).append(run.get("created_at") or "")
                if nom not in derniere:  # sa dernière réussite, demandée pour lui seul (la liste générale est trop courte)
                    ok = executions("&status=success", f"workflows/{run.get('workflow_id')}/", 1).get("workflow_runs", [])
                    derniere[nom] = ok[0].get("created_at") or "" if ok else ""
            for nom, dates in echecs.items():
                n = len(dates)
                if derniere.get(nom, "") < dates[0]:  # rien de réussi depuis le dernier échec
                    rouges.append(f"Agent « {nom} » en panne ({n} échec(s) en 24 h)")
                elif n >= 3:
                    jaunes.append(f"Agent « {nom} » : {n} échecs en 24 h, mais il remarche")
                else:
                    infos.append(f"🤖 Agent « {nom} » : {n} échec(s) en 24 h, réglé depuis")
            if not echecs: infos.append(f"🤖 {executions().get('total_count', 0)} exécutions d'agents en 24 h, aucune en échec")
        except Exception as e:
            jaunes.append(f"Impossible de lire l'état des agents : {e}")

    # 5. Promesses faites aux clientes
    for c in commandes:
        num = c.get("numero_commande") or "?"
        statut = (c.get("statut") or "").lower()
        cree = parse_date(c.get("created_at") or "")
        paye = parse_date(c.get("paye_le") or "") or cree
        # 24 h pour expédier, dimanche non compté (jour ajouté si un dimanche tombe dans le délai)
        delai = timedelta(hours=24)
        if paye and any((paye + timedelta(days=j)).weekday() == 6 for j in (0, 1)): delai += timedelta(hours=24)
        encaissee = statut.startswith(("pay", "en pr", "exp", "livr"))  # payée, colis prêt, expédiée
        if encaissee and not c.get("tracking") and paye and now - paye > delai:
            rouges.append(f"{num} payée depuis plus de {int(delai.total_seconds() // 3600)} h sans n° de suivi (promesse « expédié sous 24 h »)")
        if "attente" in statut and cree and now - cree > timedelta(hours=3):
            rouges.append(f"{num} en attente depuis plus de 3 h : l'agent stock/paniers ne l'a pas annulée")
        if encaissee and not c.get("facture_envoyee", True) and paye and now - paye > timedelta(hours=1):
            jaunes.append(f"{num} payée sans facture envoyée depuis plus d'1 h")
    try:
        for r in sb_get("retours", "select=numero_retour,statut,created_at&statut=in.(%22Demand%C3%A9%22,%22Re%C3%A7u%22)") or []:
            cree = parse_date(r.get("created_at") or "")
            if not cree: continue
            age = (now - cree).days
            if r.get("statut") == "Reçu" and age >= 10:
                rouges.append(f"Retour {r['numero_retour']} reçu mais pas remboursé depuis {age} j (limite légale 14 j)")
            elif r.get("statut") == "Demandé" and age >= 5:
                jaunes.append(f"Retour {r['numero_retour']} en attente depuis {age} j")
    except Exception as e:
        jaunes.append(f"Retours illisibles : {e}")

    # 6. Cohérence du stock (total ≠ somme des couleurs)
    for p in prods:
        try:
            cols = json.loads(p.get("couleurs") or "[]") or []
        except Exception:
            cols = []
        for c in cols:
            t = c.get("tailles")
            if isinstance(t, dict) and t and sum(int(v or 0) for v in t.values()) != int(c.get("stock") or 0):
                rouges.append(f"Stock incohérent « {p.get('nom')} / {c.get('nom')} » : {c.get('stock')} pour la couleur, {sum(int(v or 0) for v in t.values())} dans les tailles")
            elif isinstance(t, dict):
                for taille, q in t.items():
                    if int(q or 0) == 0 and int(c.get("stock") or 0) > 0:
                        jaunes.append(f"Rupture : « {p.get('nom')} » {c.get('nom')} taille {taille}")
        if cols:
            somme = sum(int(c.get("stock") or 0) for c in cols)
            if somme != int(p.get("stock") or 0):
                rouges.append(f"Stock incohérent « {p.get('nom')} » : {p.get('stock')} au total, {somme} dans les couleurs")
        if str(p.get("image_url") or "").startswith("data:"):
            jaunes.append(f"Photo de « {p.get('nom')} » stockée dans la base (lourde) : la renvoyer depuis l'admin")


def main():
    now = datetime.now(timezone.utc)
    status = check_url(SITE_URL)

    if MODE == "urgent":
        pannes = []
        if status != 200: pannes.append(f"Site inaccessible → {status}")
        for f in ["/script.js", "/style.css"]:
            st = check_url(SITE_URL + f)
            if st != 200: pannes.append(f"{f} → {st}")
        try:
            sb_get("produits", "select=id&limit=1")
        except Exception as e:
            pannes.append(f"Base Supabase injoignable : {e}")
        if pannes:
            send_tg("🚨 <b>ALERTE URGENTE</b>\n" + "\n".join(f"• {p}" for p in pannes))
        return

    rouges, jaunes, idees, infos = [], [], [], []
    infos.append(f"🌐 Site : {'OK (200)' if status == 200 else status}")
    if status != 200:
        rouges.append(f"Site {SITE_URL} inaccessible → {status}")

    try:
        prods = sb_get("produits", "select=*")
    except Exception as e:
        send_tg(f"🚨 <b>Supabase injoignable</b>\n{e}")
        return

    commandes = sb_get("commandes", "select=*&order=created_at.desc&limit=500") or []
    codes = sb_get("codes_live", "select=*&limit=500") or []
    avis = sb_get("avis_clients", "select=*&limit=200") or []

    script_js = gh_get_file("script.js")
    index_html = gh_get_file("index.html")
    lives_html = gh_get_file("lives.html")
    style_css = gh_get_file("style.css")
    robots = gh_file_exists("robots.txt")
    sitemap = gh_file_exists("sitemap.xml")

    infos.append(f"📦 Code : script.js {len(script_js)//1024} Ko | index.html {len(index_html)//1024} Ko | style.css {len(style_css)//1024} Ko")
    if not script_js:
        jaunes.append("Impossible de lire script.js (vérifie GH_TOKEN)")

    ruptures = 0
    for p in prods:
        nom = p.get("nom") or "?"
        if not has_img(p): rouges.append(f"Produit « {nom} » sans image")
        if not has_desc(p): jaunes.append(f"Produit « {nom} » sans description")
        if float(p.get("prix") or 0) <= 0: rouges.append(f"Produit « {nom} » prix ≤ 0")
        st = int(p.get("stock") or 0)
        if st < 0: rouges.append(f"Produit « {nom} » stock négatif ({st})")
        elif st == 0:
            ruptures += 1
            if p.get("en_vedette"): rouges.append(f"Produit en vedette épuisé : {nom}")
        elif st <= 2: jaunes.append(f"Stock faible : « {nom} » (reste {st})")
    if ruptures: jaunes.append(f"{ruptures} produit(s) en rupture de stock")

    bloques, payees_sans_suivi, ca_paye = 0, 0, 0
    vus = set()
    for c in commandes:
        num = c.get("numero_commande") or "?"
        if num in vus: rouges.append(f"Doublon numero_commande : {num}")
        vus.add(num)
        statut = (c.get("statut") or "").lower()
        cree = parse_date(c.get("created_at") or "")
        if "attente" in statut and cree and now - cree > timedelta(hours=2): bloques += 1
        if statut.startswith(("pay", "en pr", "exp", "livr")):
            if not c.get("tracking"): payees_sans_suivi += 1
            try: ca_paye += float(str(c.get("total") or 0).replace("€","").replace(",",".").strip())
            except Exception: pass
    if bloques: jaunes.append(f"{bloques} commande(s) bloquée(s) > 2h en attente")
    infos.append(f"🛒 {len(commandes)} commandes • CA payé : {ca_paye:.2f} €")

    codes_dormants = 0
    for c in codes:
        cree = parse_date(c.get("created_at") or "")
        if not c.get("utilise") and cree and now - cree > timedelta(hours=24): codes_dormants += 1
    if codes_dormants: rouges.append(f"{codes_dormants} code(s) Live non utilisé(s) depuis 24 h (ils devraient être supprimés après 2 h)")

    avis_attente = [a for a in avis if not a.get("approuve")]
    if avis_attente: jaunes.append(f"{len(avis_attente)} avis client(s) à approuver")
    mauvais = [a for a in avis if int(a.get("note") or 5) <= 3]
    if mauvais: jaunes.append(f"{len(mauvais)} avis client(s) avec note ≤ 3")

    if script_js:
        if len(script_js) > 80*1024: jaunes.append(f"script.js pèse {len(script_js)//1024} Ko : à découper")
        if "console.log(" in script_js: jaunes.append("Des console.log traînent dans script.js")
        if "TODO" in script_js or "FIXME" in script_js: jaunes.append("Des TODO/FIXME traînent dans script.js")
        if "sb_secret_" in script_js or "service_role" in script_js: rouges.append("Clé secrète Supabase exposée dans script.js !")
        if "sb_publishable_" not in script_js: jaunes.append("Clé publique Supabase introuvable dans script.js")

    controles_renforces(now, prods, commandes, rouges, jaunes, infos)

    # SEO
    seo_score = 0
    seo_total = 0
    seo_details = []
    for html, nom in [(index_html, "index.html"), (lives_html, "lives.html")]:
        if html:
            s, t, pts = audit_seo(html, nom)
            seo_score += s
            seo_total += t
            seo_details.extend(pts)
    if seo_total:
        pourcentage = round(100 * seo_score / seo_total)
        infos.append(f"🔍 SEO : {pourcentage}/100")
        for p in seo_details[:6]:
            jaunes.append(f"SEO — {p}")
    else:
        jaunes.append("SEO : impossible d'analyser (fichiers HTML non lus)")

    if robots is None:
        jaunes.append("robots.txt : non vérifié (GH_TOKEN manquant)")
    elif robots is False:
        jaunes.append("robots.txt absent")
    if sitemap is None:
        jaunes.append("sitemap.xml : non vérifié (GH_TOKEN manquant)")
    elif sitemap is False:
        jaunes.append("sitemap.xml absent")

    noms_vendus = set()
    for c in commandes:
        arts = c.get("articles") or []
        if isinstance(arts, str):
            try: arts = json.loads(arts)
            except Exception: arts = []
        for a in arts: noms_vendus.add((a.get("nom") or "").strip().lower())
    jamais_vendus = [p.get("nom") for p in prods if (p.get("nom") or "").lower() not in noms_vendus]
    if jamais_vendus: idees.append(f"Jamais vendu : « {jamais_vendus[0]} » → à mettre en avant dans un live")
    if not any(p.get("en_vedette") for p in prods): idees.append("Aucun produit en vedette : en activer un avant le prochain live")
    if avis_attente: idees.append("Approuver les avis clients pour renforcer la preuve sociale")
    if len(commandes) >= 5: idees.append("Lancer un code promo -10 % pour les clientes fidèles")

    def render(titre, items):
        if not items: return f"{titre} : aucun 🎉"
        return titre + " :\n" + "\n".join(f"• {x}" for x in items[:15])

    msg = [
        f"🛠️ <b>Audit complet Discount Live</b> — {len(rouges)} problème(s) critique(s)"
        f" — {now.strftime('%d/%m/%Y')}",
        *infos, "",
        render("🔴 À corriger aujourd'hui", rouges), "",
        render("🟡 À améliorer cette semaine", jaunes), "",
        render("🟢 Idées à tester", idees),
    ]
    send_tg("\n".join(msg))

    print("Audit terminé.")  # la sauvegarde a son propre robot : agents/sauvegarde.py

if __name__ == "__main__":
    main()

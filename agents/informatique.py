import os, json, urllib.request, urllib.parse, base64, re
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
    with urllib.request.urlopen(req) as r:
        return r.read()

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

    # JSON-LD Product
    total += 30
    if re.search(r'application/ld\+json', html, re.I) and re.search(r'"@type"\s*:\s*"Product"', html, re.I):
        score += 30
    else:
        points.append(f"{nom_fichier} : pas de données structurées Product (JSON-LD)")

    return score, total, points

def main():
    now = datetime.now(timezone.utc)
    status = check_url(SITE_URL)

    if MODE == "urgent":
        if status != 200:
            send_tg(f"🚨 <b>ALERTE URGENTE</b> — Site inaccessible : {SITE_URL} → {status}")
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
        if "pay" in statut:
            if not c.get("tracking"): payees_sans_suivi += 1
            try: ca_paye += float(str(c.get("total") or 0).replace("€","").replace(",",".").strip())
            except Exception: pass
    if bloques: jaunes.append(f"{bloques} commande(s) bloquée(s) > 2h en attente")
    if payees_sans_suivi: jaunes.append(f"{payees_sans_suivi} commande(s) payée(s) sans n° de suivi")
    infos.append(f"🛒 {len(commandes)} commandes • CA payé : {ca_paye:.2f} €")

    codes_dormants = 0
    for c in codes:
        cree = parse_date(c.get("created_at") or "")
        if not c.get("utilise") and cree and now - cree > timedelta(hours=24): codes_dormants += 1
    if codes_dormants: jaunes.append(f"{codes_dormants} code(s) Live non utilisé(s) depuis 24h")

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
    idees.append("Ajouter un compteur « Plus que X en stock » sur les fiches produits")
    idees.append("Ajouter une page FAQ (livraison, retours, tailles)")

    def render(titre, items):
        if not items: return f"{titre} : aucun 🎉"
        return titre + " :\n" + "\n".join(f"• {x}" for x in items[:15])

    msg = [
        f"🛠️ <b>Audit sérieux Discount Live</b> — {now.strftime('%d/%m/%Y')}",
        *infos, "",
        render("🔴 À corriger aujourd'hui", rouges), "",
        render("🟡 À améliorer cette semaine", jaunes), "",
        render("🟢 Idées à tester", idees),
    ]
    send_tg("\n".join(msg))

    backup = {
        "date": now.isoformat(),
        "produits": prods,
        "commandes": commandes,
        "codes_live": codes,
        "avis_clients": avis,
    }
    os.makedirs("backup", exist_ok=True)
    with open(f"backup/sauvegarde-{now.strftime('%Y-%m-%d')}.json", "w", encoding="utf-8") as f:
        json.dump(backup, f, ensure_ascii=False, indent=2)
    print("Audit terminé et sauvegarde écrite.")

if __name__ == "__main__":
    main()

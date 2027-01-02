"""Générateur SEO : une page par produit + page collection + sitemap.

Lit les produits dans Supabase et écrit des pages HTML statiques que Google peut indexer.
Lancé par GitHub Actions (toutes les 6 h et à la demande). Usage local :
    python agents/pages_produits.py --json produits.json
"""
import os, re, sys, json, html, base64, unicodedata, urllib.request, urllib.parse
from datetime import datetime, timezone
import reseau  # réessaie tout seul en cas de coupure

SITE = "https://discount-live.fr"
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVRAISON_MIN = 4.90
# Tarif le moins cher par pays (même grille que la boutique, section 15 de extras.js)
TARIFS_PAYS = [("FR", 4.90), ("BE", 5.90), ("LU", 5.90), ("DE", 7.90), ("ES", 7.90), ("CH", 19.90)]


def charger_produits():
    if "--json" in sys.argv:
        return json.load(open(sys.argv[sys.argv.index("--json") + 1], encoding="utf-8"))
    url = os.environ["SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    req = urllib.request.Request(
        f"{url}/rest/v1/produits?select=*&order=created_at.desc",
        headers={"apikey": key, "Authorization": f"Bearer {key}", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def slugify(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-") or "produit"


ORDRE_TAILLES = ["XXS", "XS", "S", "S/M", "M", "M/L", "L", "L/XL", "XL", "XXL", "2XL", "XXXL", "3XL", "4XL", "5XL"]


def trier_tailles(liste):
    """S, M, L… ou 36, 38, 40…, quel que soit l'ordre de saisie dans l'admin."""
    def rang(t):
        if t.upper() in ORDRE_TAILLES:
            return ORDRE_TAILLES.index(t.upper())
        m = re.match(r"\d+", t)
        return 100 + int(m.group()) if m else 9999
    return sorted(liste, key=rang)


def couleurs(p):
    try:
        c = json.loads(p.get("couleurs") or "[]")
        return c if isinstance(c, list) else []
    except Exception:
        return []


def stock_total(p):
    cs = couleurs(p)
    if cs:
        return sum(int(c.get("stock") or 0) for c in cs)
    return int(p.get("stock") or 0)


def image_publique(p, ref, slug):
    """Renvoie une URL absolue d'image. Les anciennes images en base64 sont écrites dans /img."""
    src = (p.get("image_url") or "").strip()
    if not src:
        cs = couleurs(p)
        src = (cs[0].get("image") if cs else "") or ""
    if src.startswith("data:image"):
        m = re.match(r"data:image/(\w+);base64,(.*)", src, re.S)
        if not m:
            return f"{SITE}/og-image.jpg"
        ext = {"jpeg": "jpg"}.get(m.group(1), m.group(1))
        nom = f"p-{slug}.{ext}"
        os.makedirs(os.path.join(RACINE, "img"), exist_ok=True)
        with open(os.path.join(RACINE, "img", nom), "wb") as f:
            f.write(base64.b64decode(m.group(2)))
        return f"{SITE}/img/{nom}"
    if src.startswith("/"):
        return SITE + src
    if src.startswith("http"):
        return src
    return f"{SITE}/og-image.jpg"



SUPABASE_PUBLIC = "https://gkubrzlkurovvrhjsbwt.supabase.co"
CLE_PUBLIQUE = "sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG"  # déjà publique dans script.js


def script_stock_direct(ref):
    """Petit script : la page affiche le stock et le prix en direct (sans attendre la régénération)."""
    filtre = ("id=eq." + ref[4:]) if ref.startswith("PRD-") and ref[4:].isdigit() else ("ref_code=eq." + urllib_quote(ref))
    return ("<script>(function(){fetch('" + SUPABASE_PUBLIC + "/rest/v1/produits?select=stock,prix,couleurs&" + filtre + "',"
            "{headers:{apikey:'" + CLE_PUBLIQUE + "',Authorization:'Bearer " + CLE_PUBLIQUE + "'}})"
            ".then(function(r){return r.json()}).then(function(d){if(!d||!d[0])return;var p=d[0],s=Number(p.stock)||0;"
            "try{var c=JSON.parse(p.couleurs||'[]');if(c.length)s=c.reduce(function(a,x){return a+(Number(x.stock)||0)},0)}catch(e){}"
            "var et=document.querySelector('.pp-etat');if(et)et.textContent=s>3?'En stock':(s>0?'Dernières pièces':'Épuisé — revient bientôt en live');"
            "var pr=document.querySelector('.pp-prix');if(pr)pr.textContent=Number(p.prix).toFixed(2).replace('.',',')+' €';"
            "}).catch(function(){})})();</script>")

def page_produit(p, ref, slug, img):
    e = html.escape
    nom = p.get("nom") or "Article"
    prix = float(p.get("prix") or 0)
    det = p.get("details") if isinstance(p.get("details"), dict) else {}
    sur = lambda u: u if isinstance(u, str) and u.startswith("https://") else ""
    plus = [u for u in (det.get("photos") or []) if sur(u) and u != img][:6]
    video, apercu = sur(det.get("video")), sur(det.get("apercu"))
    tailles = trier_tailles([t.strip() for t in (p.get("tailles") or "Unique").split(",") if t.strip()])
    cs = couleurs(p)
    stock = stock_total(p)
    dispo = "https://schema.org/InStock" if stock > 0 else "https://schema.org/OutOfStock"
    desc_brute = (p.get("description") or "").strip()
    desc = desc_brute or (
        f"{nom}, pièce de prêt-à-porter féminin présentée en live TikTok par Discount Live. "
        f"Tailles : {', '.join(tailles)}. Expédition sous 24 h, retours sous 14 jours."
    )
    url = f"{SITE}/produit/{slug}.html"
    ld = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": nom,
        "image": [img] + plus,
        "description": desc[:500],
        "sku": ref,
        "brand": {"@type": "Brand", "name": "DISCOUNT LIVE"},
        "offers": {
            "@type": "Offer",
            "url": url,
            "priceCurrency": "EUR",
            "price": f"{prix:.2f}",
            "availability": dispo,
            "itemCondition": "https://schema.org/NewCondition",
            "seller": {"@type": "Organization", "name": "DISCOUNT LIVE"},
            "shippingDetails": [
                {"@type": "OfferShippingDetails",
                 "shippingRate": {"@type": "MonetaryAmount", "value": "%.2f" % tarif, "currency": "EUR"},
                 "shippingDestination": {"@type": "DefinedRegion", "addressCountry": pays}}
                for pays, tarif in TARIFS_PAYS
            ],
            "hasMerchantReturnPolicy": {
                "@type": "MerchantReturnPolicy",
                "applicableCountry": [pays for pays, _ in TARIFS_PAYS],
                "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
                "merchantReturnDays": 14,
                "returnMethod": "https://schema.org/ReturnByMail",
                "returnFees": "https://schema.org/ReturnFeesCustomerResponsibility",
            },
        },
    }
    if cs:
        ld["color"] = ", ".join(c.get("nom", "") for c in cs if c.get("nom"))
    fil = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Boutique", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Collection", "item": SITE + "/collection.html"},
            {"@type": "ListItem", "position": 3, "name": nom, "item": url},
        ],
    }
    pastilles = "".join(f'<span class="pp-size">{e(t)}</span>' for t in tailles)
    teintes = "".join(
        f'<span class="pp-col"><i style="background:{e(c.get("hex") or "#ccc")}"></i>{e(c.get("nom") or "")}</span>' for c in cs
    )
    galerie = "".join(f'<img src="{e(u)}" alt="{e(nom)}, photo {i + 2}" loading="lazy" style="display:block;width:100%;height:auto;margin-top:10px">' for i, u in enumerate(plus))
    if video:
        galerie += f'<video src="{e(video)}" poster="{e(apercu)}" controls muted loop playsinline preload="none" aria-label="Vidéo : {e(nom)}" style="display:block;width:100%;height:auto;margin-top:10px;border-radius:14px"></video>'
    precisions = "".join(f'<p class="pp-desc"><strong>{l} :</strong> {e(str(det[k]))}</p>' for k, l in (("mannequin", "Mannequin"), ("matiere", "Matière"), ("longueur", "Longueur")) if det.get(k))
    coupe = {"petit": "taille petit, prenez une taille au-dessus", "normal": "taille normalement", "grand": "taille grand, prenez une taille en dessous"}.get(str(det.get("coupe")))
    if coupe and tailles and [t.lower() for t in tailles] != ["unique"]:
        precisions += f'<p class="pp-desc"><strong>Coupe :</strong> {coupe}</p>'
    etat = "En stock" if stock > 3 else (f"Dernières pièces" if stock > 0 else "Épuisé — revient bientôt en live")
    commande = f"/?produit={urllib_quote(ref)}"
    prix_fr = f"{prix:.2f}".replace(".", ",")
    titre = f"{nom} — {prix_fr} € | DISCOUNT LIVE"
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{e(titre)}</title>
<meta name="description" content="{e(desc[:155])}">
<meta name="robots" content="{robots()}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="product">
<meta property="og:title" content="{e(nom)} — DISCOUNT LIVE">
<meta property="og:description" content="{e(desc[:155])}">
<meta property="og:image" content="{e(img)}">
<meta property="og:url" content="{url}">
<meta property="product:price:amount" content="{prix:.2f}">
<meta property="product:price:currency" content="EUR">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="apple-mobile-web-app-title" content="Discount Live">
<meta name="theme-color" content="#161616">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&family=Playfair+Display:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css?v=822">
<link rel="stylesheet" href="/seo.css?v=4">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False).replace(chr(60), chr(92)+"u003c")}</script>
<script type="application/ld+json">{json.dumps(fil, ensure_ascii=False).replace(chr(60), chr(92)+"u003c")}</script>
<script src="/attente.js?v=10"></script>
</head>
<body>
<div class="banner">POINT RELAIS OFFERT DÈS 100 € EN FRANCE • EXPÉDITION 24 H</div>
<script src="/bandeau.js?v=1"></script>
<header>
  <div class="header-top">
    <button class="icon-btn" onclick="location.href='/#compte'" aria-label="Compte"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></button>
    <a class="logo" href="/" style="text-decoration:none;color:inherit">DISCOUNT LIVE</a>
    <button class="icon-btn cart-btn" onclick="location.href='/#panier'" aria-label="Panier"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></button>
  </div>
  <nav class="nav-row">
    <button class="btn" onclick="location.href='/#code'">Code Live</button>
    <button class="btn" onclick="location.href='/collection.html'">Collection</button>
    <a href="https://www.tiktok.com/@discountlive.fr" target="_blank" class="btn"><span class="live-dot"></span>Rejoindre le Live</a>
  </nav>
</header>
<main class="pp">
  <nav class="pp-fil" aria-label="Fil d'Ariane"><a href="/">Boutique</a> › <a href="/collection.html">Collection</a> › <span>{e(nom)}</span></nav>
  <div class="pp-grid">
    <div class="pp-img"><img src="{e(img)}" alt="{e(nom)}" width="650" height="650">{galerie}</div>
    <div class="pp-info">
      <h1>{e(nom)}</h1>
      <p class="pp-prix">{prix_fr} €</p>
      <p class="pp-etat">{e(etat)}</p>
      <p class="pp-desc">{e(desc)}</p>{precisions}
      <p class="pp-lbl">Tailles</p><div class="pp-sizes">{pastilles}</div>
      {('<p class="pp-lbl">Couleurs</p><div class="pp-cols">' + teintes + '</div>') if cs else ''}
      <a class="btn btn-full pp-cta" href="{commande}">Commander sur la boutique</a>
      <ul class="pp-trust"><li>Expédition sous 24 h</li><li>Retours sous 14 jours</li><li>Paiement sécurisé</li></ul>
    </div>
  </div>
  <p class="pp-back"><a href="/collection.html">← Toute la collection</a> • <a href="https://www.tiktok.com/@discountlive.fr" rel="noopener" target="_blank">Nos lives TikTok</a></p>
</main>
<footer class="pp-foot">DISCOUNT LIVE • <a href="mailto:contact@discount-live.fr">contact@discount-live.fr</a></footer>
{script_stock_direct(ref)}
</body>
</html>
"""


def urllib_quote(s):
    return urllib.parse.quote(s or "", safe="")


def page_collection(items):
    e = html.escape
    cartes = "".join(
        f'<a class="pc-card" href="/produit/{s}.html"><img src="{e(img)}" alt="{e(p.get("nom") or "")}" loading="lazy">'
        f'<span class="pc-nom">{e(p.get("nom") or "")}</span><span class="pc-prix">{("%.2f" % float(p.get("prix") or 0)).replace(".", ",")} €</span></a>'
        for p, ref, s, img in items
    )
    liste = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "url": f"{SITE}/produit/{s}.html", "name": p.get("nom") or ""}
            for i, (p, ref, s, img) in enumerate(items)
        ],
    }
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Collection prêt-à-porter femme — robes, blouses, ensembles | DISCOUNT LIVE</title>
<meta name="description" content="Toute la collection Discount Live : robes, blouses, ensembles et pièces présentées en live TikTok. Expédition 24 h, retours 14 jours.">
<meta name="robots" content="{robots()}">
<link rel="canonical" href="{SITE}/collection.html">
<meta property="og:title" content="Collection — DISCOUNT LIVE">
<meta property="og:image" content="{SITE}/og-image.jpg">
<meta property="og:url" content="{SITE}/collection.html">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="apple-mobile-web-app-title" content="Discount Live">
<meta name="theme-color" content="#161616">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&family=Playfair+Display:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css?v=822">
<link rel="stylesheet" href="/seo.css?v=4">
<script type="application/ld+json">{json.dumps(liste, ensure_ascii=False).replace(chr(60), chr(92)+"u003c")}</script>
<script src="/attente.js?v=10"></script>
</head>
<body>
<div class="banner">POINT RELAIS OFFERT DÈS 100 € EN FRANCE • EXPÉDITION 24 H</div>
<script src="/bandeau.js?v=1"></script>
<header>
  <div class="header-top">
    <button class="icon-btn" onclick="location.href='/#compte'" aria-label="Compte"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></button>
    <a class="logo" href="/" style="text-decoration:none;color:inherit">DISCOUNT LIVE</a>
    <button class="icon-btn cart-btn" onclick="location.href='/#panier'" aria-label="Panier"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></button>
  </div>
  <nav class="nav-row">
    <button class="btn" onclick="location.href='/#code'">Code Live</button>
    <button class="btn" onclick="location.href='/collection.html'">Collection</button>
    <a href="https://www.tiktok.com/@discountlive.fr" target="_blank" class="btn"><span class="live-dot"></span>Rejoindre le Live</a>
  </nav>
</header>
<main class="pp">
  <nav class="pp-fil" aria-label="Fil d'Ariane"><a href="/">Boutique</a> › <span>Collection</span></nav>
  <h1 class="pc-titre">La collection</h1>
  <p class="pc-intro">Robes, blouses et ensembles présentés en direct sur TikTok. Pièces en quantité limitée.</p>
  <div class="pc-grid">{cartes}</div>
</main>
<footer class="pp-foot">DISCOUNT LIVE • <a href="mailto:contact@discount-live.fr">contact@discount-live.fr</a></footer>
</body>
</html>
"""


def boutique_ouverte():
    """Lit l'interrupteur de la page d'attente (attente.js) : une seule chose à changer le jour de l'ouverture."""
    try:
        return "BOUTIQUE_OUVERTE = true" in open(os.path.join(RACINE, "attente.js"), encoding="utf-8").read()
    except OSError:
        return True


def robots():
    """Avant l'ouverture, les articles sont des exemples : on demande à Google et aux IA de ne pas les retenir."""
    return "index, follow, max-image-preview:large" if boutique_ouverte() else "noindex, follow"


OUVERTURE = "fin janvier 2027"  # période annoncée aux moteurs de recherche et aux IA, comme sur la page d'attente
QUESTION = "Quand ouvre la boutique Discount Live ?"
REPONSE = (f"La boutique en ligne discount-live.fr ouvre {OUVERTURE}. Rien n'est encore en vente. "
           "En attendant, vous pouvez vous inscrire sur la page d'accueil pour être prévenue de l'ouverture et suivre @discountlive.fr sur TikTok.")


def annonce_ouverture(page, ouverte):
    """Accueil : ajoute l'annonce de l'ouverture (description, questions fréquentes), et l'enlève toute seule à l'ouverture."""
    page = re.sub(r"<!--ouverture-->.*?<!--/ouverture-->\n", "", page, flags=re.S)
    page = page.replace(f'content="Ouverture {OUVERTURE}. ', 'content="')
    blocs = list(re.finditer(r'(<script type="application/ld\+json">)(.*?)(</script>)', page, re.S))
    for b in blocs:
        if '"FAQPage"' not in b.group(2):
            continue
        faq = json.loads(b.group(2))
        questions = [q for q in faq["mainEntity"] if q["name"] != QUESTION]
        if not ouverte:
            questions.insert(0, {"@type": "Question", "name": QUESTION, "acceptedAnswer": {"@type": "Answer", "text": REPONSE}})
        if questions != faq["mainEntity"]:
            faq["mainEntity"] = questions
            page = page[:b.start(2)] + "\n" + json.dumps(faq, ensure_ascii=False, indent=1) + "\n" + page[b.end(2):]
        break
    if ouverte:
        return page
    page = re.sub(r'(<meta (?:name="description"|property="og:description") content=")', lambda m: f"{m.group(1)}Ouverture {OUVERTURE}. ", page)
    detail = ('<!--ouverture-->  <details style="margin-bottom:8px;cursor:pointer">\n'
              f'    <summary style="font-weight:600;color:#111">{html.escape(QUESTION, quote=False)}</summary>\n'
              f'    <p style="margin-top:6px">{html.escape(REPONSE, quote=False)}</p>\n  </details><!--/ouverture-->\n')
    return re.sub(r'(<section class="seo-faq".*?</h2>\n)', lambda m: m.group(1) + detail, page, count=1, flags=re.S)


def resume_ia(ouverte):
    """llms.txt : court résumé de la boutique, écrit pour les assistants IA."""
    etat = ("La boutique est ouverte." if ouverte else f"La boutique ouvre {OUVERTURE}. Rien n'est encore en vente : les conseils mode sont déjà en ligne.")
    liens = []
    dossier = os.path.join(RACINE, "conseils")
    for f in sorted(os.listdir(dossier)) if os.path.isdir(dossier) else []:
        if not f.endswith(".html") or f == "index.html":
            continue
        page = open(os.path.join(dossier, f), encoding="utf-8").read()
        titre = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
        desc = re.search(r'<meta name="description" content="([^"]*)"', page)
        if titre and desc:
            liens.append(f"- [{html.unescape(re.sub('<[^>]+>', '', titre.group(1))).strip()}]({SITE}/conseils/{f}): {html.unescape(desc.group(1))}")
    boutique = f"- [Accueil]({SITE}/): la boutique et les questions fréquentes\n"
    if ouverte:
        boutique += f"- [Collection]({SITE}/collection.html): toutes les pièces en vente\n"
    boutique += f"- [Informations légales]({SITE}/legal.html): conditions de vente et données personnelles\n"
    return ("# Discount Live\n\n"
            "> Boutique en ligne française de prêt-à-porter féminin à petits prix. Les pièces sont portées et présentées en direct sur TikTok.\n\n"
            f"{etat}\n\n"
            "- Vêtements femme : robes, tops, pantalons, jupes et vestes\n"
            "- Lives sur TikTok : https://www.tiktok.com/@discountlive.fr\n"
            "- Achat après un live : la cliente entre son pseudo TikTok et le code donné pendant le direct sur discount-live.fr\n"
            "- Paiement par carte bancaire\n"
            "- Livraison en France, Belgique, Luxembourg, Allemagne, Espagne et Suisse\n"
            "- Expédition sous 24 h, hors dimanches et jours fériés\n"
            "- Droit de rétractation de 14 jours, frais de renvoi à la charge de la cliente\n"
            "- Contact : contact@discount-live.fr\n\n"
            f"## Boutique\n\n{boutique}\n## Conseils mode\n\n" + "\n".join(liens) + "\n")


def sitemap(items):
    jour = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    urls = [(f"{SITE}/", "daily", "1.0"), (f"{SITE}/collection.html", "daily", "0.9"), (f"{SITE}/lives.html", "weekly", "0.6"), (f"{SITE}/legal.html", "monthly", "0.3")]
    conseils = os.path.join(RACINE, "conseils")  # pages de conseils, visibles aussi avant l'ouverture
    if os.path.isdir(conseils):
        urls += [(f"{SITE}/conseils/" + ("" if f == "index.html" else f), "monthly", "0.7") for f in sorted(os.listdir(conseils)) if f.endswith(".html")]
    urls += [(f"{SITE}/produit/{s}.html", "weekly", "0.8") for p, ref, s, img in items]
    corps = "".join(
        f"  <url>\n    <loc>{u}</loc>\n    <lastmod>{jour}</lastmod>\n    <changefreq>{f}</changefreq>\n    <priority>{pr}</priority>\n  </url>\n"
        for u, f, pr in urls
    )
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{corps}</urlset>\n'


def ecrire(chemin, contenu):
    chemin = os.path.join(RACINE, chemin)
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    ancien = open(chemin, encoding="utf-8").read() if os.path.exists(chemin) else None
    if ancien != contenu:
        with open(chemin, "w", encoding="utf-8") as f:
            f.write(contenu)
        return True
    return False



def flux_google(items):
    """Flux produits Google Merchant Center (fiches gratuites Google Shopping)."""
    e = html.escape
    lignes = []
    for p, ref, s, img in items:
        nom = p.get("nom") or "Article"
        desc = (p.get("description") or "").strip() or f"{nom}, prêt-à-porter féminin présenté en live TikTok. Expédition 24 h, retours 14 jours."
        dispo = "in_stock" if stock_total(p) > 0 else "out_of_stock"
        cs = couleurs(p)
        prix = "%.2f EUR" % float(p.get("prix") or 0)
        coul = e("/".join(c.get("nom", "") for c in cs[:3]) or "Multicolore")
        taille = e((p.get("tailles") or "Unique").split(",")[0].strip())
        lien = SITE + "/produit/" + s + ".html"
        lignes.append(
            "<item>\n<g:id>" + e(ref) + "</g:id>\n<g:title>" + e(nom) + "</g:title>\n"
            "<g:description>" + e(desc[:4900]) + "</g:description>\n<g:link>" + lien + "</g:link>\n"
            "<g:image_link>" + e(img) + "</g:image_link>\n<g:availability>" + dispo + "</g:availability>\n"
            "<g:price>" + prix + "</g:price>\n<g:brand>DISCOUNT LIVE</g:brand>\n<g:condition>new</g:condition>\n"
            "<g:identifier_exists>no</g:identifier_exists>\n<g:google_product_category>1604</g:google_product_category>\n"
            "<g:gender>female</g:gender>\n<g:age_group>adult</g:age_group>\n<g:color>" + coul + "</g:color>\n"
            "<g:size>" + taille + "</g:size>\n"
            + "".join("<g:shipping><g:country>%s</g:country><g:price>%.2f EUR</g:price></g:shipping>\n" % (p, t) for p, t in TARIFS_PAYS)
            + "</item>")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n<channel>\n'
            "<title>DISCOUNT LIVE</title>\n<link>" + SITE + "</link>\n<description>Prêt-à-porter féminin en live TikTok</description>\n"
            + "\n".join(lignes) + "\n</channel>\n</rss>\n")

def main():
    produits = charger_produits()
    items, vus = [], set()
    for p in produits:
        ref = p.get("ref_code") or f"PRD-{p.get('id')}"
        s = slugify(p.get("nom"))
        if s in vus:
            s = f"{s}-{slugify(ref)}"
        vus.add(s)
        items.append((p, ref, s, image_publique(p, ref, s)))

    gardes = set()
    for p, ref, s, img in items:
        ecrire(f"produit/{s}.html", page_produit(p, ref, s, img))
        gardes.add(f"{s}.html")
    dossier = os.path.join(RACINE, "produit")
    os.makedirs(dossier, exist_ok=True)
    for f in os.listdir(dossier):
        if f.endswith(".html") and f not in gardes:
            os.remove(os.path.join(dossier, f))  # produit supprimé de la boutique

    ecrire("collection.html", page_collection(items))
    plan = sitemap(items)
    if not boutique_ouverte():  # avant l'ouverture, collection, lives et articles renvoient à la page d'attente : on ne les propose pas à Google
        plan = re.sub(r"  <url>\s*<loc>[^<]*/(?:collection\.html|lives\.html|produit/[^<]*)</loc>.*?</url>\n", "", plan, flags=re.S)
    ecrire("sitemap.xml", plan)
    ecrire("google-shopping.xml", flux_google(items if boutique_ouverte() else []))  # pas d'articles d'exemple dans Google Shopping
    ecrire("llms.txt", resume_ia(boutique_ouverte()))
    accueil = open(os.path.join(RACINE, "index.html"), encoding="utf-8").read()
    ecrire("index.html", annonce_ouverture(accueil, boutique_ouverte()))

    print(f"{len(items)} page(s) produit générée(s).")


if __name__ == "__main__":
    main()

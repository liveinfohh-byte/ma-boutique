"""Prévient Bing (et les moteurs reliés à IndexNow) quand une page du sitemap est nouvelle ou modifiée.

La clé n'est pas secrète : IndexNow demande qu'elle soit lisible sur le site, dans le fichier CLE.txt.
Usage : python agents/indexnow.py [--essai]   (--essai : affiche les pages sans rien envoyer)
"""
import hashlib, json, os, re, sys, urllib.request
import reseau  # réessaie tout seul en cas de coupure

HOTE = "discount-live.fr"
SITE = f"https://{HOTE}"
CLE = "e03e2892f4fa0cab6856d056bb300a37"
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ETAT = os.path.join(RACINE, "agents", "etat-indexnow.json")


def empreinte(url):
    """Empreinte du contenu, sans les numéros de version (?v=12) qui changent sans que le texte change."""
    chemin = url[len(SITE):].lstrip("/")
    if chemin == "" or chemin.endswith("/"):
        chemin += "index.html"
    fichier = os.path.join(RACINE, *chemin.split("/"))
    if not os.path.isfile(fichier):
        return None
    texte = open(fichier, encoding="utf-8").read()
    return hashlib.sha256(re.sub(r"\?v=\d+", "", texte).encode()).hexdigest()[:16]


def main():
    plan = open(os.path.join(RACINE, "sitemap.xml"), encoding="utf-8").read()
    actuel = {u: e for u in re.findall(r"<loc>([^<]+)</loc>", plan) if u.startswith(SITE + "/") and (e := empreinte(u))}
    try:
        ancien = json.load(open(ETAT, encoding="utf-8"))
    except (OSError, ValueError):
        ancien = {}
    pages = [u for u, e in actuel.items() if ancien.get(u) != e]
    if not pages:
        print("Aucune page nouvelle ou modifiée.")
        return
    print(f"{len(pages)} page(s) à annoncer :", *pages, sep="\n  ")
    if "--essai" in sys.argv:
        return
    req = urllib.request.Request(
        "https://api.indexnow.org/indexnow",
        data=json.dumps({"host": HOTE, "key": CLE, "keyLocation": f"{SITE}/{CLE}.txt", "urlList": pages}).encode(),
        headers={"Content-Type": "application/json; charset=utf-8"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:  # une erreur arrête ici : l'état n'est pas enregistré, on réessaiera
        print("Réponse IndexNow :", r.status)
    with open(ETAT, "w", encoding="utf-8") as f:
        json.dump(actuel, f, indent=1, sort_keys=True)
        f.write("\n")


if __name__ == "__main__":
    main()

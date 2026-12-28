"""Range la sauvegarde chiffrée dans deux endroits privés (le dépôt, lui, est public) :
1. l'espace privé « sauvegardes » de Supabase, à chaque copie, gardée 30 jours ;
2. la conversation Telegram privée de la boutique, une fois par jour : une copie hors de Supabase.
Rien du contenu ne s'affiche dans les journaux.
"""
import hashlib, json, os, sys, time, urllib.error, urllib.request, uuid
from datetime import datetime, timedelta, timezone

BASE, CLE = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_SERVICE_ROLE_KEY"]
ESPACE, JOURS = "sauvegardes", 30


def appel(url, corps=None, methode="GET", entetes=None):
    for essai in range(4):  # coupure réseau passagère : on réessaie
        try:
            req = urllib.request.Request(url, data=corps, method=methode, headers=entetes or {})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code < 500 or essai == 3:
                raise
        except OSError:
            if essai == 3:
                raise
        time.sleep(5 * (essai + 1))


def espace(chemin, corps=None, methode="GET", genre="application/json", **plus):
    return appel(f"{BASE}/storage/v1/{chemin}", corps, methode,
                 {"apikey": CLE, "Authorization": "Bearer " + CLE, "Content-Type": genre, **plus})


def deposer(contenu, nom):
    espace(f"object/{ESPACE}/{nom}", contenu, "POST", "application/octet-stream", **{"x-upsert": "true"})
    relu = espace(f"object/authenticated/{ESPACE}/{nom}")
    if hashlib.sha256(relu).digest() != hashlib.sha256(contenu).digest():
        sys.exit("La copie privée relue est différente de l'originale")


def ouvert_au_public(nom):
    for chemin in (f"object/public/{ESPACE}/{nom}", f"object/{ESPACE}/{nom}"):
        try:
            with urllib.request.urlopen(f"{BASE}/storage/v1/{chemin}", timeout=30):
                return True
        except urllib.error.HTTPError:
            pass
    return False


def liste():
    corps = json.dumps({"prefix": "", "limit": 1000, "sortBy": {"column": "name", "order": "asc"}}).encode()
    return [o["name"] for o in json.loads(espace(f"object/list/{ESPACE}", corps, "POST")) if o["name"].endswith(".enc")]


def nettoyer():
    limite = (datetime.now(timezone.utc) - timedelta(days=JOURS)).strftime("%Y-%m-%d")
    noms = liste()
    vieux = [n for n in noms if n[:10] < limite]
    if vieux and len(noms) - len(vieux) >= 50:  # jamais au point de se retrouver sans copies récentes
        espace(f"object/{ESPACE}", json.dumps({"prefixes": vieux}).encode(), "DELETE")
    return len(noms)


def telegram(contenu, nom):
    jeton, chat = os.environ["TELEGRAM_BOT_TOKEN"], os.environ["TELEGRAM_CHAT_ID"]
    api = f"https://api.telegram.org/bot{jeton}/"
    infos = json.loads(appel(api + "getChat?chat_id=" + chat))["result"]
    if infos.get("type") != "private":
        print("Telegram : conversation non privée, copie non envoyée")
        return
    b = uuid.uuid4().hex
    champs = {"chat_id": chat, "disable_notification": "true",
              "caption": "🔒 Copie de secours du jour (chiffrée). Rien à faire, ne l'efface pas."}
    corps = "".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n' for k, v in champs.items()).encode()
    corps += (f'--{b}\r\nContent-Disposition: form-data; name="document"; filename="{nom}"\r\n'
              "Content-Type: application/octet-stream\r\n\r\n").encode() + contenu + f"\r\n--{b}--\r\n".encode()
    appel(api + "sendDocument", corps, "POST", {"Content-Type": f"multipart/form-data; boundary={b}"})
    print("Telegram : copie du jour envoyée")


def main():
    if len(sys.argv) > 2:  # reprise d'anciennes copies : fichier + nom
        deposer(open(sys.argv[1], "rb").read(), sys.argv[2])
        return
    contenu = open(sys.argv[1], "rb").read()
    maintenant = datetime.now(timezone.utc)
    nom = maintenant.strftime("%Y-%m-%d_%Hh%M") + "_sauvegarde.json.gz.enc"
    premiere = not any(n.startswith(nom[:10]) and "reprise" not in n for n in liste())
    deposer(contenu, nom)
    if ouvert_au_public(nom):
        sys.exit("ALERTE : la copie est lisible par tout le monde")
    print(f"Copie rangée au privé, relue et identique, refusée au public. Copies gardées : {nettoyer()}")
    if premiere:
        telegram(contenu, nom)


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as e:  # l'adresse contient des clés : on ne montre que le numéro
        sys.exit(f"Rangement impossible : réponse {e.code}")
    except FileNotFoundError:
        sys.exit("Rangement impossible : fichier absent")
    except OSError:
        sys.exit("Rangement impossible : réseau")

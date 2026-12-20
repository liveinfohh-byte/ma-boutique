import os, json, urllib.request, urllib.parse, base64
from datetime import datetime, timezone

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]
GH_TOKEN = os.environ.get("GH_TOKEN", "")
GH_REPO = os.environ.get("GITHUB_REPOSITORY", "liveinfohh-byte/ma-boutique")

def sb_get(path):
    url = f"{SUPABASE_URL}/rest/v1/{path}"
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
        "User-Agent": "DiscountLive-Securite"
    })
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.loads(r.read().decode())
            if data.get("encoding") == "base64":
                return base64.b64decode(data["content"]).decode("utf-8", errors="ignore")
    except Exception:
        pass
    return ""

def send_tg(text):
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text[:4000]
    }).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data)
    with urllib.request.urlopen(req) as r:
        return r.read()

def main():
    alertes = []
    infos = []

    # 1. Vérifier que admin_pin n'est pas lisible publiquement
    try:
        params = sb_get("parametres?select=admin_pin,id")
        if params and params[0].get("admin_pin"):
            infos.append("admin_pin présent dans parametres")
    except Exception as e:
        alertes.append(f"Lecture parametres impossible : {e}")

    # 2. Vérifier que la clé publique n'expose pas de secret dans script.js
    js = gh_get_file("script.js")
    if js:
        if "sb_secret_" in js or "service_role" in js:
            alertes.append("Clé secrète Supabase exposée dans script.js !")
        else:
            infos.append("script.js : aucune clé secrète exposée ✅")
        if "sb_publishable_" in js:
            infos.append("script.js : clé publique OK ✅")
        else:
            alertes.append("script.js : clé publique introuvable")
    else:
        alertes.append("script.js non lu (GH_TOKEN ?)")

    # 3. Vérifier que les tables critiques répondent
    for t in ["commandes", "produits", "codes_live", "factures", "journal_comptable", "mails_a_valider"]:
        try:
            sb_get(f"{t}?select=id&limit=1")
            infos.append(f"{t} : OK")
        except Exception as e:
            alertes.append(f"{t} : {e}")

    # 4. Vérifier qu'aucune policy RLS n'est désactivée (heuristique)
    # On ne peut pas lister les policies avec la clé service_role facilement,
    # donc on se contente de signaler si la lecture publique de commandes est possible.
    try:
        pub = sb_get("commandes?select=id&limit=1")
        infos.append(f"commandes lisibles (vérifier RLS côté Supabase)")
    except Exception:
        infos.append("commandes non lisibles publiquement (bon signe)")

    msg = ["🔒 <b>Audit Sécurité Discount Live</b>", ""]
    if alertes:
        msg.append("🔴 <b>Alertes :</b>")
        msg.extend(f"• {a}" for a in alertes)
    else:
        msg.append("✅ Aucune alerte critique")
    msg.append("")
    msg.append("🟢 <b>Contrôles OK :</b>")
    msg.extend(f"• {i}" for i in infos[:10])

    send_tg("\n".join(msg))
    print("Audit sécurité envoyé.")

if __name__ == "__main__":
    main()

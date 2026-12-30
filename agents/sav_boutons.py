"""Gardien des boutons Telegram.

Les clics (mails, avis, retours, anti-robot) sont traités à la seconde par la fonction
Supabase « telegram-boutons ». Cet agent vérifie seulement qu'elle est bien branchée,
la rebranche si besoin, et prévient sur Telegram en cas de panne.
"""
import json, os, sys, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
import reseau  # réessaie tout seul en cas de coupure

URL = os.environ["SUPABASE_URL"].rstrip("/") + "/functions/v1/telegram-boutons?installer=1"


def prevenir(texte, boutons=None):
    champs = {"chat_id": os.environ["TELEGRAM_CHAT_ID"], "text": texte}
    if boutons:
        champs["reply_markup"] = json.dumps({"inline_keyboard": [boutons]})
    data = urllib.parse.urlencode(champs).encode()
    urllib.request.urlopen(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/sendMessage", data=data, timeout=20)


def bon_robot():
    """Le robot qui envoie les mails (secret GitHub) est-il celui qui est branché (secret Supabase) ?"""
    with urllib.request.urlopen(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/getWebhookInfo", timeout=20) as r:
        i = json.loads(r.read().decode())["result"]
    print("Clics en attente :", i.get("pending_update_count"), "| erreur :", i.get("last_error_message"), "| types :", i.get("allowed_updates"))
    # « Modifier » a besoin de lire les messages écrits : toujours possible en discussion privée, pas toujours en groupe
    with urllib.request.urlopen(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/getMe", timeout=20) as r:
        moi = json.loads(r.read().decode())["result"]
    groupe = os.environ["TELEGRAM_CHAT_ID"].startswith("-")
    print("Discussion :", "groupe" if groupe else "privée", "| lit tous les messages d'un groupe :", moi.get("can_read_all_group_messages"))
    return i.get("url") == URL.split("?")[0]


def main():
    try:
        req = urllib.request.Request(URL, data=b"{}", headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=30) as r:
            etat = json.loads(r.read().decode())
        probleme = None if etat.get("branche") else "les boutons ne sont plus branchés"
        if not probleme and not bon_robot():
            probleme = "les mails partent d'un autre robot que celui qui est branché"
        derniere = etat.get("derniere_erreur")
        if not probleme and derniere and etat.get("en_attente"):
            if datetime.now(timezone.utc) - datetime.fromisoformat(derniere.replace("Z", "+00:00")) < timedelta(hours=1):
                probleme = "des clics n'arrivent pas jusqu'au site"
    except Exception as e:
        probleme = f"la fonction ne répond pas ({type(e).__name__})"
    if probleme:
        prevenir(f"⚠️ Boutons Telegram : {probleme}. Montre ce message à Claude.")
        print("PANNE :", probleme)
        sys.exit(1)
    print("Boutons Telegram : branchés, tout va bien.")
    essai = os.environ.get("ESSAI_MAIL", "")
    if essai.isdigit():  # lancement à la main : message d'essai avec un vrai bouton
        prevenir("🧪 ESSAI des boutons (faux mail, aucune cliente ne reçoit rien)\n\n"
                 "1. Appuie sur « Modifier »\n2. Écris un mot dans ce chat\n"
                 "3. Appuie sur « Envoyer » sous le nouveau message",
                 [{"text": "✅ Envoyer", "callback_data": f"send:{essai}"},
                  {"text": "✏️ Modifier", "callback_data": f"edit:{essai}"},
                  {"text": "❌ Ignorer", "callback_data": f"ignore:{essai}"}])
        print("Message d'essai envoyé.")


if __name__ == "__main__":
    main()

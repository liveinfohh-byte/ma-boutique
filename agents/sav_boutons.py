"""Gardien des boutons Telegram.

Les clics (mails, avis, retours, anti-robot) sont traités à la seconde par la fonction
Supabase « telegram-boutons ». Cet agent vérifie seulement qu'elle est bien branchée,
la rebranche si besoin, et prévient sur Telegram en cas de panne.
"""
import json, os, sys, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

URL = os.environ["SUPABASE_URL"].rstrip("/") + "/functions/v1/telegram-boutons?installer=1"


def prevenir(texte):
    data = urllib.parse.urlencode({"chat_id": os.environ["TELEGRAM_CHAT_ID"], "text": texte}).encode()
    urllib.request.urlopen(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/sendMessage", data=data, timeout=20)


def main():
    try:
        req = urllib.request.Request(URL, data=b"{}", headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=30) as r:
            etat = json.loads(r.read().decode())
        probleme = None if etat.get("branche") else "les boutons ne sont plus branchés"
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


if __name__ == "__main__":
    main()

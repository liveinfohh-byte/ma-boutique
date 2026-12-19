import os, json, urllib.request, urllib.parse
from datetime import datetime, timezone

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

TABLE = "mails_a_valider"

def sb_request(method, path, data=None):
    url = f"{SUPABASE_URL}/rest/v1/{path}"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req) as r:
        raw = r.read().decode()
        return json.loads(raw) if raw else None

def tg(method, payload):
    data = urllib.parse.urlencode(payload).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/{method}", data=data)
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read().decode())

def main():
    # Récupère les mises à jour Telegram
    updates = tg("getUpdates", {"offset": -1, "limit": 100})

    for upd in updates.get("result", []):
        cb = upd.get("callback_query")
        if not cb:
            continue

        data = cb.get("data", "")
        cb_id = cb.get("id")
        msg = cb.get("message", {})
        chat_id = msg.get("chat", {}).get("id")
        message_id = msg.get("message_id")

        if ":" not in data:
            continue

        action, mail_id = data.split(":", 1)

        if action == "send":
            sb_request("PATCH", f"{TABLE}?id=eq.{mail_id}",
                       {"statut": "valide", "traite_le": datetime.now(timezone.utc).isoformat()})
            tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "✅ Marqué à envoyer"})
            tg("editMessageReplyMarkup", {"chat_id": chat_id, "message_id": message_id,
                                          "reply_markup": json.dumps({"inline_keyboard": []})})

        elif action == "ignore":
            sb_request("PATCH", f"{TABLE}?id=eq.{mail_id}",
                       {"statut": "ignore", "traite_le": datetime.now(timezone.utc).isoformat()})
            tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "❌ Ignoré"})
            tg("editMessageReplyMarkup", {"chat_id": chat_id, "message_id": message_id,
                                          "reply_markup": json.dumps({"inline_keyboard": []})})

        elif action == "edit":
            sb_request("PATCH", f"{TABLE}?id=eq.{mail_id}", {"statut": "a_modifier"})
            tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "✏️ Répondez au message avec le nouveau texte"})

if __name__ == "__main__":
    main()

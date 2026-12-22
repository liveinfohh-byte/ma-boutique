import os, re, json, smtplib, urllib.request, urllib.parse
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime, timezone

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

SMTP_HOST = os.environ.get("OVH_SMTP_HOST", "ssl0.ovh.net")
SMTP_PORT = int(os.environ.get("OVH_SMTP_PORT", "465"))
SMTP_USER = os.environ.get("OVH_SMTP_USER") or os.environ.get("OVH_IMAP_USER", "")
SMTP_PASS = os.environ.get("OVH_SMTP_PASS") or os.environ.get("OVH_IMAP_PASS", "")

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
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read().decode())
    except Exception:
        return None

def get_offset():
    rows = sb_request("GET", "telegram_offset?id=eq.1&select=offset_value") or []
    return int(rows[0]["offset_value"]) if rows else 0

def set_offset(val):
    sb_request("PATCH", "telegram_offset?id=eq.1", {"offset_value": val})

def envoyer_mail(destinataire, sujet, texte):
    if not SMTP_USER or not SMTP_PASS:
        raise RuntimeError("SMTP non configuré")
    msg = MIMEMultipart()
    msg["From"] = SMTP_USER
    msg["To"] = destinataire
    msg["Subject"] = sujet
    msg.attach(MIMEText(texte, "plain", "utf-8"))
    with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT) as server:
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(SMTP_USER, destinataire, msg.as_string())

def extraire_email(de):
    if "<" in de and ">" in de:
        return de.split("<")[1].split(">")[0].strip()
    return de.strip()

def main():
    offset = get_offset()
    updates = tg("getUpdates", {"offset": offset + 1, "limit": 100, "timeout": 0}) or {}
    results = updates.get("result", [])

    for upd in results:
        upd_id = upd.get("update_id", 0)
        if upd_id >= offset:
            offset = upd_id

        # « Modifier » : le prochain message texte envoyé dans le chat devient le nouveau brouillon
        m = upd.get("message")
        if m and m.get("text") and str(m.get("chat", {}).get("id")) == str(TG_CHAT) and not m["text"].startswith("/"):
            en_cours = sb_request("GET", f"{TABLE}?statut=eq.a_modifier&select=id,de,objet&order=id.desc&limit=1") or []
            if en_cours:
                row = en_cours[0]
                sb_request("PATCH", f"{TABLE}?id=eq.{row['id']}", {"brouillon": m["text"], "statut": "en_attente"})
                tg("sendMessage", {
                    "chat_id": TG_CHAT,
                    "text": f"✏️ Nouveau brouillon pour {row.get('de')} :\n\n{m['text']}"[:4000],
                    "reply_markup": json.dumps({"inline_keyboard": [[
                        {"text": "✅ Envoyer", "callback_data": f"send:{row['id']}"},
                        {"text": "✏️ Modifier", "callback_data": f"edit:{row['id']}"},
                        {"text": "❌ Ignorer", "callback_data": f"ignore:{row['id']}"}]]})
                })
            continue

        cb = upd.get("callback_query")
        if not cb:
            continue
        if str(cb.get("message", {}).get("chat", {}).get("id")) != str(TG_CHAT):
            continue  # boutons acceptés seulement depuis ton chat

        data = cb.get("data", "")
        cb_id = cb.get("id")
        msg = cb.get("message", {})
        chat_id = msg.get("chat", {}).get("id")
        message_id = msg.get("message_id")

        if ":" not in data:
            continue
        action, mail_id = data.split(":", 1)

        if action == "send":
            rows = sb_request("GET", f"{TABLE}?id=eq.{mail_id}&select=*") or []
            if not rows:
                tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "Mail introuvable"})
                continue
            row = rows[0]
            if row.get("statut") == "valide":
                tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "Déjà envoyé ✅"})
                continue

            destinataire = extraire_email(row.get("de") or "")
            sujet = "Re: " + (row.get("objet") or "")
            brouillon = row.get("brouillon") or ""

            try:
                envoyer_mail(destinataire, sujet, brouillon)
                sb_request("PATCH", f"{TABLE}?id=eq.{mail_id}", {
                    "statut": "valide",
                    "traite_le": datetime.now(timezone.utc).isoformat()
                })
                tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "✅ Mail envoyé au client"})
            except Exception as e:
                tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": f"Erreur SMTP : {e}"})

            tg("editMessageReplyMarkup", {
                "chat_id": chat_id,
                "message_id": message_id,
                "reply_markup": json.dumps({"inline_keyboard": []})
            })

        elif action == "ignore":
            sb_request("PATCH", f"{TABLE}?id=eq.{mail_id}", {
                "statut": "ignore",
                "traite_le": datetime.now(timezone.utc).isoformat()
            })
            tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "❌ Ignoré"})
            tg("editMessageReplyMarkup", {
                "chat_id": chat_id,
                "message_id": message_id,
                "reply_markup": json.dumps({"inline_keyboard": []})
            })

        elif action == "edit":
            sb_request("PATCH", f"{TABLE}?statut=eq.a_modifier", {"statut": "en_attente"})
            sb_request("PATCH", f"{TABLE}?id=eq.{mail_id}", {"statut": "a_modifier"})
            tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": "✏️ Écris le nouveau texte dans ce chat"})
            tg("sendMessage", {"chat_id": TG_CHAT, "text": "✏️ Écris maintenant ta réponse dans ce chat : elle remplacera le brouillon, puis tu pourras l'envoyer."})

        # --- Anti-robot : libérer le stock bloqué ---
        elif action == "robot_stop":
            if not re.fullmatch(r"[0-9a-f]{16}", mail_id or ""):
                continue
            n = sb_request("POST", "rpc/annuler_commandes_suspectes", {"p_emp_prefix": mail_id})
            txt = f"🧹 {n} commande(s) annulée(s), stock remis en vente"
            tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": txt})
            tg("editMessageReplyMarkup", {"chat_id": chat_id, "message_id": message_id,
                                          "reply_markup": json.dumps({"inline_keyboard": []})})
            tg("sendMessage", {"chat_id": TG_CHAT, "text": txt, "reply_to_message_id": message_id})

        # --- Tâches admin (agent taches_admin) ---
        elif action in ("avis_ok", "avis_del", "ret_recu", "ret_rembourse", "ret_refus"):
            if not mail_id.isdigit():
                continue
            if action == "avis_ok":
                sb_request("PATCH", f"avis_clients?id=eq.{mail_id}", {"approuve": True}); txt = "✅ Avis publié sur le site"
            elif action == "avis_del":
                sb_request("DELETE", f"avis_clients?id=eq.{mail_id}"); txt = "🗑️ Avis supprimé"
            else:
                statut = {"ret_recu": "Reçu", "ret_rembourse": "Remboursé", "ret_refus": "Refusé"}[action]
                sb_request("PATCH", f"retours?id=eq.{mail_id}", {"statut": statut}); txt = f"Retour : {statut}"
            tg("answerCallbackQuery", {"callback_query_id": cb_id, "text": txt})
            if action in ("avis_ok", "avis_del", "ret_rembourse", "ret_refus"):
                tg("editMessageReplyMarkup", {"chat_id": chat_id, "message_id": message_id,
                                              "reply_markup": json.dumps({"inline_keyboard": []})})
            tg("sendMessage", {"chat_id": TG_CHAT, "text": txt, "reply_to_message_id": message_id})

    set_offset(offset)

if __name__ == "__main__":
    main()

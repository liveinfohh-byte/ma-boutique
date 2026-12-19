import os, json, imaplib, email, urllib.request, urllib.parse
from email.header import decode_header

# --- Config ---
IMAP_HOST = os.environ.get("OVH_IMAP_HOST", "ssl0.ovh.net")
IMAP_PORT = int(os.environ.get("OVH_IMAP_PORT", "993"))
IMAP_USER = os.environ["OVH_IMAP_USER"]
IMAP_PASS = os.environ["OVH_IMAP_PASS"]

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

TABLE = "mails_a_valider"

MOTS_URGENTS = ["arnaque", "remboursement", "litige", "avocat", "plainte",
                "jamais reçu", "pas reçu", "colis perdu", "urgent", "menace"]

SIGNATURE = "\n\nBien cordialement,\nL'équipe Discount Live"

def sb_request(method, path, data=None):
    url = f"{SUPABASE_URL}/rest/v1/{path}"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Prefer": "return=representation,resolution=merge-duplicates"
    }
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req) as r:
        raw = r.read().decode()
        return json.loads(raw) if raw else None

def send_tg(text, reply_markup=None):
    # Pas de parse_mode HTML -> évite les 400 Bad Request sur caractères spéciaux
    payload = {
        "chat_id": TG_CHAT,
        "text": text[:4000]
    }
    if reply_markup:
        payload["reply_markup"] = json.dumps(reply_markup)
    data = urllib.parse.urlencode(payload).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data)
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read().decode())

def decode_mime(s):
    if not s:
        return ""
    parts = decode_header(s)
    out = ""
    for part, enc in parts:
        if isinstance(part, bytes):
            try:
                out += part.decode(enc or "utf-8", errors="ignore")
            except Exception:
                out += part.decode("utf-8", errors="ignore")
        else:
            out += part
    return out

def get_body(msg):
    if msg.is_multipart():
        for part in msg.walk():
            if part.get_content_type() == "text/plain":
                try:
                    return part.get_payload(decode=True).decode(errors="ignore")
                except Exception:
                    pass
    else:
        try:
            return msg.get_payload(decode=True).decode(errors="ignore")
        except Exception:
            pass
    return ""

def classer(objet, contenu):
    txt = (objet + " " + contenu).lower()
    if any(w in txt for w in ["facture", "reçu", "paiement"]):
        return "facture", False
    if any(w in txt for w in ["commande", "suivi", "colis", "livraison", "où est"]):
        return "commande", ("jamais reçu" in txt or "pas reçu" in txt)
    if any(w in txt for w in ["bonjour", "question", "produit", "taille", "dispo"]):
        return "question", False
    return "autre", any(w in txt for w in MOTS_URGENTS)

def brouillon_simple(categorie):
    if categorie == "commande":
        return ("Bonjour,\n\nMerci pour votre message concernant votre commande. "
                "Nous vérifions cela et revenons vers vous très rapidement."
                + SIGNATURE)
    if categorie == "facture":
        return ("Bonjour,\n\nVous trouverez les éléments de facturation demandés. "
                "N'hésitez pas à revenir vers nous si besoin."
                + SIGNATURE)
    if categorie == "question":
        return ("Bonjour,\n\nMerci pour votre intérêt. Nous vous répondons dès que possible."
                + SIGNATURE)
    return "Bonjour,\n\nMerci pour votre message, nous revenons vers vous rapidement." + SIGNATURE

def envoyer_notification(mail_id, de, objet, categorie, urgent, brouillon):
    prefix = "🚨 URGENT — " if urgent else ""
    texte = (
        f"{prefix}📧 Nouveau mail\n"
        f"De : {de}\n"
        f"Objet : {objet}\n"
        f"Catégorie : {categorie}\n\n"
        f"💬 Brouillon proposé :\n{brouillon}"
    )
    boutons = {
        "inline_keyboard": [[
            {"text": "✅ Envoyer", "callback_data": f"send:{mail_id}"},
            {"text": "✏️ Modifier", "callback_data": f"edit:{mail_id}"},
            {"text": "❌ Ignorer", "callback_data": f"ignore:{mail_id}"}
        ]]
    }
    send_tg(texte, boutons)

def main():
    # 1) Renvoyer les notifications pour les mails déjà en base en attente
    try:
        en_attente = sb_request("GET", f"{TABLE}?statut=eq.en_attente&select=*") or []
    except Exception as e:
        print("Erreur lecture en_attente:", e)
        en_attente = []

    for row in en_attente:
        try:
            envoyer_notification(
                row.get("id"),
                row.get("de") or "",
                row.get("objet") or "",
                row.get("categorie") or "autre",
                bool(row.get("urgent")),
                row.get("brouillon") or ""
            )
        except Exception as e:
            print("Erreur envoi TG en_attente", row.get("id"), e)

    # 2) Lire les nouveaux mails OVH non lus
    mail = imaplib.IMAP4_SSL(IMAP_HOST, IMAP_PORT)
    mail.login(IMAP_USER, IMAP_PASS)
    mail.select("INBOX")

    typ, data = mail.search(None, "UNSEEN")
    ids = data[0].split()

    traites = 0
    for num in ids[:10]:
        typ, msg_data = mail.fetch(num, "(RFC822)")
        raw = msg_data[0][1]
        msg = email.message_from_bytes(raw)

        message_id = msg.get("Message-ID") or f"no-id-{num.decode()}"
        de = decode_mime(msg.get("From"))
        objet = decode_mime(msg.get("Subject"))
        contenu = get_body(msg)[:2000]

        deja = sb_request("GET", f"{TABLE}?message_id=eq.{urllib.parse.quote(message_id)}&select=id") or []
        if deja:
            mail.store(num, "+FLAGS", "\\Seen")
            continue

        categorie, urgent = classer(objet, contenu)
        brouillon = brouillon_simple(categorie)

        try:
            rec = sb_request("POST", TABLE, {
                "message_id": message_id,
                "de": de,
                "objet": objet,
                "contenu": contenu,
                "categorie": categorie,
                "urgent": urgent,
                "brouillon": brouillon,
                "statut": "en_attente"
            })
            row = rec[0] if isinstance(rec, list) and rec else rec
            mail_id = row.get("id") if row else None

            if mail_id:
                envoyer_notification(mail_id, de, objet, categorie, urgent, brouillon)
                traites += 1

            # Marquer lu seulement si tout s'est bien passé
            mail.store(num, "+FLAGS", "\\Seen")
        except Exception as e:
            print("Erreur traitement mail:", e)

    mail.logout()
    print(f"{traites} nouveau(x) mail(s) notifié(s).")

if __name__ == "__main__":
    main()

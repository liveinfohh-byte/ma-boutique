import os, json, smtplib, urllib.request, urllib.parse
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime, timezone, timedelta
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

SMTP_HOST = os.environ.get("OVH_SMTP_HOST", "ssl0.ovh.net")
SMTP_PORT = int(os.environ.get("OVH_SMTP_PORT", "465"))
SMTP_USER = os.environ.get("OVH_SMTP_USER") or os.environ.get("OVH_IMAP_USER", "")
SMTP_PASS = os.environ.get("OVH_SMTP_PASS") or os.environ.get("OVH_IMAP_PASS", "")

DELAI_MINUTES = 30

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
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read().decode()
        return json.loads(raw) if raw else None

def send_tg(text):
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text[:4000]
    }).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data)
    with urllib.request.urlopen(req) as r:
        return r.read()

def envoyer_relance(email, numero, total, limite=""):
    if not SMTP_USER or not SMTP_PASS:
        raise RuntimeError("SMTP non configuré")
    sujet = f"Votre commande {numero} est en attente de paiement"
    texte = (
        f"Bonjour,\n\n"
        f"Votre commande {numero} d'un montant de {total} € est toujours en attente de paiement.\n"
        f"Vos articles restent réservés jusqu'à {limite} (2 heures après la commande). Passé ce délai, ils sont remis en vente.\n"
        f"Pour la finaliser, rendez-vous sur https://discount-live.fr et récupérez votre panier.\n\n"
        f"Si vous avez déjà payé, ignorez ce message.\n\n"
        f"Bien cordialement,\nL'équipe Discount Live"
    )
    msg = MIMEMultipart()
    msg["From"] = SMTP_USER
    msg["To"] = email
    msg["Subject"] = sujet
    msg.attach(MIMEText(texte, "plain", "utf-8"))
    with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT) as server:
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(SMTP_USER, email, msg.as_string())

def parse_date(s):
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None

def main():
    maintenant = datetime.now(timezone.utc)
    commandes = sb_request(
        "GET",
        "commandes?select=*&statut=eq." + urllib.parse.quote("En attente de paiement")
    ) or []

    relances = []
    for c in commandes:
        if c.get("relance_envoyee"):
            continue
        email = (c.get("email") or "").strip()
        if not email:
            continue
        cree = parse_date(c.get("created_at") or "")
        if not cree:
            continue
        if maintenant - cree < timedelta(minutes=DELAI_MINUTES):
            continue

        try:
            from zoneinfo import ZoneInfo
            limite = (cree + timedelta(hours=2)).astimezone(ZoneInfo("Europe/Paris")).strftime("%Hh%M")
            envoyer_relance(email, c.get("numero_commande"), c.get("total"), limite)
            sb_request("PATCH", f"commandes?id=eq.{c['id']}", {"relance_envoyee": True})
            relances.append(c.get("numero_commande"))
        except Exception as e:
            print("Erreur relance:", c.get("numero_commande"), type(e).__name__)  # journal public : pas d'e-mail

    if relances:
        send_tg("⏰ Relance panier envoyée :\n" + "\n".join(f"• {n}" for n in relances))

    print(f"{len(relances)} relance(s) envoyée(s).")

if __name__ == "__main__":
    main()

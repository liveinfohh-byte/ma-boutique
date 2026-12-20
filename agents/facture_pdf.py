import os, json, smtplib, urllib.request, urllib.parse, io
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication
from datetime import datetime, timezone
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

SMTP_HOST = os.environ.get("OVH_SMTP_HOST", "ssl0.ovh.net")
SMTP_PORT = int(os.environ.get("OVH_SMTP_PORT", "465"))
SMTP_USER = os.environ.get("OVH_SMTP_USER") or os.environ.get("OVH_IMAP_USER", "")
SMTP_PASS = os.environ.get("OVH_SMTP_PASS") or os.environ.get("OVH_IMAP_PASS", "")

TVA_RATE = 0.20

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

def to_float(v):
    try:
        return float(str(v).replace("€","").replace(",",".").strip())
    except Exception:
        return 0.0

def generer_pdf_facture(cmd):
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)

    total_ttc = to_float(cmd.get("total"))
    ht = round(total_ttc / (1 + TVA_RATE), 2)
    tva = round(total_ttc - ht, 2)

    c.setFont("Helvetica-Bold", 18)
    c.drawString(50, 800, "FACTURE — DISCOUNT LIVE")
    c.setFont("Helvetica", 11)
    c.drawString(50, 775, f"Facture n° : {cmd.get('facture_num') or cmd.get('numero_commande')}")
    c.drawString(50, 755, f"Commande : {cmd.get('numero_commande')}")
    c.drawString(50, 735, f"Date : {(cmd.get('created_at') or '')[:10]}")
    c.drawString(50, 715, f"Client : {cmd.get('client_nom') or '-'}")
    c.drawString(50, 695, f"Email : {cmd.get('email') or '-'}")
    c.drawString(50, 675, f"Adresse : {cmd.get('adresse') or '-'}")

    y = 640
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "Articles")
    y -= 20
    c.setFont("Helvetica", 11)
    arts = cmd.get("articles") or []
    if isinstance(arts, str):
        try: arts = json.loads(arts)
        except Exception: arts = []
    for a in arts:
        c.drawString(60, y, f"- {a.get('nom')} ({a.get('size') or 'Unique'}) x{a.get('qty') or 1}")
        y -= 16

    y -= 20
    c.drawString(50, y, f"Total HT : {ht:.2f} €"); y -= 18
    c.drawString(50, y, f"TVA 20 % : {tva:.2f} €"); y -= 18
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, f"Total TTC : {total_ttc:.2f} €")

    c.showPage()
    c.save()
    buffer.seek(0)
    return buffer.getvalue()

def envoyer_facture(email, cmd, pdf_bytes):
    if not SMTP_USER or not SMTP_PASS:
        raise RuntimeError("SMTP non configuré")
    msg = MIMEMultipart()
    msg["From"] = SMTP_USER
    msg["To"] = email
    msg["Subject"] = f"Votre facture — commande {cmd.get('numero_commande')}"
    corps = MIMEText(
        "Bonjour,\n\n"
        f"Vous trouverez ci-joint la facture de votre commande {cmd.get('numero_commande')}.\n\n"
        "Merci pour votre confiance,\nL'équipe Discount Live",
        "plain", "utf-8"
    )
    msg.attach(corps)
    part = MIMEApplication(pdf_bytes, Name=f"facture_{cmd.get('numero_commande')}.pdf")
    part["Content-Disposition"] = f'attachment; filename="facture_{cmd.get("numero_commande")}.pdf"'
    msg.attach(part)

    with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT) as server:
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(SMTP_USER, email, msg.as_string())

def main():
    commandes = sb_request(
        "GET",
        "commandes?select=*&statut=eq." + urllib.parse.quote("Payée") + "&limit=100"
    ) or []

    # On vérifie quelles factures ont déjà été envoyées
    factures = sb_request("GET", "factures?select=numero_commande") or []
    deja = {f.get("numero_commande") for f in factures if f.get("numero_commande")}

    envoyees = []
    for cmd in commandes:
        num = cmd.get("numero_commande")
        email = (cmd.get("email") or "").strip()
        if not num or not email:
            continue
        if num in deja:
            continue

        pdf = generer_pdf_facture(cmd)
        try:
            envoyer_facture(email, cmd, pdf)
            # Enregistrer dans factures si pas déjà
            total_ttc = to_float(cmd.get("total"))
            ht = round(total_ttc / (1 + TVA_RATE), 2)
            tva = round(total_ttc - ht, 2)
            sb_request("POST", "factures", {
                "facture_num": cmd.get("facture_num") or f"FAC-{num}",
                "numero_commande": num,
                "client_nom": cmd.get("client_nom"),
                "email": email,
                "montant_ht": ht,
                "tva": tva,
                "montant_ttc": total_ttc
            })
            envoyees.append(num)
        except Exception as e:
            print("Erreur facture:", num, e)

    if envoyees:
        send_tg("🧾 Facture(s) envoyée(s) :\n" + "\n".join(f"• {n}" for n in envoyees))

    print(f"{len(envoyees)} facture(s) envoyée(s).")

if __name__ == "__main__":
    main()

import os, json, smtplib, urllib.request, urllib.parse, io, base64
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication
from datetime import datetime, timezone
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.utils import ImageReader
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

SMTP_HOST = os.environ.get("OVH_SMTP_HOST", "ssl0.ovh.net")
SMTP_PORT = int(os.environ.get("OVH_SMTP_PORT", "465"))
SMTP_USER = os.environ.get("OVH_SMTP_USER") or os.environ.get("OVH_IMAP_USER", "")
SMTP_PASS = os.environ.get("OVH_SMTP_PASS") or os.environ.get("OVH_IMAP_PASS", "")

TVA_RATE = 0.20

# À compléter plus tard (laisser vide = non affiché)
SOCIETE = ""
ADRESSE = ""
SIRET = ""
TVA_NUM = ""

# Optionnel : logo en base64 (data:image/png;base64,...)
LOGO_BASE64 = ""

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

def logo_image():
    if LOGO_BASE64:
        b64 = LOGO_BASE64.split(",")[-1]
        try:
            return ImageReader(io.BytesIO(base64.b64decode(b64)))
        except Exception:
            pass
    for p in ["assets/logo.png", "assets/logo.jpeg", "logo.png", "logo.jpeg"]:
        if os.path.exists(p):
            return ImageReader(p)
    return None

def generer_pdf_facture(cmd):
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    largeur, hauteur = A4

    rose = colors.HexColor("#9E4758")
    rose_clair = colors.HexColor("#F7E9EC")
    noir = colors.HexColor("#231F20")
    gris = colors.HexColor("#666666")

    total_ttc = to_float(cmd.get("total"))
    ht = round(total_ttc / (1 + TVA_RATE), 2)
    tva = round(total_ttc - ht, 2)

    img = logo_image()
    if img:
        try:
            c.drawImage(img, 50, hauteur - 145, width=110, height=110, mask='auto')
        except Exception:
            pass

    c.setFillColor(rose)
    c.setFont("Helvetica-Bold", 24)
    c.drawString(190, hauteur - 80, "FACTURE")

    c.setFillColor(gris)
    c.setFont("Helvetica", 9)
    y_ent = hauteur - 160
    if SOCIETE:
        c.drawString(50, y_ent, SOCIETE); y_ent -= 12
    if ADRESSE:
        c.drawString(50, y_ent, ADRESSE); y_ent -= 12
    if SIRET:
        c.drawString(50, y_ent, f"SIRET : {SIRET}"); y_ent -= 12
    if TVA_NUM:
        c.drawString(50, y_ent, f"TVA : {TVA_NUM}"); y_ent -= 12

    c.setFillColor(noir)
    c.setFont("Helvetica", 11)
    y = y_ent - 20
    c.drawString(50, y, f"Facture n° : {cmd.get('facture_num') or cmd.get('numero_commande')}"); y -= 20
    c.drawString(50, y, f"Commande : {cmd.get('numero_commande')}"); y -= 20
    c.drawString(50, y, f"Date : {(cmd.get('created_at') or '')[:10]}"); y -= 30

    c.setFillColor(rose)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "CLIENT"); y -= 20
    c.setFillColor(noir)
    c.setFont("Helvetica", 11)
    c.drawString(50, y, f"Nom : {cmd.get('client_nom') or '-'}"); y -= 18
    c.drawString(50, y, f"Email : {cmd.get('email') or '-'}"); y -= 18
    c.drawString(50, y, f"Adresse : {cmd.get('adresse') or '-'}"); y -= 30

    c.setFillColor(rose)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "ARTICLES"); y -= 20
    c.setFillColor(noir)
    c.setFont("Helvetica", 11)
    arts = cmd.get("articles") or []
    if isinstance(arts, str):
        try: arts = json.loads(arts)
        except Exception: arts = []
    for a in arts:
        c.drawString(60, y, f"- {a.get('nom')} ({a.get('size') or 'Unique'}) x{a.get('qty') or 1}")
        y -= 16

    y -= 10
    c.setFillColor(rose_clair)
    c.rect(50, y - 60, largeur - 100, 70, fill=1, stroke=0)
    c.setFillColor(noir)
    c.setFont("Helvetica", 11)
    c.drawString(60, y - 10, f"Total HT : {ht:.2f} €")
    c.drawString(60, y - 28, f"TVA 20 % : {tva:.2f} €")
    c.setFont("Helvetica-Bold", 13)
    c.setFillColor(rose)
    c.drawString(60, y - 50, f"Total TTC : {total_ttc:.2f} €")

    c.setFillColor(gris)
    c.setFont("Helvetica", 9)
    c.drawString(50, 40, "Paiement reçu — Merci pour votre confiance.")
    c.drawString(50, 25, "Pour toute question : sav@discount-live.fr")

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
        "commandes?select=*&facture_envoyee=eq.false&or=(statut.ilike.pay*,statut.ilike.en%20pr*,statut.ilike.exp*)&limit=100"  # payée, colis prêt ou déjà expédiée
    ) or []

    deja = set()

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
            total_ttc = to_float(cmd.get("total"))
            ht = round(total_ttc / (1 + TVA_RATE), 2)
            tva = round(total_ttc - ht, 2)
            existe = sb_request("GET", f"factures?numero_commande=eq.{urllib.parse.quote(str(num))}&select=id") or []
            if not existe:
                sb_request("POST", "factures", {
                    "facture_num": cmd.get("facture_num") or f"FAC-{num}",
                    "numero_commande": num,
                    "client_nom": cmd.get("client_nom"),
                    "email": email,
                    "montant_ht": ht,
                    "tva": tva,
                    "montant_ttc": total_ttc
                })
            sb_request("PATCH", f"commandes?id=eq.{cmd['id']}", {"facture_envoyee": True})
            envoyees.append(f"{num} → {email}")
        except Exception as e:
            print("Erreur facture:", num, type(e).__name__)  # journal public : pas d'e-mail

    if envoyees:
        send_tg("📤 Facture(s) envoyée(s) par e-mail :\n" + "\n".join(f"• {n}" for n in envoyees))

    print(f"{len(envoyees)} facture(s) envoyée(s).")

if __name__ == "__main__":
    main()

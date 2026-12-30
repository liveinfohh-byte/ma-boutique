"""Agent confirmation : envoie un e-mail de confirmation à chaque nouvelle commande.

Tourne toutes les 5 minutes (GitHub Actions). N'envoie qu'une fois par commande
(colonne commandes.confirmation_envoyee) et seulement pour les commandes de moins de 2 h.
"""
import os, json, smtplib, html, urllib.request, urllib.parse
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.utils import formataddr
from datetime import datetime, timezone, timedelta
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TG_CHAT = os.environ.get("TELEGRAM_CHAT_ID", "")

SMTP_HOST = os.environ.get("OVH_SMTP_HOST", "ssl0.ovh.net")
SMTP_PORT = int(os.environ.get("OVH_SMTP_PORT", "465"))
SMTP_USER = os.environ.get("OVH_SMTP_USER") or os.environ.get("OVH_IMAP_USER", "")
SMTP_PASS = os.environ.get("OVH_SMTP_PASS") or os.environ.get("OVH_IMAP_PASS", "")

SITE = "https://discount-live.fr"
FENETRE = timedelta(hours=2)


def sb_request(method, path, data=None):
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(f"{SUPABASE_URL}/rest/v1/{path}", data=body, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read().decode()
        return json.loads(raw) if raw else None


def send_tg(text):
    if not TG_TOKEN or not TG_CHAT:
        return
    data = urllib.parse.urlencode({"chat_id": TG_CHAT, "text": text[:4000]}).encode()
    try:
        urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data), timeout=15)
    except Exception as e:
        print("Telegram:", e)


def euros(v):
    try:
        return f"{float(v):.2f} €".replace(".", ",")
    except Exception:
        return f"{v} €"


def lignes_articles(c):
    arts = c.get("articles") or []
    if isinstance(arts, str):
        try:
            arts = json.loads(arts)
        except Exception:
            arts = []
    out = []
    for a in arts:
        nom = a.get("nom") or a.get("name") or a.get("prod") or "Article"
        taille = a.get("size") or a.get("taille") or "Unique"
        couleur = f" / {a['color']}" if a.get("color") else ""
        qte = a.get("qty") or 1
        out.append((f"{qte} × {nom} ({taille}{couleur})", euros(a.get("prix", ""))))
    return out


def construire_mail(c):
    num = c.get("numero_commande", "")
    prenom = (c.get("client_nom") or "").split(" ")[0] or "Bonjour"
    arts = lignes_articles(c)
    total = euros(c.get("total"))
    livraison = c.get("livraison_mode") or "Livraison"
    relais = c.get("point_relais") or ""
    adresse = c.get("adresse") or ""

    texte = (
        f"{prenom},\n\nMerci pour votre commande {num} chez Discount Live !\n\n"
        + "\n".join(f"- {l} : {p}" for l, p in arts)
        + f"\n\nTotal : {total}\nLivraison : {livraison}" + (f" — {relais}" if relais else "")
        + f"\nAdresse : {adresse}\n\n"
        "Vos pièces sont réservées 2 heures en attente de paiement : sans paiement dans ce délai, la réservation est annulée. Dès réception du paiement, "
        "elle est préparée et expédiée sous 24 h (hors dimanches et jours fériés).\n\n"
        f"Suivre ma commande : {SITE}  (bouton « Suivre mon colis », avec le numéro {num})\n"
        f"Retours sous 14 jours : {SITE}/#retour\n\n"
        "Une question ? Répondez simplement à cet e-mail.\n\nÀ très vite en live,\nL'équipe Discount Live"
    )

    e = html.escape
    rows = "".join(
        f'<tr><td style="padding:8px 0;border-bottom:1px solid #eadad5">{e(l)}</td>'
        f'<td style="padding:8px 0;border-bottom:1px solid #eadad5;text-align:right;white-space:nowrap">{e(p)}</td></tr>'
        for l, p in arts
    )
    corps = f"""<!doctype html><html lang="fr"><body style="margin:0;background:#f3e7e3;font-family:Arial,Helvetica,sans-serif;color:#161616">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3e7e3;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#faf2ef;border:1px solid #dec8c1;border-radius:14px;overflow:hidden">
<tr><td style="background:#161616;color:#f3e7e3;text-align:center;padding:18px;font-family:Georgia,serif;font-size:22px;letter-spacing:4px;font-weight:bold">DISCOUNT LIVE</td></tr>
<tr><td style="padding:26px 24px 8px">
<h1 style="font-family:Georgia,serif;font-size:24px;margin:0 0 8px">Merci {e(prenom)} !</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Votre commande <strong>{e(num)}</strong> est bien enregistrée et vos pièces sont <strong>réservées 2 heures</strong> en attente de paiement.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">{rows}
<tr><td style="padding:12px 0 0;font-weight:bold">Total</td><td style="padding:12px 0 0;text-align:right;font-weight:bold;color:#9e4758;font-size:16px">{e(total)}</td></tr></table>
<p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#5b4a46"><strong>Livraison :</strong> {e(livraison)}{(' — ' + e(relais)) if relais else ''}<br><strong>Adresse :</strong> {e(adresse)}</p>
<p style="margin:18px 0 0;font-size:14px;line-height:1.5">Dès réception de votre paiement, votre colis est préparé et <strong>expédié sous 24 h</strong> (hors dimanches et jours fériés).</p>
</td></tr>
<tr><td style="padding:18px 24px 26px" align="center">
<a href="{SITE}" style="display:inline-block;background:#161616;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:8px;font-size:14px">Suivre ma commande</a>
<p style="margin:16px 0 0;font-size:12px;color:#6b5a55">Retours sous 14 jours : <a href="{SITE}/#retour" style="color:#9e4758">demander un retour</a> • Une question ? Répondez à cet e-mail.</p>
</td></tr>
<tr><td style="background:#f3e7e3;text-align:center;padding:14px;font-size:12px;color:#6b5a55">Retrouvez-nous en live sur TikTok : <a href="https://www.tiktok.com/@discountlive.fr" style="color:#161616;font-weight:bold">@discountlive.fr</a></td></tr>
</table></td></tr></table></body></html>"""

    msg = MIMEMultipart("alternative")
    msg["From"] = formataddr(("Discount Live", SMTP_USER))
    msg["To"] = c["email"]
    msg["Reply-To"] = "commandes@discount-live.fr"
    msg["Subject"] = f"Confirmation de votre commande {num} — Discount Live"
    msg.attach(MIMEText(texte, "plain", "utf-8"))
    msg.attach(MIMEText(corps, "html", "utf-8"))
    return msg


def main():
    if not SMTP_USER or not SMTP_PASS:
        print("SMTP non configuré — rien envoyé.")
        return
    depuis = (datetime.now(timezone.utc) - FENETRE).isoformat()
    commandes = sb_request(
        "GET",
        "commandes?select=*&or=(confirmation_envoyee.is.null,confirmation_envoyee.eq.false)"
        f"&created_at=gte.{urllib.parse.quote(depuis)}&order=created_at.asc&limit=50",
    ) or []
    envoyees = []
    with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=30) as server:
        server.login(SMTP_USER, SMTP_PASS)
        for c in commandes:
            email = (c.get("email") or "").strip()
            if "@" not in email or (c.get("statut") or "").lower().startswith("annul"):
                continue
            try:
                server.sendmail(SMTP_USER, email, construire_mail(c).as_string())
                sb_request("PATCH", f"commandes?id=eq.{c['id']}", {"confirmation_envoyee": True})
                envoyees.append(f"{c.get('numero_commande')} → {email}")
            except Exception as ex:
                print("Erreur confirmation", c.get("numero_commande"), type(ex).__name__)  # journal public : pas d'e-mail
    if envoyees:
        send_tg("📤 E-mail de confirmation parti :\n" + "\n".join(f"• {n}" for n in envoyees))
    print(f"{len(envoyees)} confirmation(s) envoyée(s).")


if __name__ == "__main__":
    main()

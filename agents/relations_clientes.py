"""Agent relations clientes (toutes les 15 minutes) :
1. « Prévenez-moi » : e-mail dès qu'une couleur / taille épuisée revient en stock
2. Demande d'avis : e-mail 7 jours après l'expédition (une seule fois ; jamais pour une commande annulée, remboursée ou renvoyée)
3. Fidélité : à la 2e commande payée, code -10 % personnel (usage unique, 60 jours) pour la 3e
"""
import os, json, html, random, string, smtplib, urllib.request, urllib.parse
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.utils import formataddr
from datetime import datetime, timezone, timedelta
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TG_CHAT = os.environ.get("TELEGRAM_CHAT_ID", "")
SMTP_USER = os.environ.get("OVH_SMTP_USER") or os.environ.get("OVH_IMAP_USER", "")
SMTP_PASS = os.environ.get("OVH_SMTP_PASS") or os.environ.get("OVH_IMAP_PASS", "")
SITE = "https://discount-live.fr"
REMISE_FIDELITE = 10
DEBUT = "2026-12-22T00:00:00Z"  # les commandes de test d'avant le lancement ne comptent pas
e = html.escape


def sb(method, path, data=None):
    req = urllib.request.Request(f"{SUPABASE_URL}/rest/v1/{path}", method=method,
        data=json.dumps(data).encode() if data is not None else None,
        headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}", "Accept": "application/json",
                 "Content-Type": "application/json", "Prefer": "return=representation"})
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read().decode()
        return json.loads(raw) if raw else None


def tg(texte):
    if not TG_TOKEN or not TG_CHAT: return
    data = urllib.parse.urlencode({"chat_id": TG_CHAT, "text": texte[:4000], "parse_mode": "HTML",
                                   "link_preview_options": json.dumps({"is_disabled": True})}).encode()
    try: urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data), timeout=15)
    except Exception as ex: print("Telegram :", ex)


def gabarit(titre, corps, bouton_txt, bouton_url):
    return f"""<!doctype html><html lang="fr"><body style="margin:0;background:#f3e7e3;font-family:Arial,Helvetica,sans-serif;color:#161616">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3e7e3;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#faf2ef;border:1px solid #dec8c1;border-radius:14px;overflow:hidden">
<tr><td style="background:#161616;color:#f3e7e3;text-align:center;padding:18px;font-family:Georgia,serif;font-size:22px;letter-spacing:4px;font-weight:bold">DISCOUNT LIVE</td></tr>
<tr><td style="padding:26px 24px"><h1 style="font-family:Georgia,serif;font-size:23px;margin:0 0 12px">{titre}</h1>{corps}
<p style="margin:22px 0 0;text-align:center"><a href="{bouton_url}" style="display:inline-block;background:#161616;color:#fff;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:8px">{bouton_txt}</a></p></td></tr>
<tr><td style="background:#f3e7e3;text-align:center;padding:14px;font-size:11px;color:#6b5a55">Vous recevez cet e-mail suite à une commande ou une demande sur discount-live.fr. Pour ne plus en recevoir, répondez « STOP ».</td></tr>
</table></td></tr></table></body></html>"""


def envoyer(to, sujet, texte, corps_html):
    msg = MIMEMultipart("alternative")
    msg["From"] = formataddr(("Discount Live", SMTP_USER)); msg["To"] = to
    msg["Reply-To"] = "contact@discount-live.fr"; msg["Subject"] = sujet
    msg.attach(MIMEText(texte, "plain", "utf-8")); msg.attach(MIMEText(corps_html, "html", "utf-8"))
    with smtplib.SMTP_SSL("ssl0.ovh.net", 465, timeout=30) as s:
        s.login(SMTP_USER, SMTP_PASS); s.sendmail(SMTP_USER, [to], msg.as_string())
    tg(f"📤 <b>E-mail parti</b>\nÀ : {e(to)}\nObjet : {e(sujet)}\n\n<blockquote expandable>{e(texte)}</blockquote>")


def parse(d):
    try: return datetime.fromisoformat(str(d).replace("Z", "+00:00"))
    except Exception: return None


def stock_dispo(p, couleur, taille):
    try: cols = json.loads(p.get("couleurs") or "[]") or []
    except Exception: cols = []
    if not cols or not couleur: return int(p.get("stock") or 0)
    c = next((x for x in cols if x.get("nom") == couleur), None)
    if not c: return 0
    t = c.get("tailles")
    if isinstance(t, dict) and taille in t: return int(t.get(taille) or 0)
    return int(c.get("stock") or 0)


def alertes_stock():
    n = 0
    alertes = []
    while len(alertes) < 20000:  # par pages : une pièce jamais revenue ne bloque pas les autres
        page = sb("GET", f"alertes_stock?select=*&envoye_le=is.null&order=cree_le.asc,id.asc&limit=1000&offset={len(alertes)}") or []
        alertes += page
        if len(page) < 1000: break
    if not alertes: return 0
    prods = {}
    for p in sb("GET", "produits?select=id,ref_code,nom,prix,stock,couleurs,image_url") or []:
        prods[p.get("ref_code") or f"PRD-{p['id']}"] = p
        prods[f"PRD-{p['id']}"] = p
    for a in alertes:
        p = prods.get(a["produit_ref"])
        if not p or stock_dispo(p, a.get("couleur"), a.get("taille")) <= 0: continue
        detail = " – ".join(x for x in [a.get("couleur"), ("taille " + a["taille"]) if a.get("taille") else ""] if x)
        url = f"{SITE}/?produit={urllib.parse.quote(a['produit_ref'])}"
        try:
            envoyer(a["email"], f"Elle est de retour : {p['nom']}",
                    f"Bonne nouvelle ! {p['nom']} {detail} est de nouveau disponible, en quantité limitée : {url}",
                    gabarit("Elle est de retour ! ✨",
                            f"<p style='font-size:15px;line-height:1.5'>La pièce que vous attendiez est de nouveau disponible :<br><strong>{e(p['nom'])}</strong> {e(detail)} — {float(p.get('prix') or 0):.2f} €.</p>"
                            "<p style='font-size:14px'>Les quantités sont limitées : premier arrivé, premier servi.</p>",
                            "Je la veux", url))
            sb("PATCH", f"alertes_stock?id=eq.{a['id']}", {"envoye_le": datetime.now(timezone.utc).isoformat()})
            n += 1
        except Exception as ex:
            print("Alerte stock :", type(ex).__name__)  # journal public : pas d'e-mail
    return n


def demandes_avis():
    n = 0
    limite = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    cmds = sb("GET", "commandes?select=id,numero_commande,client_nom,email,expediee_le&avis_demande_le=is.null"
                     f"&expediee_le=lte.{urllib.parse.quote(limite)}&or=(statut.ilike.exp*,statut.ilike.livr*)&limit=50") or []  # jamais une commande annulée ou remboursée
    if not cmds: return 0
    renvois = {r.get("numero_commande") for r in sb("GET", "retours?select=numero_commande&limit=5000") or []}
    for c in cmds:
        if not c.get("email") or c.get("numero_commande") in renvois: continue  # elle renvoie sa pièce : on ne lui demande pas si ça lui plaît
        prenom = (c.get("client_nom") or "").split(" ")[0] or "Bonjour"
        try:
            envoyer(c["email"], "Votre avis compte énormément pour nous 💕",
                    f"{prenom}, vous avez reçu votre commande {c['numero_commande']} : qu'en pensez-vous ? Laissez votre avis en 30 secondes : {SITE}/?avis={c['numero_commande']}#dl-avis",
                    gabarit(f"{e(prenom)}, alors, ça vous plaît ?",
                            f"<p style='font-size:15px;line-height:1.5'>Votre commande <strong>{e(c['numero_commande'])}</strong> est arrivée il y a quelques jours. "
                            "Votre avis aide les autres clientes à choisir leur taille et nous fait chaud au cœur.</p>"
                            "<p style='font-size:14px'>Ça prend 30 secondes, promis !</p>",
                            "Laisser mon avis", f"{SITE}/?avis={c['numero_commande']}#dl-avis"))
            sb("PATCH", f"commandes?id=eq.{c['id']}", {"avis_demande_le": datetime.now(timezone.utc).isoformat()})
            n += 1
        except Exception as ex:
            print("Demande d'avis :", type(ex).__name__)
    return n


def fidelite():
    n = 0
    payees = sb("GET", "commandes?select=email,client_nom,numero_commande,statut&or=(statut.ilike.pay*,statut.ilike.exp*,statut.ilike.livr*)"
                       f"&created_at=gte.{DEBUT}&limit=2000") or []
    par_mail = {}
    for c in payees:
        m = (c.get("email") or "").strip().lower()
        if m: par_mail.setdefault(m, []).append(c)
    deja = {(x.get("email_reserve") or "").lower() for x in (sb("GET", "codes_promo?select=email_reserve&note=eq.fidelite") or [])}
    for m, cmds in par_mail.items():
        if len(cmds) < 2 or m in deja: continue
        code = "FIDELE-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
        fin = datetime.now(timezone.utc) + timedelta(days=60)
        try:
            sb("POST", "codes_promo", {"code": code, "pct": REMISE_FIDELITE, "expire_le": fin.isoformat(), "usages_max": 1,
                                        "email_reserve": m, "note": "fidelite"})
            prenom = (cmds[0].get("client_nom") or "").split(" ")[0] or "Bonjour"
            envoyer(m, f"Un cadeau pour vous : -{REMISE_FIDELITE} % 🎁",
                    f"{prenom}, merci pour votre fidélité ! Votre code personnel {code} vous offre -{REMISE_FIDELITE} % sur votre prochaine commande, jusqu'au {fin.strftime('%d/%m/%Y')}.",
                    gabarit(f"Merci {e(prenom)} ! 🎁",
                            f"<p style='font-size:15px;line-height:1.5'>Pour vous remercier de votre fidélité, voici votre code personnel :</p>"
                            f"<p style='text-align:center;font-size:28px;font-weight:900;letter-spacing:2px;margin:14px 0'>{code}</p>"
                            f"<p style='font-size:14px;text-align:center'>-{REMISE_FIDELITE} % sur votre prochaine commande • valable jusqu'au {fin.strftime('%d/%m/%Y')} • utilisable une fois avec cet e-mail</p>",
                            "J'en profite", SITE))
            n += 1
        except Exception as ex:
            print("Fidélité :", type(ex).__name__)
    return n


def main():
    if not SMTP_USER or not SMTP_PASS:
        print("SMTP non configuré"); return
    a, b, c = alertes_stock(), demandes_avis(), fidelite()
    print(f"{a} alertes, {b} avis, {c} fidélité")


if __name__ == "__main__":
    main()

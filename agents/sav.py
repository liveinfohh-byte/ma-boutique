# Robot des mails : prévient sur Telegram pour CHAQUE mail reçu.
# - clientes : alerte + brouillon de réponse avec boutons (comme avant)
# - publicités, rapports Google, mails revenus, ses propres mails, médiateur, comptable :
#   alerte simple, sans réponse toute faite
# - publicités et mails techniques sont rangés dans leur dossier, jamais supprimés
# Le dépôt et ses journaux sont publics : ne jamais écrire ici ni afficher une adresse ou un contenu.
import os, re, json, html, hashlib, imaplib, email, urllib.request, urllib.parse
from datetime import datetime, timedelta, timezone
from email.header import decode_header
from email.utils import parseaddr
import reseau  # réessaie tout seul en cas de coupure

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
    payload = {"chat_id": TG_CHAT, "text": text[:4000]}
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

def texte_partie(part):
    brut = part.get_payload(decode=True) or b""
    try:
        return brut.decode(part.get_content_charset() or "utf-8", errors="ignore")
    except LookupError:
        return brut.decode("utf-8", errors="ignore")

def get_body(msg):
    page = ""
    for part in msg.walk():
        if part.is_multipart() or part.get_filename():
            continue
        if part.get_content_type() == "text/plain":
            t = texte_partie(part).strip()
            if t:
                return t
        elif part.get_content_type() == "text/html" and not page:
            page = texte_partie(part)
    page = re.sub(r"(?is)<(style|script|head)\b.*?</\1>", " ", page)
    page = html.unescape(re.sub(r"(?s)<[^>]+>", " ", page))
    return re.sub(r"\s+", " ", page).strip()

def classer(objet, contenu):
    txt = (objet + " " + contenu).lower()
    if any(w in txt for w in ["pas reçu", "jamais reçu", "pas recu", "jamais recu", "colis perdu"]):
        return "commande", True
    if any(w in txt for w in ["facture", "paiement"]):
        return "facture", False
    if any(w in txt for w in ["commande", "suivi", "colis", "livraison", "où est"]):
        return "commande", ("jamais reçu" in txt or "pas reçu" in txt)
    if any(w in txt for w in ["bonjour", "question", "produit", "taille", "dispo"]):
        return "question", False
    return "autre", any(w in txt for w in MOTS_URGENTS)

def brouillon_simple(categorie):
    if categorie == "commande":
        return ("Bonjour,\n\nMerci pour votre message concernant votre commande. "
                "Nous vérifions cela et revenons vers vous très rapidement." + SIGNATURE)
    if categorie == "facture":
        return ("Bonjour,\n\nVous trouverez les éléments de facturation demandés. "
                "N'hésitez pas à revenir vers nous si besoin." + SIGNATURE)
    if categorie == "question":
        return ("Bonjour,\n\nMerci pour votre intérêt. Nous vous répondons dès que possible." + SIGNATURE)
    return "Bonjour,\n\nMerci pour votre message, nous revenons vers vous rapidement." + SIGNATURE

def envoyer_notification(mail_id, de, objet, categorie, urgent, brouillon, contenu):
    prefix = "🚨 URGENT — " if urgent else ""
    texte = (
        f"{prefix}📧 Nouveau mail\n"
        f"De : {de}\n"
        f"Objet : {objet}\n"
        f"Catégorie : {categorie}\n\n"
        f"{extrait(contenu) if contenu else '(mail vide)'}\n\n"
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

# --- Tri des mails ---
JOURS = 14          # on relit les 14 derniers jours : un mail déjà ouvert est signalé quand même
MAX_PAR_PASSAGE = 30
LONGUEUR_MAX = 50000   # mail enregistré en entier
ANCIENNE_COUPE = 2000
DOSSIER_PUB = "Démarchages"
DOSSIER_SITE = "Site et sécurité"

# Un seul de ces mots suffit : on traite le mail comme celui d'une cliente
MOTS_CLIENTE = re.compile(
    r"\btik-\d|\bma commande|\bmon colis|\bma robe|\bmon code|\bcode live|\bpas re[çc]u|\bjamais re[çc]u"
    r"|\bsuivi (de|du) (mon |ma )?(colis|commande)|\bnum[ée]ro de commande|\brembours|\br[ée]tract|\bretourner"
    r"|\bma taille|\bquelle taille|\ben taille|\bmon paiement|\bma facture|\bj'ai command[ée]|\bmondial relay|\bpoint relais", re.I)

MOTS_PUB = [r"\bseo\b|\bse0\b", r"r[ée]f[ée]rencement", r"votre (site|domaine)", r"cr[ée]ation de site|refonte",
            r"prospection|communication commerciale", r"ne plus recevoir|d[ée]sinscri|unsubscribe",
            r"visibilit[ée]|online presence", r"\bagence\b|we specialize|we offer|our services",
            r"acheteurs|chiffre d'affaires|booste", r"dev3?e?lopment|automation|ai solutions",
            r"rendez-vous|appel de \d+ min|dernier e-?mail", r"discount-live\.fr (peut|est r[ée]serv)"]

def type_mail(de, objet, contenu, msg, contacts):
    adresse = parseaddr(de)[1].lower()
    domaine = adresse.rsplit("@", 1)[-1]
    local = adresse.split("@")[0]
    def du(d):
        return domaine == d or domaine.endswith("." + d)
    if contacts.get(adresse) == "mediateur" or du("cm2c.net"):
        return "mediateur"
    if contacts.get(adresse) == "comptable":
        return "comptable"
    if local in ("mailer-daemon", "postmaster") or msg.get_content_type() == "multipart/report":
        return "revenu"
    if contacts.get(adresse) == "moi" or du("discount-live.fr"):
        return "moi"
    if "dmarc" in local or objet.lower().startswith("report domain:"):
        return "rapport"
    if du("cloudflare.com"):
        return "technique"
    texte = f"{objet} {contenu}"
    if MOTS_CLIENTE.search(texte):
        return "cliente"
    if re.match(r"(no-?_?reply|ne-?pas-?repondre|donotreply)", local) or du("ovh.com") or du("ovh.net") or du("ovhcloud.com"):
        return "service"
    points = sum(bool(re.search(m, texte, re.I)) for m in MOTS_PUB)
    if points >= 2 or (points >= 1 and msg.get("List-Unsubscribe")):
        return "pub"
    return "cliente"

TITRES = {
    "mediateur": "⚖️ Le MÉDIATEUR t'a répondu",
    "comptable": "🧾 Mail de ta comptable",
    "revenu": "↩️ Un mail n'est pas arrivé",
    "moi": "📝 Mail venant de toi ou du site",
    "rapport": "🛡️ Rapport de protection des mails",
    "technique": "🛠️ Mail technique",
    "service": "📄 Mail automatique",
    "pub": "📢 Publicité",
}
CONSEILS = {
    "mediateur": "👉 À lire. Ne signe rien et ne paie rien avant d'avoir vérifié.",
    "comptable": "👉 À lire et à répondre toi-même.",
    "moi": "Rien à faire.",
    "rapport": "Rien à faire.",
    "service": "⚠️ Ne clique pas sur un lien de ce mail sans être sûre de qui l'envoie.",
    "pub": "Rien à faire.",
}
DOSSIERS = {"rapport": DOSSIER_SITE, "technique": DOSSIER_SITE, "pub": DOSSIER_PUB}

def expediteur_verifie(msg):
    """True, False, ou None si le serveur n'a rien indiqué. Seule la première ligne compte : les suivantes peuvent être écrites par l'expéditeur."""
    lignes = msg.get_all("Authentication-Results") or []
    m = re.search(r"\bdmarc=(\w+)", str(lignes[0]), re.I) if lignes else None
    return None if not m else m.group(1).lower() == "pass"

def alerte_simple(genre, mail_id, de, objet, contenu, dossier, indesirable, verifie=None):
    lignes = [TITRES.get(genre, "📧 Nouveau mail")]
    if genre in ("comptable", "mediateur") and verifie is not True:
        lignes.append("🚨 ATTENTION : l'expéditeur n'est pas le bon, c'est sans doute un FAUX mail." if verifie is False
                      else "⚠️ Expéditeur non vérifié. Pour un paiement ou un RIB, appelle avant de faire quoi que ce soit.")
    if indesirable:
        lignes.append("⚠️ Rangé par OVH dans les indésirables (Spam)")
    lignes += [f"De : {de}", f"Objet : {objet}"]
    if genre == "revenu":
        perdu = re.search(r"<([^<>\s]+@[^<>\s]+)>\s*:", contenu)
        lignes.append(f"👉 L'adresse {perdu.group(1)} n'a pas marché : la personne n'a rien reçu." if perdu
                      else "👉 La personne n'a peut-être rien reçu.")
    elif contenu and genre != "rapport":
        lignes += ["", extrait(contenu)]
    if CONSEILS.get(genre):
        lignes += ["", CONSEILS[genre]]
    if dossier:
        lignes.append(f"📁 À retrouver dans « {dossier} »")
    boutons = None
    if genre in ("pub", "service", "cliente") and mail_id:
        boutons = {"inline_keyboard": [[{"text": "✏️ Répondre quand même", "callback_data": f"edit:{mail_id}"}]]}
    send_tg("\n".join(lignes), boutons)

def extrait(contenu):
    t = re.sub(r"\s+", " ", contenu).strip()
    return "« " + (t[:400] + "…" if len(t) > 400 else t) + " »"

def nom_imap(nom):
    """Nom de dossier au format IMAP (les accents y sont codés)."""
    import base64
    code = re.sub(r"[^\x20-\x7e]+", lambda m: "&" + base64.b64encode(m.group().encode("utf-16-be"))
                  .decode().rstrip("=").replace("/", ",") + "-", nom.replace("&", "&-"))
    return f'"{code}"'

def ranger(mail, uid, dossier):
    """Déplace un mail. Au moindre doute il reste dans la boîte de réception ; rien n'est supprimé."""
    if "MOVE" not in mail.capabilities:
        return False
    try:
        typ, _ = mail.uid("MOVE", uid, nom_imap(dossier))
        return typ == "OK"
    except imaplib.IMAP4.error:
        return False

def lire_contacts():
    try:
        return {c["adresse"]: c["genre"] for c in sb_request("GET", "mail_contacts?select=adresse,genre") or []}
    except Exception as e:
        print("Contacts illisibles :", type(e).__name__)
        return {}

def traiter(mail, uid, contacts, indesirable=False):
    """Signale un mail. Renvoie True s'il était nouveau."""
    # PEEK : le mail n'est marqué « lu » qu'une fois l'alerte partie
    typ, tete = mail.uid("FETCH", uid, "(BODY.PEEK[HEADER.FIELDS (MESSAGE-ID)])")
    message_id = (email.message_from_bytes(tete[0][1]).get("Message-ID") or "").strip()
    msg = None
    if not message_id:
        typ, d = mail.uid("FETCH", uid, "(BODY.PEEK[])")
        msg = email.message_from_bytes(d[0][1])
        message_id = "sans-id-" + hashlib.sha256(d[0][1]).hexdigest()[:32]

    connu = sb_request("GET", f"{TABLE}?message_id=eq.{urllib.parse.quote(message_id, safe='')}&select=id,contenu")
    if connu:
        # anciens mails enregistrés coupés à 2000 caractères : on récupère la suite, sans nouvelle alerte
        if len(connu[0].get("contenu") or "") == ANCIENNE_COUPE:
            if msg is None:
                typ, d = mail.uid("FETCH", uid, "(BODY.PEEK[])")
                msg = email.message_from_bytes(d[0][1])
            entier = get_body(msg).replace("\x00", "")[:LONGUEUR_MAX]
            if len(entier) > ANCIENNE_COUPE:
                sb_request("PATCH", f"{TABLE}?id=eq.{connu[0]['id']}", {"contenu": entier})
        return False
    if msg is None:
        typ, d = mail.uid("FETCH", uid, "(BODY.PEEK[])")
        msg = email.message_from_bytes(d[0][1])

    de = decode_mime(msg.get("From"))
    objet = decode_mime(msg.get("Subject"))
    contenu = get_body(msg).replace("\x00", "")[:LONGUEUR_MAX]
    debut = contenu[:2000]  # le tri se fait sur le début du mail
    genre = type_mail(de, objet, debut, msg, contacts)
    simple = genre != "cliente" or indesirable
    categorie, urgent = (genre, False) if simple else classer(objet, debut)
    brouillon = "" if simple else brouillon_simple(categorie)

    rec = sb_request("POST", TABLE, {
        "message_id": message_id, "de": de, "objet": objet, "contenu": contenu,
        "categorie": categorie, "urgent": urgent, "brouillon": brouillon,
        "statut": "sans_reponse" if simple else "en_attente"})
    mail_id = rec[0]["id"]

    dossier = None
    try:
        if simple:
            prevu = None if indesirable else DOSSIERS.get(genre)
            alerte_simple(genre, mail_id, de, objet, contenu, prevu, indesirable, expediteur_verifie(msg))
            dossier = prevu
        else:
            envoyer_notification(mail_id, de, objet, categorie, urgent, brouillon, contenu)
    except Exception:
        # l'alerte n'est pas partie : on oublie ce mail pour réessayer au prochain passage
        sb_request("DELETE", f"{TABLE}?id=eq.{mail_id}")
        raise

    if not indesirable:
        mail.uid("STORE", uid, "+FLAGS", "(\\Seen)")
        if dossier:
            ranger(mail, uid, dossier)
    return True

def main():
    contacts = lire_contacts()
    mail = imaplib.IMAP4_SSL(IMAP_HOST, IMAP_PORT)
    mail.login(IMAP_USER, IMAP_PASS)
    jour = datetime.now(timezone.utc) - timedelta(days=JOURS)
    mois = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][jour.month - 1]
    depuis = f"{jour.day:02d}-{mois}-{jour.year}"

    nouveaux = erreurs = 0
    for boite in ("INBOX", "Junk"):
        typ, _ = mail.select(f'"{boite}"')
        if typ != "OK":
            continue
        typ, data = mail.uid("SEARCH", None, f"(SINCE {depuis})")
        for uid in (data[0] or b"").split():
            if nouveaux >= MAX_PAR_PASSAGE:
                break
            try:
                nouveaux += traiter(mail, uid.decode(), contacts, indesirable=(boite == "Junk"))
            except Exception as e:
                erreurs += 1
                print("Erreur:", type(e).__name__)  # journal public

    mail.logout()
    print(f"Agent SAV terminé : {nouveaux} nouveau(x), {erreurs} erreur(s).")

if __name__ == "__main__":
    main()

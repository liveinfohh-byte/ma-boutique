import os, re, html, json, urllib.request, urllib.parse
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]
GROQ_KEY = os.environ["GROQ_API_KEY"]

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL = "openai/gpt-oss-120b"

def sb_get(table, query=""):
    url = f"{SUPABASE_URL}/rest/v1/{table}" + (f"?{query}" if query else "")
    req = urllib.request.Request(url, headers={
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json"
    })
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())

def groq(prompt):
    payload = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": "Tu es un expert en mode féminine et en live shopping TikTok. Réponds en français, style élégant, court et naturel. "
             "Écris en texte simple, facile à lire sur un téléphone : pas d'étoiles, pas de dièses, pas de tableaux, pas de lignes de tirets. "
             "N'invente ni matière, ni prix, ni remise, ni chiffre. N'invite jamais à acheter hors de TikTok et ne parle pas de lien ou de site : TikTok montre moins ces vidéos."},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.7,
        "reasoning_effort": "low",
        "max_tokens": 1500  # 300 coupait les réponses au milieu
    }
    req = urllib.request.Request(GROQ_URL, data=json.dumps(payload).encode(), headers={
        "Authorization": f"Bearer {GROQ_KEY}",
        "Content-Type": "application/json",
        "User-Agent": "DiscountLive-Agent/1.0"
    })
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read().decode())
        choix = data["choices"][0]
        return propre(choix["message"]["content"], choix.get("finish_reason") == "length")

def propre(t, coupe=False):
    """Texte prêt pour Telegram : plus aucun signe de mise en forme brut, et jamais une phrase coupée."""
    t = (t or "").strip()
    if coupe:  # réponse trop longue : on s'arrête à la dernière ligne complète
        t = t.rsplit("\n", 1)[0].strip()
    t = html.escape(t, quote=False)
    t = re.sub(r"^\s*([-*_]\s*){3,}$", "", t, flags=re.M)          # lignes de séparation
    t = re.sub(r"^\s*#+\s*(.+?)\s*#*$", r"**\1**", t, flags=re.M)  # titres
    t = re.sub(r"^(\s*)[-*]\s+", r"\1• ", t, flags=re.M)           # puces
    t = re.sub(r"\*\*(?=\S)([^\n]+?)\*\*", r"<b>\1</b>", t)
    t = t.replace("<b><b>", "<b>").replace("</b></b>", "</b>").replace("*", "").replace("`", "")
    return re.sub(r"\n{3,}", "\n\n", t).strip()

def send_tg(text):
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text,
        "parse_mode": "HTML"
    }).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data)
    with urllib.request.urlopen(req) as r:
        return r.read()

def main():
    prods = sb_get("produits", "select=*") or []
    commandes = sb_get("commandes", "select=*&order=created_at.desc&limit=200") or []

    erreurs = []

    # 1. Descriptions manquantes (description ou desc)
    sans_desc = [
        p for p in prods
        if not (p.get("description") or p.get("desc") or "").strip()
    ]
    propositions = []
    for p in sans_desc[:3]:
        prompt = f"Écris une description produit courte (2 phrases max) pour : {p.get('nom')}, prix {p.get('prix')} €, tailles {p.get('tailles')}."
        try:
            desc = groq(prompt)
            propositions.append((p, desc))
        except Exception as e:
            erreurs.append(f"Groq description : {e}")

    # 2. Script de live
    top = sorted(prods, key=lambda x: int(x.get("stock") or 0), reverse=True)[:1]
    nom_top = top[0].get("nom") if top else "nos pièces"
    try:
        script = groq(f"Propose un titre accrocheur pour un live TikTok, une phrase d'ouverture et 3 accroches courtes pour vendre '{nom_top}'.")
    except Exception as e:
        script = ""
        erreurs.append(f"Groq script : {e}")

    # 3. Idées TikTok
    try:
        idees = groq(f"Donne 3 idées de vidéos TikTok courtes pour promouvoir '{nom_top}'. Pour chacune : un titre, le concept en 2 phrases, puis le texte à l'écran. 60 mots maximum par idée.")
    except Exception as e:
        idees = ""
        erreurs.append(f"Groq idées : {e}")

    # 4. Analyse des ventes
    noms_vendus = set()
    for c in commandes:
        arts = c.get("articles") or []
        if isinstance(arts, str):
            try:
                arts = json.loads(arts)
            except Exception:
                arts = []
        for a in arts:
            noms_vendus.add((a.get("nom") or "").strip().lower())
    jamais_vendus = [
        p.get("nom") for p in prods
        if (p.get("nom") or "").lower() not in noms_vendus
    ]

    # 5. Message Telegram
    msg = ["🎨 <b>Marketing Discount Live</b>", ""]

    if propositions:
        msg.append("🛍️ <b>Descriptions à valider :</b>")
        for p, desc in propositions:
            msg.append(f"• <b>{html.escape(str(p.get('nom')), quote=False)}</b>\n{desc}")
        msg.append("")
    else:
        msg.append("🛍️ Toutes les descriptions sont remplies ✅")
        msg.append("")

    if script:
        msg.append("🎤 <b>Script de live :</b>")
        msg.append(script)
        msg.append("")

    if idees:
        msg.append("📱 <b>Idées TikTok :</b>")
        msg.append(idees)
        msg.append("")

    if jamais_vendus:
        msg.append(f"📊 Jamais vendu : <b>{html.escape(str(jamais_vendus[0]), quote=False)}</b> → à mettre en avant")

    if erreurs:
        msg.append("")
        msg.append("⚠️ <b>Erreurs Groq :</b>")
        for e in erreurs[:5]:
            msg.append(f"• {html.escape(str(e), quote=False)}")

    paquet = ""  # Telegram refuse plus de 4096 signes : on envoie en plusieurs messages, sans couper une ligne
    for ligne in "\n".join(msg).split("\n"):
        if len(paquet) + len(ligne) > 3800:
            send_tg(paquet); paquet = ""
        paquet += ligne + "\n"
    if paquet.strip(): send_tg(paquet)
    print("Marketing envoyé sur Telegram.")

if __name__ == "__main__":
    main()

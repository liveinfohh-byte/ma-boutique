import os, json, urllib.request, urllib.parse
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
            {"role": "system", "content": "Tu es un expert en mode féminine et en live shopping TikTok. Réponds en français, style élégant, court et vendeur."},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.7,
        "max_tokens": 300
    }
    req = urllib.request.Request(GROQ_URL, data=json.dumps(payload).encode(), headers={
        "Authorization": f"Bearer {GROQ_KEY}",
        "Content-Type": "application/json",
        "User-Agent": "DiscountLive-Agent/1.0"
    })
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read().decode())
        return data["choices"][0]["message"]["content"].strip()

def send_tg(text):
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text[:4000],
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
        idees = groq(f"Donne 3 idées de vidéos TikTok courtes (concept + texte à l'écran) pour promouvoir '{nom_top}'.")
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
            msg.append(f"• <b>{p.get('nom')}</b>\n{desc}")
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
        msg.append(f"📊 Jamais vendu : <b>{jamais_vendus[0]}</b> → à mettre en avant")

    if erreurs:
        msg.append("")
        msg.append("⚠️ <b>Erreurs Groq :</b>")
        for e in erreurs[:5]:
            msg.append(f"• {e}")

    send_tg("\n".join(msg))
    print("Marketing envoyé sur Telegram.")

if __name__ == "__main__":
    main()

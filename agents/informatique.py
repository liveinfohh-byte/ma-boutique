
import os, json, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]
SITE_URL = os.environ.get("SITE_URL", "https://discount-live.fr")

def sb_get(table, query=""):
    url = f"{SUPABASE_URL}/rest/v1/{table}" + (f"?{query}" if query else "")
    req = urllib.request.Request(url, headers={
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json"
    })
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())

def check_url(url):
    try:
        req = urllib.request.Request(url, method="GET", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status
    except Exception as e:
        return f"erreur: {e}"

def send_tg(text):
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text[:4000],
        "parse_mode": "HTML"
    }).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data)
    with urllib.request.urlopen(req) as r:
        return r.read()

def parse_date(s):
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None

def main():
    now = datetime.now(timezone.utc)
    rouges = []
    jaunes = []
    idees = []

    status = check_url(SITE_URL)
    if status != 200:
        rouges.append(f"Site {SITE_URL} → {status}")

    try:
        prods = sb_get("produits", "select=*")
    except Exception as e:
        send_tg(f"🚨 <b>Supabase injoignable</b>\n{e}")
        return

    try:
        commandes = sb_get("commandes", "select=*&order=created_at.desc&limit=500")
        codes = sb_get("codes_live", "select=*&limit=500")
        avis = sb_get("avis_clients", "select=*&limit=200")
    except Exception as e:
        rouges.append(f"Lecture Supabase partielle : {e}")
        commandes, codes, avis = [], [], []

    for p in prods:
        nom = p.get("nom") or "?"
        if not p.get("image_url"):
            rouges.append(f"Produit {nom} sans image")
        if not p.get("description"):
            jaunes.append(f"Produit {nom} sans description")
        if float(p.get("prix") or 0) <= 0:
            rouges.append(f"Produit {nom} prix ≤ 0")
        if int(p.get("stock") or 0) < 0:
            rouges.append(f"Produit {nom} stock négatif ({p.get('stock')})")
        elif int(p.get("stock") or 0) <= 2:
            jaunes.append(f"Stock faible : {nom} (reste {p.get('stock')})")
        if p.get("en_vedette") and int(p.get("stock") or 0) <= 0:
            rouges.append(f"Produit en vedette épuisé : {nom}")

    bloques = 0
    payees_sans_suivi = 0
    vus = set()
    for c in commandes:
        num = c.get("numero_commande") or "?"
        if num in vus:
            rouges.append(f"Doublon numero_commande : {num}")
        vus.add(num)

        statut = (c.get("statut") or "").lower()
        cree = parse_date(c.get("created_at") or "")
        if "attente" in statut and cree and now - cree > timedelta(hours=2):
            bloques += 1
        if "pay" in statut and not c.get("tracking"):
            payees_sans_suivi += 1

    if bloques:
        rouges.append(f"{bloques} commande(s) bloquée(s) en attente > 2h")
    if payees_sans_suivi:
        jaunes.append(f"{payees_sans_suivi} commande(s) payée(s) sans n° de suivi")

    codes_dormants = 0
    vus_codes = set()
    for c in codes:
        code = c.get("code")
        if code in vus_codes:
            jaunes.append(f"Code Live doublon : {code}")
        vus_codes.add(code)
        cree = parse_date(c.get("created_at") or "")
        if not c.get("utilise") and cree and now - cree > timedelta(hours=24):
            codes_dormants += 1
    if codes_dormants:
        jaunes.append(f"{codes_dormants} code(s) Live non utilisé(s) depuis 24h")

    avis_attente = [a for a in avis if not a.get("approuve")]
    if avis_attente:
        jaunes.append(f"{len(avis_attente)} avis client(s) à approuver")

    mauvais = [a for a in avis if int(a.get("note") or 5) <= 3]
    if mauvais:
        jaunes.append(f"{len(mauvais)} avis client(s) avec note ≤ 3")

    if prods:
        top = sorted(prods, key=lambda p: int(p.get("stock") or 0), reverse=True)[0]
        idees.append(f"Mettre en avant « {top.get('nom')} » dans le prochain live")
    if not any(p.get("en_vedette") for p in prods):
        idees.append("Aucun produit en vedette : en mettre un avant le prochain live")
    idees.append("Créer un code promo de bienvenue pour les nouveaux clients")
    idees.append("Ajouter une section « avis clients » sur la page d’accueil")

    def render(titre, items):
        if not items:
            return f"{titre} : aucun 🎉"
        return titre + " :\n" + "\n".join(f"• {x}" for x in items[:15])

    msg = [
        f"🛠️ <b>Audit Discount Live</b> — {now.strftime('%d/%m/%Y')}",
        f"🌐 Site : {'OK' if status == 200 else status}",
        "",
        render("🔴 À corriger aujourd'hui", rouges),
        "",
        render("🟡 À améliorer cette semaine", jaunes),
        "",
        render("🟢 Idées à tester", idees),
    ]
    send_tg("\n".join(msg))

    backup = {
        "date": now.isoformat(),
        "produits": prods,
        "commandes": commandes,
        "codes_live": codes,
        "avis_clients": avis,
    }
    os.makedirs("backup", exist_ok=True)
    with open(f"backup/sauvegarde-{now.strftime('%Y-%m-%d')}.json", "w", encoding="utf-8") as f:
        json.dump(backup, f, ensure_ascii=False, indent=2)
    print("Sauvegarde écrite.")

if __name__ == "__main__":
    main()

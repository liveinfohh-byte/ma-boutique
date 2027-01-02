import os, json, urllib.request, urllib.parse
from datetime import datetime, timezone
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

def sb_get(table, params=""):
    url = f"{SUPABASE_URL}/rest/v1/{table}?{params}"
    req = urllib.request.Request(url, headers={
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json"
    })
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read().decode())

def send_tg(text):
    url = f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage"
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text[:4000],
        "parse_mode": "HTML",
        "disable_web_page_preview": "true"
    }).encode()
    req = urllib.request.Request(url, data=data)
    with urllib.request.urlopen(req) as r:
        return r.read()

def main():
    commandes = sb_get("commandes", "select=*&order=created_at.desc&limit=100")
    produits = sb_get("produits", "select=*&order=stock.asc")
    avis = sb_get("avis_clients", "select=*&order=created_at.desc&limit=20")
    codes = sb_get("codes_live", "select=*&utilise=eq.false&limit=50")
    try:
        retours = sb_get("retours", "select=statut&statut=in.(%22Demand%C3%A9%22,%22Re%C3%A7u%22)")
        inscrites = sb_get("newsletter", "select=id&desinscrit=eq.false")
    except Exception:
        retours, inscrites = [], []

    aujourd_hui = datetime.now(timezone.utc).date()
    cmd_jour = [c for c in commandes if (c.get("created_at") or "")[:10] == str(aujourd_hui)]
    payees = [c for c in commandes if str(c.get("statut", "")).lower().startswith(("pay", "en pr", "exp", "livr"))]  # payée, colis prêt, expédiée
    non_payees = [c for c in commandes if str(c.get("statut", "")).lower().startswith("en attente")]

    ca = 0
    for c in payees:
        try:
            ca += float(str(c.get("total", 0)).replace("€", "").replace(",", ".").strip())
        except:
            pass

    stock_faible = []
    for p in produits:
        try:
            s = float(p.get("stock") or 0)
            if s <= 3:
                stock_faible.append(f"• {p.get('nom')} : reste {int(s)}")
        except:
            pass

    avis_a_valider = [a for a in avis if not a.get("approuve")]

    msg = [
        "📊 <b>Résumé Discount Live</b>",
        f"Date : {aujourd_hui}",
        "",
        f"🛒 Commandes aujourd’hui : <b>{len(cmd_jour)}</b>",
        f"💰 Total encaissé (toutes commandes payées) : <b>{ca:.2f} €</b>",
        f"✅ Payées : {len(payees)} | ⏳ En attente : {len(non_payees)}",
        "",
        "🧾 <b>Dernières commandes :</b>"
    ]

    for c in commandes[:8]:
        msg.append(
            f"• {c.get('numero_commande')} — @{c.get('pseudo_tiktok')} — "
            f"{c.get('total')} € — statut : {c.get('statut')}"
        )

    if stock_faible:
        msg.append("\n⚠️ <b>Stock faible :</b>")
        msg.extend(stock_faible[:10])

    if avis_a_valider:
        msg.append(f"\n💬 Avis à valider : <b>{len(avis_a_valider)}</b>")

    if codes:
        msg.append(f"🎟️ Pièces live pas encore récupérées : <b>{len(codes)}</b>")

    if retours:
        a_rembourser = sum(1 for r in retours if r.get("statut") == "Reçu")
        msg.append(f"↩️ Retours en cours : <b>{len(retours)}</b>" + (f" (dont {a_rembourser} à rembourser)" if a_rembourser else ""))

    msg.append(f"📩 Inscrites newsletter : <b>{len(inscrites)}</b>")

    send_tg("\n".join(msg))
    print("Résumé envoyé sur Telegram.")

if __name__ == "__main__":
    main()

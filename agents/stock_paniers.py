import os, json, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

STATUT_ATTENTE = "En attente de paiement"
STATUT_ANNULE = "Annulée"
DELAI_MINUTES = 120  # réservation : 2 h (CGV, e-mails, site)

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
        "text": text[:4000],
        "parse_mode": "HTML"
    }).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data)
    with urllib.request.urlopen(req) as r:
        return r.read()

def deja_signale(cle):
    """True si cette alerte a déjà été envoyée (mémorisée dans notifications_envoyees)."""
    try:
        if sb_request("GET", "notifications_envoyees?select=id&numero_commande=eq." + urllib.parse.quote(cle)):
            return True
        sb_request("POST", "notifications_envoyees", {"numero_commande": cle})
    except Exception as e:
        print("Mémo alerte :", e)
    return False

def parse_date(s):
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None

def main():
    # L'annulation après 2 h (commandes et codes live) est faite chaque minute par la base
    # (fonction liberer_reservations). Ne pas la refaire ici : le stock serait rendu deux fois.

    # Alerte stock faible
    prods_all = sb_request("GET", "produits?select=id,nom,stock") or []
    faibles = [p for p in prods_all if int(p.get("stock") or 0) <= 2
               and not deja_signale(f"ALERTE-STOCK-{p['id']}-{int(p.get('stock') or 0)}")]
    if faibles:
        send_tg("⚠️ <b>Stock faible</b>\n" + "\n".join(
            f"• {p['nom']} : reste {p['stock']}" for p in faibles
        ))

    print(f"{len(faibles)} alerte(s) de stock faible.")

if __name__ == "__main__":
    main()

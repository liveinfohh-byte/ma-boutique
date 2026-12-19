import os, json, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

STATUT_ATTENTE = "En attente de paiement"
STATUT_ANNULE = "Annulée"
DELAI_MINUTES = 60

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
    with urllib.request.urlopen(req) as r:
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

def parse_date(s):
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None

def main():
    commandes = sb_request(
        "GET",
        "commandes?select=*&statut=eq." + urllib.parse.quote(STATUT_ATTENTE)
    ) or []

    maintenant = datetime.now(timezone.utc)
    annulees = []

    for c in commandes:
        cree = parse_date(c.get("created_at") or "")
        if not cree:
            continue
        if maintenant - cree < timedelta(minutes=DELAI_MINUTES):
            continue

        articles = c.get("articles") or []
        if isinstance(articles, str):
            try:
                articles = json.loads(articles)
            except Exception:
                articles = []

        # Remise en stock des produits catalogue
        for it in articles:
            ref = it.get("id") or it.get("ref")
            if not ref:
                continue
            qty = int(it.get("qty") or it.get("quantite") or 1)

            # Recherche par ref_code (sans filtre or complexe)
            prods = sb_request(
                "GET",
                "produits?select=id,stock&ref_code=eq." + urllib.parse.quote(str(ref))
            ) or []

            # Si rien trouvé par ref_code, on essaie par id
            if not prods:
                id_clean = str(ref).replace("PRD-", "")
                if id_clean.isdigit():
                    prods = sb_request(
                        "GET",
                        "produits?select=id,stock&id=eq." + id_clean
                    ) or []

            for p in prods:
                new_stock = int(p.get("stock") or 0) + qty
                sb_request("PATCH", f"produits?id=eq.{p['id']}", {"stock": new_stock})

        # Remise en disponibilité des codes Live
        for it in articles:
            ref = it.get("id") or it.get("ref")
            if not ref:
                continue
            codes = sb_request(
                "GET",
                "codes_live?select=id&code=eq." + urllib.parse.quote(str(ref))
            ) or []
            for cc in codes:
                sb_request("PATCH", f"codes_live?id=eq.{cc['id']}", {"utilise": False})

        # Passage en Annulée
        sb_request("PATCH", f"commandes?id=eq.{c['id']}", {"statut": STATUT_ANNULE})
        annulees.append(c.get("numero_commande"))

    if annulees:
        txt = "🧺 <b>Paniers annulés automatiquement</b>\n" + "\n".join(f"• {n} (1h sans paiement, stock remis)" for n in annulees)
        send_tg(txt)

    # Alerte stock faible
    prods_all = sb_request("GET", "produits?select=nom,stock") or []
    faibles = [p for p in prods_all if int(p.get("stock") or 0) <= 2]
    if faibles:
        send_tg("⚠️ <b>Stock faible</b>\n" + "\n".join(f"• {p['nom']} : reste {p['stock']}" for p in faibles))

    print(f"{len(annulees)} panier(s) annulé(s).")

if __name__ == "__main__":
    main()

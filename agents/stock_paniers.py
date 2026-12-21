import os, json, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta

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
    maintenant = datetime.now(timezone.utc)
    annulees = []

    # 1. Annuler les commandes en attente > 2 h et remettre le stock
    commandes = sb_request(
        "GET",
        "commandes?select=*&statut=eq." + urllib.parse.quote(STATUT_ATTENTE)
    ) or []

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

            prods = sb_request(
                "GET",
                "produits?select=id,stock,couleurs&ref_code=eq." + urllib.parse.quote(str(ref))
            ) or []

            if not prods:
                id_clean = str(ref).replace("PRD-", "")
                if id_clean.isdigit():
                    prods = sb_request(
                        "GET",
                        "produits?select=id,stock,couleurs&id=eq." + id_clean
                    ) or []

            for p in prods:
                cols = []
                try:
                    cols = json.loads(p.get("couleurs") or "[]") or []
                except Exception:
                    cols = []
                if cols and it.get("color"):
                    for col in cols:
                        if col.get("nom") == it.get("color"):
                            col["stock"] = int(col.get("stock") or 0) + qty
                            t = col.get("tailles")
                            if isinstance(t, dict) and str(it.get("size")) in t:
                                t[str(it.get("size"))] = int(t.get(str(it.get("size"))) or 0) + qty
                    new_stock = sum(int(col.get("stock") or 0) for col in cols)
                    sb_request("PATCH", f"produits?id=eq.{p['id']}", {"stock": new_stock, "couleurs": json.dumps(cols, ensure_ascii=False)})
                else:
                    new_stock = int(p.get("stock") or 0) + qty
                    sb_request("PATCH", f"produits?id=eq.{p['id']}", {"stock": new_stock})

        # Remise en disponibilité des codes Live associés
        for it in articles:
            ref = it.get("id") or it.get("ref")
            if not ref:
                continue
            codes_lies = sb_request(
                "GET",
                "codes_live?select=id&code=eq." + urllib.parse.quote(str(ref))
            ) or []
            for cc in codes_lies:
                sb_request("PATCH", f"codes_live?id=eq.{cc['id']}", {"utilise": False})

        # Passage en Annulée
        sb_request("PATCH", f"commandes?id=eq.{c['id']}", {"statut": STATUT_ANNULE})
        annulees.append(c.get("numero_commande"))

    if annulees:
        txt = "🧺 <b>Paniers annulés automatiquement</b>\n" + "\n".join(
            f"• {n} (2 h sans paiement, stock remis)" for n in annulees
        )
        send_tg(txt)

    # 2. Suppression des codes Live non utilisés > 2 h
    codes = sb_request("GET", "codes_live?select=*&utilise=eq.false") or []
    supprimes = []
    for c in codes:
        cree = parse_date(c.get("created_at") or "")
        if not cree:
            continue
        if maintenant - cree > timedelta(minutes=DELAI_MINUTES):
            sb_request("DELETE", f"codes_live?id=eq.{c['id']}")
            supprimes.append(c.get("code"))

    if supprimes:
        txt = "🧹 <b>Code(s) Live supprimé(s)</b>\n" + "\n".join(
            f"• {code} (2 h sans utilisation)" for code in supprimes
        )
        send_tg(txt)

    # 3. Alerte stock faible
    prods_all = sb_request("GET", "produits?select=id,nom,stock") or []
    faibles = [p for p in prods_all if int(p.get("stock") or 0) <= 2
               and not deja_signale(f"ALERTE-STOCK-{p['id']}-{int(p.get('stock') or 0)}")]
    if faibles:
        send_tg("⚠️ <b>Stock faible</b>\n" + "\n".join(
            f"• {p['nom']} : reste {p['stock']}" for p in faibles
        ))

    print(f"{len(annulees)} panier(s) annulé(s), {len(supprimes)} code(s) supprimé(s).")

if __name__ == "__main__":
    main()

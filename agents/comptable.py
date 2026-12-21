import os, json, urllib.request, urllib.parse
from datetime import datetime, timezone

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]

NOTIF_TABLE = "notifications_envoyees"
JOURNAL_TABLE = "journal_comptable"
FACTURE_TABLE = "factures"
TVA_RATE = 0.20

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

def send_tg(text):
    url = f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage"
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT,
        "text": text[:4000],
        "parse_mode": "HTML"
    }).encode()
    req = urllib.request.Request(url, data=data)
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

def to_float(v):
    try:
        return float(str(v).replace("€", "").replace(",", ".").strip())
    except Exception:
        return 0.0

def facture_num_for(numero_commande):
    return f"FAC-{numero_commande}"

def main():
    commandes = sb_request(
        "GET",
        "commandes?select=*&order=created_at.desc&limit=200"
    ) or []

    payees = [
        c for c in commandes
        if str(c.get("statut", "")).strip().lower().startswith("pay")
    ]

    deja = sb_request("GET", f"{NOTIF_TABLE}?select=numero_commande") or []
    deja_ids = {row["numero_commande"] for row in deja if row.get("numero_commande")}

    nouvelles = [c for c in payees if c.get("numero_commande") not in deja_ids]

    for c in nouvelles:
        total_ttc = to_float(c.get("total"))
        montant_ht = round(total_ttc / (1 + TVA_RATE), 2)
        tva = round(total_ttc - montant_ht, 2)
        num = c.get("numero_commande")
        facture_num = c.get("facture_num") or ""
        if not facture_num.startswith("FAC-20"):
            try:
                facture_num = sb_request("POST", "rpc/attribuer_facture", {"p_numero_commande": num})
            except Exception:
                facture_num = facture_num or facture_num_for(num)

        sb_request(
            "PATCH",
            f"commandes?numero_commande=eq.{urllib.parse.quote(str(num))}",
            {"paye_le": datetime.now(timezone.utc).isoformat(), "facture_num": facture_num}
        )

        deja_j = sb_request(
            "GET",
            f"{JOURNAL_TABLE}?numero_commande=eq.{urllib.parse.quote(str(num))}&select=id"
        ) or []
        if not deja_j:
            sb_request("POST", JOURNAL_TABLE, {
                "type": "encaissement",
                "numero_commande": num,
                "montant": total_ttc,
                "tva": tva,
                "note": f"Paiement {c.get('statut')}"
            })

        deja_f = sb_request(
            "GET",
            f"{FACTURE_TABLE}?numero_commande=eq.{urllib.parse.quote(str(num))}&select=id"
        ) or []
        if not deja_f:
            sb_request("POST", FACTURE_TABLE, {
                "facture_num": facture_num,
                "numero_commande": num,
                "client_nom": c.get("client_nom"),
                "email": c.get("email"),
                "montant_ht": montant_ht,
                "tva": tva,
                "montant_ttc": total_ttc
            })

        msg = (
            "💰 <b>Nouveau paiement reçu !</b>\n\n"
            f"🧾 Commande : <b>{num}</b>\n"
            f"🧾 Facture : <b>{facture_num}</b>\n"
            f"👤 Client : {c.get('client_nom') or '—'}\n"
            f"🎵 Pseudo TikTok : @{c.get('pseudo_tiktok') or '—'}\n"
            f"💶 TTC : <b>{total_ttc:.2f} €</b>\n"
            f"🧮 HT : {montant_ht:.2f} € | TVA : {tva:.2f} €\n"
            f"📦 Livraison : {c.get('livraison_mode') or '—'}\n"
            f"📅 Date : {c.get('created_at', '')[:16].replace('T', ' ')}\n"
            f"📧 Email : {c.get('email') or '—'}\n"
            f"📞 Téléphone : {c.get('telephone') or '—'}"
        )
        # Notification instantanée faite par la fonction Supabase « notify-payment » : pas de doublon ici.
        print(msg.replace("<b>", "").replace("</b>", ""))

        sb_request("POST", NOTIF_TABLE, {"numero_commande": num})

    anomalies = []
    vus = set()
    for c in commandes:
        num = c.get("numero_commande")
        if num in vus and not deja_signale(f"ANOMALIE-DOUBLON-{num}"):
            anomalies.append(f"Doublon : {num}")
        vus.add(num)
        if to_float(c.get("total")) <= 0 and not deja_signale(f"ANOMALIE-MONTANT-{num}"):
            anomalies.append(f"Montant ≤ 0 : {num}")

    if anomalies:
        send_tg("⚠️ <b>Anomalies comptables</b>\n" + "\n".join(f"• {a}" for a in anomalies[:20]))

    print(f"{len(nouvelles)} nouvelle(s) commande(s) payée(s) notifiée(s).")

if __name__ == "__main__":
    main()

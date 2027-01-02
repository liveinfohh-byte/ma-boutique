"""Agent tâches admin : t'envoie sur Telegram ce qui demandait d'ouvrir le back-office.
- nouvelle demande de retour  -> boutons « Colis reçu », « Remboursé », « Refuser »
- nouvel avis cliente         -> boutons « Publier », « Supprimer »
- nouvelle inscrite newsletter -> simple information
Chaque élément n'est envoyé qu'une fois (mémorisé dans notifications_envoyees).
Les boutons sont traités par l'agent sav_boutons.
Tourne toutes les 10 minutes (GitHub Actions).
"""
import os, json, html, urllib.request, urllib.parse
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]


def sb(method, path, data=None):
    req = urllib.request.Request(
        f"{SUPABASE_URL}/rest/v1/{path}",
        data=json.dumps(data).encode() if data is not None else None, method=method,
        headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}",
                 "Accept": "application/json", "Content-Type": "application/json",
                 "Prefer": "return=representation"})
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read().decode()
        return json.loads(raw) if raw else None


def tg(text, boutons=None):
    payload = {"chat_id": TG_CHAT, "text": text[:4000], "parse_mode": "HTML", "disable_web_page_preview": "true"}
    if boutons:
        payload["reply_markup"] = json.dumps({"inline_keyboard": boutons})
    data = urllib.parse.urlencode(payload).encode()
    urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data), timeout=20)


def nouveau(cle):
    """True la première fois qu'on voit cette clé, False ensuite."""
    if sb("GET", "notifications_envoyees?select=id&numero_commande=eq." + urllib.parse.quote(cle)):
        return False
    sb("POST", "notifications_envoyees", {"numero_commande": cle})
    return True


e = lambda s: html.escape(str(s if s not in (None, "") else "—"))



def bilan_live():
    """Envoie un bilan 1 h après le dernier code live créé (un seul bilan par live)."""
    from datetime import datetime, timezone, timedelta
    maint = datetime.now(timezone.utc)
    codes = sb("GET", "codes_live?select=code,description,montant,utilise,created_at,stock_reserve&created_at=gte."
               + urllib.parse.quote((maint - timedelta(hours=8)).isoformat()) + "&order=created_at.asc") or []
    if not codes:
        return False
    dernier = datetime.fromisoformat(codes[-1]["created_at"].replace("Z", "+00:00"))
    if maint - dernier < timedelta(minutes=60):
        return False  # le live continue
    if not nouveau("BILAN-" + codes[0]["created_at"][:16]):
        return False
    codes_txt = {c["code"] for c in codes}
    cmds = sb("GET", "commandes?select=numero_commande,total,statut,articles&created_at=gte."
              + urllib.parse.quote(codes[0]["created_at"])) or []
    ca, payees, ventes = 0.0, 0, {}
    for c in cmds:
        arts = c.get("articles") or []
        if isinstance(arts, str):
            try: arts = json.loads(arts)
            except Exception: arts = []
        if not any(str(a.get("id")) in codes_txt for a in arts):
            continue
        if str(c.get("statut", "")).lower().startswith(("pay", "en pr", "exp", "livr")):
            payees += 1; ca += float(c.get("total") or 0)
    for c in codes:
        ventes[c["description"]] = ventes.get(c["description"], 0) + 1
    top = sorted(ventes.items(), key=lambda x: -x[1])[:3]
    utilises = sum(1 for c in codes if c.get("utilise"))
    tg("🎬 <b>Bilan du live</b>\n\n"
       f"🎟️ Pièces réservées : <b>{len(codes)}</b> (<b>{len(codes_txt)}</b> codes) • récupérées : <b>{utilises}</b> ({round(100 * utilises / len(codes))} %)\n"
       f"💶 Commandes payées : <b>{payees}</b> • <b>{ca:.2f} €</b>\n\n"
       "🔥 Pièces les plus demandées :\n" + "\n".join(f"• {e(n)} ({q})" for n, q in top) +
       "\n\n⏳ Les pièces non récupérées seront libérées 2 h après la dernière ajoutée au code et remises en stock.")
    return True

def surveillance_robots():
    """Alerte si des commandes non payées s'accumulent (robot qui bloque le stock)."""
    from datetime import datetime, timezone, timedelta
    maintenant = datetime.now(timezone.utc)
    depuis = (maintenant - timedelta(minutes=20)).strftime("%Y-%m-%dT%H:%M:%SZ")
    cmds = sb("GET", "commandes?select=numero_commande,statut,ip_empreinte,pseudo_tiktok,total,articles&created_at=gte." + depuis) or []
    attente = [c for c in cmds if c.get("statut") == "En attente de paiement"]
    envoyes = 0
    tranche = maintenant.strftime("%Y%m%d%H")
    par_connexion = {}
    for c in attente:
        if c.get("ip_empreinte"):
            par_connexion.setdefault(c["ip_empreinte"][:16], []).append(c)
    for emp, liste in par_connexion.items():
        if len(liste) >= 6 and nouveau(f"ROBOT-{emp}-{tranche}"):
            pieces = sum(int(it.get("qty") or 1) for c in liste for it in (c.get("articles") or []) if isinstance(it, dict))
            tg("🚨 <b>Comportement suspect : possible robot</b>\n\n"
               f"{len(liste)} commandes non payées en 20 min depuis <b>la même connexion</b>, "
               f"{pieces} pièce(s) bloquée(s).\n"
               "Pseudos : " + ", ".join(e(c.get("pseudo_tiktok")) for c in liste[:10]) + "\n\n"
               "Si ce ne sont pas de vraies clientes, libère le stock tout de suite :",
               [[{"text": "🧹 Annuler ces commandes et remettre le stock", "callback_data": f"robot_stop:{emp}"}]])
            envoyes += 1
    if len(attente) >= 25 and len(attente) >= 0.8 * max(len(cmds), 1) and nouveau(f"ROBOT-GLOBAL-{tranche}"):
        tg("⚠️ <b>Beaucoup de commandes non payées</b>\n\n"
           f"{len(attente)} paniers en attente sur {len(cmds)} commandes ces 20 dernières minutes.\n"
           "Si tu n'es pas en live, ça peut être une attaque : regarde l'onglet Commandes de l'admin.")
        envoyes += 1
    # Vie privée : l'empreinte de connexion est effacée après 30 jours
    vieux = (maintenant - timedelta(days=30)).strftime("%Y-%m-%dT%H:%M:%SZ")
    try:
        sb("PATCH", "commandes?ip_empreinte=not.is.null&created_at=lt." + vieux, {"ip_empreinte": None})
    except Exception as ex:
        print("Purge empreintes :", ex)
    return envoyes


def main():
    envoyes = 0

    # 1. Retours
    for r in sb("GET", "retours?select=*&statut=eq." + urllib.parse.quote("Demandé") + "&order=created_at.asc&limit=30") or []:
        if not nouveau(f"RETOUR-{r['id']}"):
            continue
        tg("↩️ <b>Nouvelle demande de retour</b>\n\n"
           f"🧾 {e(r.get('numero_retour'))} — commande <b>{e(r.get('numero_commande'))}</b>\n"
           f"👤 {e(r.get('client_nom'))} • {e(r.get('email'))} • {e(r.get('telephone'))}\n"
           f"👗 {e(r.get('articles'))}\n💬 Motif : {e(r.get('motif'))}\n\n"
           "Remboursement à faire au plus tard 14 jours après cette demande (vous pouvez attendre le colis ou la preuve d'envoi).",
           [[{"text": "📦 Colis reçu", "callback_data": f"ret_recu:{r['id']}"},
             {"text": "💶 Remboursé", "callback_data": f"ret_rembourse:{r['id']}"}],
            [{"text": "❌ Refuser", "callback_data": f"ret_refus:{r['id']}"}]])
        envoyes += 1

    # 2. Avis à modérer
    for a in sb("GET", "avis_clients?select=*&approuve=eq.false&order=created_at.asc&limit=30") or []:
        if not nouveau(f"AVIS-{a['id']}"):
            continue
        etoiles = "★" * int(a.get("note") or 0) + "☆" * (5 - int(a.get("note") or 0))
        tg(f"💬 <b>Nouvel avis à valider</b>\n\n{etoiles}\n« {e(a.get('commentaire'))} »\n— @{e(a.get('pseudo'))}",
           [[{"text": "✅ Publier", "callback_data": f"avis_ok:{a['id']}"},
             {"text": "🗑️ Supprimer", "callback_data": f"avis_del:{a['id']}"}]])
        envoyes += 1

    # 3. Newsletter
    nouvelles = []
    for n in sb("GET", "newsletter?select=id,email&desinscrit=eq.false&order=created_at.desc&limit=100") or []:
        if nouveau(f"NEWS-{n['id']}"):
            nouvelles.append(n["email"])
    if nouvelles:
        tg(f"📩 <b>{len(nouvelles)} nouvelle(s) inscrite(s) à la newsletter</b>\n" + "\n".join(f"• {e(m)}" for m in nouvelles[:20]))
        envoyes += 1

    if bilan_live():
        envoyes += 1
    envoyes += surveillance_robots()
    print(f"{envoyes} notification(s) envoyée(s).")


if __name__ == "__main__":
    main()

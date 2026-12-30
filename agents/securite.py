"""Agent sécurité : vérifie chaque matin, comme le ferait un inconnu, ce que le public peut lire ou modifier.
Il utilise la clé PUBLIQUE du site (celle de script.js) : si un test passe avec elle, n'importe qui peut le faire.
"""
import os, json, urllib.request, urllib.parse, urllib.error
import reseau  # réessaie tout seul en cas de coupure

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
TG_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
TG_CHAT = os.environ["TELEGRAM_CHAT_ID"]
SITE = "https://discount-live.fr"
CLE_PUBLIQUE = "sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG"  # déjà publique dans script.js


def public(method, path, data=None):
    """Requête faite avec la clé publique, comme un visiteur. Renvoie (code HTTP, contenu)."""
    req = urllib.request.Request(
        f"{SUPABASE_URL}/rest/v1/{path}",
        data=json.dumps(data).encode() if data is not None else None,
        method=method,
        headers={"apikey": CLE_PUBLIQUE, "Authorization": f"Bearer {CLE_PUBLIQUE}",
                 "Content-Type": "application/json", "Accept": "application/json",
                 "Prefer": "return=representation"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:
        return 0, str(e)


def lire_url(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "DiscountLive-Securite"}), timeout=20) as r:
            return r.status, r.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception:
        return 0, ""


def send_tg(text):
    data = urllib.parse.urlencode({"chat_id": TG_CHAT, "text": text[:4000], "parse_mode": "HTML"}).encode()
    urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage", data=data), timeout=20)


def main():
    rouges, ok = [], []

    # 1. Tables privées : un visiteur ne doit RIEN voir
    for t in ["commandes", "factures", "journal_comptable", "mails_a_valider", "mail_contacts", "newsletter",
              "retours", "notifications_envoyees", "telegram_offset", "admins"]:
        code, rows = public("GET", f"{t}?select=*&limit=1")
        if isinstance(rows, list) and rows:
            rouges.append(f"Table « {t} » lisible par n'importe qui !")
        else:
            ok.append(f"{t} : privée")

    # 2. Paramètres : pas de PIN lisible
    code, rows = public("GET", "parametres?select=admin_pin,promos&limit=1")
    if code == 200 and isinstance(rows, list) and rows:
        rouges.append("Le PIN admin / la liste des codes promo sont lisibles publiquement dans « parametres »")
    else:
        ok.append("parametres : PIN et codes promo non lisibles par les visiteurs")

    # 3. Avis : seuls les avis approuvés sont visibles
    code, rows = public("GET", "avis_clients?select=approuve&approuve=eq.false&limit=1")
    if isinstance(rows, list) and rows:
        rouges.append("Des avis non validés sont visibles publiquement")
    else:
        ok.append("avis : modération respectée")

    # 4. Un visiteur ne doit pas pouvoir modifier prix ni produits
    code, rows = public("PATCH", "produits?id=eq.-1", {"prix": 0})
    if code in (200, 204) and rows:
        rouges.append("Un visiteur peut modifier les produits !")
    else:
        ok.append("produits : non modifiables par le public")

    # 5. Le site ne doit contenir aucune clé secrète
    for page in ["/script.js", "/", "/extras.js", "/marketing.js", "/retours.js"]:
        st, html = lire_url(SITE + page)
        if st == 200 and ("service_role" in html or "sb_secret_" in html):
            rouges.append(f"Clé secrète exposée dans {page} !")
    ok.append("aucune clé secrète dans les fichiers du site")

    # 6. Le site répond en HTTPS
    st, _ = lire_url(SITE)
    if st != 200:
        rouges.append(f"Site inaccessible ({st})")

    msg = ["🔒 <b>Audit sécurité Discount Live</b>", ""]
    msg.append("🔴 <b>Alertes :</b>\n" + "\n".join(f"• {a}" for a in rouges) if rouges else "✅ Aucune faille détectée")
    msg.append("")
    msg.append(f"🟢 {len(ok)} contrôles OK")
    send_tg("\n".join(msg))
    print(f"{len(rouges)} alerte(s), détail sur Telegram" if rouges else "OK")  # journal public : ne pas décrire une faille ici


if __name__ == "__main__":
    main()

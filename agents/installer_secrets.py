"""Copie (une fois) les identifiants e-mail OVH des secrets GitHub vers le coffre chiffré Supabase (Vault),
pour que la fonction Supabase puisse envoyer factures et confirmations en quelques secondes.
À relancer seulement si le mot de passe de la boîte mail change."""
import os, json, urllib.request
import reseau  # réessaie tout seul en cas de coupure

URL = os.environ["SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]

def enregistrer(nom, valeur):
    if not valeur:
        print(f"{nom} : vide, ignoré"); return
    req = urllib.request.Request(f"{URL}/rest/v1/rpc/enregistrer_secret", method="POST",
        data=json.dumps({"p_nom": nom, "p_valeur": valeur}).encode(),
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    urllib.request.urlopen(req, timeout=20).read()
    print(f"{nom} : enregistré")

enregistrer("smtp_user", os.environ.get("OVH_SMTP_USER") or os.environ.get("OVH_IMAP_USER", ""))
enregistrer("smtp_pass", os.environ.get("OVH_SMTP_PASS") or os.environ.get("OVH_IMAP_PASS", ""))

"""Sauvegarde complète de la boutique : toutes les données et toute la structure de la base.

Le dépôt est PUBLIC : ce fichier n'est publié que chiffré (voir .github/workflows/sauvegarde.yml)
et rien de ce qu'il contient ne doit s'afficher dans les journaux : seulement des nombres.
"""
import json, os, sys, urllib.error, urllib.request

INDISPENSABLES = ["produits", "commandes", "factures", "journal_comptable", "compteur_factures", "newsletter",
                  "categories", "codes_promo", "codes_live", "produits_couts", "parametres", "retours"]


def main(sortie):
    base, cle = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    req = urllib.request.Request(base + "/rest/v1/rpc/sauvegarde_complete", data=b"{}", method="POST", headers={
        "apikey": cle, "Authorization": "Bearer " + cle, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            s = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        sys.exit(f"Sauvegarde impossible : réponse {e.code}")
    manque = [t for t in INDISPENSABLES if "public." + t not in s["donnees"]]
    if manque:
        sys.exit("Sauvegarde incomplète, il manque : " + ", ".join(manque))
    if not s["donnees"]["public.produits"] or not s["structure"]["fonctions"]:
        sys.exit("Sauvegarde vide : elle n'est pas gardée")
    with open(sortie, "w", encoding="utf-8") as f:
        json.dump(s, f, ensure_ascii=False)
    print(f"Sauvegarde lue : {len(s['donnees'])} tableaux, {sum(len(v) for v in s['donnees'].values())} lignes, "
          f"{len(s['structure']['fonctions'])} fonctions")


if __name__ == "__main__":
    main(sys.argv[1])

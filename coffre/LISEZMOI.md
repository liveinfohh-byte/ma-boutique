# Coffre

- `fonctions.cms` : code des fonctions Supabase (paiement, factures, mails, Telegram), **chiffré**.
- `certificat.pem` : sert à fermer le coffre (sans secret).
- `cle.enc` : sert à l'ouvrir, elle-même chiffrée avec la phrase secrète BACKUP_PASSPHRASE.
- `empreinte.txt` : contrôle que le contenu ouvert est intact.

Fermer (après chaque changement d'une fonction) :

    openssl cms -encrypt -binary -aes-256-cbc -outform DER -in fonctions.json -out coffre/fonctions.cms coffre/certificat.pem
    sha256sum fonctions.json | cut -d' ' -f1 > coffre/empreinte.txt

Ouvrir :

    openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in coffre/cle.enc -out cle.pem      (demande la phrase secrète)
    openssl cms -decrypt -binary -inform DER -in coffre/fonctions.cms -inkey cle.pem -recip coffre/certificat.pem -out fonctions.json

Le robot « Sauvegarde » vérifie à chaque passage que le coffre s'ouvre.

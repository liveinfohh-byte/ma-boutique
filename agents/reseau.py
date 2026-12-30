"""Rend tous les robots patients : une coupure réseau passagère (Telegram, base, site) ne fait plus tomber un robot.
Il suffit d'écrire « import reseau » en haut d'un robot : tous ses appels urlopen réessaient alors tout seuls.

Aucun risque de double envoi : on ne renvoie un message ou une écriture que si la demande n'est pas partie."""
import http.client
import time
import urllib.error
import urllib.request

_vrai = urllib.request.urlopen
ATTENTES = (3, 8, 15)  # secondes entre les essais


def urlopen(url, data=None, timeout=30, **k):
    lecture = data is None and (isinstance(url, str) or url.get_method() in ("GET", "HEAD"))
    for attente in ATTENTES + (None,):
        try:
            return _vrai(url, data, timeout, **k)
        except urllib.error.HTTPError as e:  # le serveur a répondu : on ne réessaie que s'il est débordé
            encore = e.code == 429 or (lecture and e.code in (502, 503, 504))
            erreur = e
        except urllib.error.URLError as e:  # connexion coupée avant l'envoi : rien n'est parti
            encore, erreur = True, e
        except (OSError, http.client.HTTPException) as e:  # coupé pendant la réponse : peut-être déjà fait, on ne relance que les lectures
            encore, erreur = lecture, e
        if attente is None or not encore:
            raise erreur
        print(f"Réseau : {type(erreur).__name__}, nouvel essai dans {attente} s")
        time.sleep(attente)


urllib.request.urlopen = urlopen

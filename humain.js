/* DISCOUNT LIVE — anti-robot Cloudflare Turnstile (commande et connexion au back-office).
   Presque toujours invisible ; au pire, une case à cocher s'affiche au-dessus du bouton.
   C'est le serveur qui décide : si la vérification échoue ici, on continue et il accepte ou refuse. */
(function () {
  var CLE_SITE = '0x4AAAAAAHNwYlWBFX3TADfA'; // clé publique du widget Turnstile « Discount Live » ; vide = anti-robot éteint
  var script = null;
  function charger() {
    if (!script) script = new Promise(function (ok, non) {
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = function () { window.turnstile ? ok(window.turnstile) : non(); };
      s.onerror = function () { script = null; s.remove(); non(); }; // nouvel essai au prochain appui
      document.head.appendChild(s);
    });
    return script;
  }
  // Donne un jeton à usage unique, ou '' si la vérification n'a pas abouti
  window.dlHumain = function (action, bouton) {
    if (!CLE_SITE || !bouton) return Promise.resolve('');
    return new Promise(function (fini) {
      var zone = document.createElement('div'), id = null, t;
      zone.className = 'dl-humain'; zone.style.cssText = 'display:flex;justify-content:center;margin-top:12px';
      bouton.parentNode.insertBefore(zone, bouton);
      function fin(jeton) {
        if (!fini) return;
        clearTimeout(t); var f = fini; fini = null;
        try { if (id !== null) window.turnstile.remove(id); } catch (e) {}
        zone.remove(); f(jeton || '');
      }
      function delai(ms) { clearTimeout(t); t = setTimeout(fin, ms, ''); }
      delai(15000);
      charger().then(function (ts) {
        if (!fini) return;
        id = ts.render(zone, {
          sitekey: CLE_SITE, action: action, language: 'fr', appearance: 'interaction-only', retry: 'never',
          callback: fin,
          'error-callback': function () { fin(''); return true; },
          'timeout-callback': function () { fin(''); },
          'unsupported-callback': function () { fin(''); },
          'before-interactive-callback': function () { // la personne doit cocher la case : on lui laisse le temps
            delai(120000); if (typeof toast === 'function') toast('Cochez la case pour continuer');
            zone.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
      }).catch(function () { fin(''); });
    });
  };
  // Commande : Cloudflare vérifie, puis la base attend ce numéro de commande pendant 10 minutes
  async function demanderPasse(numero) {
    var jeton = await window.dlHumain('commande', document.querySelector('#p-cart button[onclick="checkout()"]'));
    if (!jeton) return false;
    try { var r = await sb.functions.invoke('humain', { body: { token: jeton, numero: numero } }); return !r.error && !!(r.data && r.data.ok); } catch (e) { return false; }
  }
  // Préparé dès que les CGV sont cochées : au moment de commander, il n'y a plus rien à attendre
  var pret = null; // { numero, le, passe }
  function valable() { return pret && Date.now() - pret.le < 8 * 60e3; }
  window.dlNumeroPret = function () { return valable() ? pret.numero : ''; };
  window.dlPasseUtilise = function () { pret = null; };
  window.dlPasseCommande = async function (numero) {
    if (valable() && pret.numero === numero) { if (await pret.passe) return; pret = null; }
    await demanderPasse(numero);
  };
  document.addEventListener('change', function (ev) {
    if (!CLE_SITE || ev.target.id !== 'o-cgv' || !ev.target.checked || valable() || typeof cart === 'undefined' || !cart.length) return;
    var numero = 'TIK-' + Math.floor(100000 + Math.random() * 900000);
    pret = { numero: numero, le: Date.now(), passe: demanderPasse(numero) };
  });
  // Chargé d'avance dès que l'on remplit le panier ou la connexion, pour ne pas faire attendre
  document.addEventListener('focusin', function (ev) {
    if (CLE_SITE && ev.target.closest && ev.target.closest('#p-cart, #a-login')) charger().catch(function () {});
  });
})();

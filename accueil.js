/* =====================================================================
   DISCOUNT LIVE — accueil : titre, tailles sur les cartes, présentation
   de la boutique, carte « Avis » cachée tant qu'il n'y a pas d'avis.
   ===================================================================== */
(function () {
  var accueil = document.getElementById('p-live'), pageLives = document.getElementById('live-list'); // la page Lives n'utilise que les tailles sur les cartes
  if (!(accueil || pageLives) || window.dlAccueil) return; window.dlAccueil = true;

  var st = document.createElement('style');
  st.textContent =
    '#hero-title-display{text-wrap:balance}' + (accueil ? '' : '#live-list .badge-live{display:none}') +
    '.dl-tailles{display:flex;flex-wrap:wrap;gap:4px;margin:7px 0 0;padding:0;list-style:none}' +
    '.dl-tailles li{min-width:24px;padding:2px 6px;border:1px solid var(--border,#dec8c1);border-radius:6px;background:var(--bg,#f3e7e3);font-size:12px;line-height:1.4;font-weight:700;text-align:center;color:var(--text,#161616)}' +
    '.dl-tailles .plus,.dl-tailles .fini{border-color:transparent;background:none;padding-left:0;font-weight:400;color:#6b5a55}' +
    '#dl-qui{margin:34px 0 8px;padding:26px 18px;background:var(--card,#faf2ef);border:1px solid var(--border,#dec8c1);border-radius:14px;text-align:center}' +
    '#dl-qui h2{font-size:24px;margin:0 0 10px;text-wrap:balance}#dl-qui p{max-width:520px;margin:0 auto 20px;font-size:15px;line-height:1.6;color:#3d322f;text-wrap:pretty}' +
    '#dl-qui p a{color:var(--rose,#9e4758);font-weight:700}' +
    '#dl-qui ul{display:grid;gap:14px;max-width:640px;margin:0 auto;padding:18px 0 0;border-top:1px solid var(--border,#dec8c1);list-style:none;text-align:left}' +
    '#dl-qui li{display:flex;gap:12px;align-items:flex-start;font-size:14px;line-height:1.45;color:#5b4a46}#dl-qui li b{display:block;font-size:15px;color:var(--text,#161616)}' +
    '#dl-qui svg{flex:none;width:24px;height:24px;margin-top:2px;color:var(--rose,#9e4758);fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}' +
    '@media(min-width:700px){#dl-qui ul{grid-template-columns:repeat(3,1fr)}#dl-qui li{flex-direction:column;align-items:center;text-align:center}}' +
    '#dl-confiance-avis:not(.dl-a-des-avis){display:none!important}';
  document.head.appendChild(st);

  /* 1. Titre : « à petits prix » et « en direct » ne sont jamais coupés en deux */
  function titre() { var h = document.getElementById('hero-title-display'); if (h) h.textContent = h.textContent.replace(/(à) (petits?) (prix)/gi, '$1\u00a0$2\u00a0$3').replace(/(en) (direct)/gi, '$1\u00a0$2'); }

  /* 2. Tailles qui restent, sur chaque carte (jamais la quantité) */
  function taillesRestantes(p) {
    var liste = trierTailles(String(p.tailles || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean)), cols = p.couleurs || [];
    if (!cols.length) return Number(p.stock) > 0 ? liste : [];
    return liste.filter(function (t) { return cols.some(function (c) { return stockTaille(c, t) > 0; }); });
  }
  var carteAvant = window.cardHTML;
  window.cardHTML = function (p) {
    var t = document.createElement('template'); t.innerHTML = carteAvant.apply(this, arguments);
    var prix = t.content.querySelector('h3 + p'); if (!prix) return t.innerHTML;
    var l = taillesRestantes(p), h;
    if (!l.length) h = '<li class="fini">Épuisé pour le moment</li>';
    else if (l.length === 1 && /^unique$/i.test(l[0])) h = '<li>Taille unique</li>';
    else h = l.slice(0, 5).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + (l.length > 5 ? '<li class="plus">+ ' + (l.length - 5) + '</li>' : '');
    prix.insertAdjacentHTML('afterend', '<ul class="dl-tailles" aria-label="Tailles disponibles">' + h + '</ul>');
    return t.innerHTML;
  };
  var renduAvant = window.renderAll;
  window.renderAll = function () { var r = renduAvant.apply(this, arguments); titre(); return r; };

  /* 3. Qui est derrière la boutique (sans nom, ni photo, ni ville) */
  var qui = document.getElementById('dl-qui'); if (qui && accueil) accueil.appendChild(qui); // après « Vu récemment » (le texte est dans index.html)

  /* 4. Carte « Avis clientes » : seulement avec de vrais avis */
  function avis() { var a = document.getElementById('dl-confiance-avis'), r = window.dlAvisResume; if (a) a.classList.toggle('dl-a-des-avis', !!(r && r.nombre)); window.dispatchEvent(new Event('resize')); }
  document.addEventListener('dl-avis-charges', avis); avis();

  /* 5. Le bandeau noir reste en haut avec la barre : sa hauteur exacte, même si le texte passe sur deux lignes */
  var bandeau = document.querySelector('body>.banner');
  function hauteur() { if (bandeau && bandeau.offsetHeight) document.documentElement.style.setProperty('--dl-bandeau', bandeau.offsetHeight + 'px'); }
  if (bandeau) { hauteur(); if (window.ResizeObserver) new ResizeObserver(hauteur).observe(bandeau); }
  try { renderAll(); } catch (e) {}
})();

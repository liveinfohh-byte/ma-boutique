/* =====================================================================
   DISCOUNT LIVE — accueil : titre, tailles sur les cartes, présentation
   de la boutique, carte « Avis » cachée tant qu'il n'y a pas d'avis.
   APERÇU : visible seulement avec le lien /?apercu=1
   POUR METTRE EN LIGNE POUR TOUTES : remplacer « false » par « true ».
   ===================================================================== */
(function () {
  var EN_LIGNE = false;
  if (!EN_LIGNE) {
    try { if (/[?&]apercu=1/.test(location.search)) sessionStorage.setItem('dl_apercu', '1'); if (sessionStorage.getItem('dl_apercu') !== '1') return; } catch (e) { return; }
  }
  var accueil = document.getElementById('p-live'); if (!accueil || window.dlAccueil) return; window.dlAccueil = true;

  var st = document.createElement('style');
  st.textContent =
    '#hero-title-display{text-wrap:balance}' +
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
    '#dl-confiance-avis:not(.dl-a-des-avis),.seo-about{display:none!important}';
  document.head.appendChild(st);

  /* 1. Titre */
  function titre() { var h = document.getElementById('hero-title-display'); if (h && !EN_LIGNE) h.textContent = 'L\'élégance à\u00a0petits\u00a0prix, en\u00a0direct'; }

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
  var s = document.createElement('section'); s.id = 'dl-qui';
  s.innerHTML = '<h2>Qui est derrière Discount Live ?</h2>' +
    '<p>Une petite équipe qui aime la mode, et qui vous parle vraiment. Nous choisissons les pièces, nous vous les montrons en direct sur TikTok, puis nous préparons vos colis nous-mêmes. Robes, tops, pantalons, vestes : retrouvez tout dans <a href="/collection.html" onclick="showPage(\'p-shop\');return false;">notre collection</a>.</p>' +
    '<ul><li><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10.500l6-3v9l-6-3"/></svg><span><b>Vous voyez avant d\'acheter</b>Chaque pièce est montrée et portée en direct.</span></li>' +
    '<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.500V4h7.500L21 14.500 13.500 22z"/><circle cx="7.500" cy="8.500" r="1.300"/></svg><span><b>Des petits prix</b>De petites quantités, sans loyer de boutique.</span></li>' +
    '<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 0 1-11.700 7.100L4 20l1-4.100A8 8 0 1 1 20 12z"/></svg><span><b>Quelqu\'un vous répond</b>Une question ? Une vraie personne répond sous 24 h.</span></li></ul>';
  accueil.appendChild(s);

  /* 4. Carte « Avis clientes » : seulement avec de vrais avis */
  function avis() { var a = document.getElementById('dl-confiance-avis'), r = window.dlAvisResume; if (a) a.classList.toggle('dl-a-des-avis', !!(r && r.nombre)); window.dispatchEvent(new Event('resize')); }
  document.addEventListener('dl-avis-charges', avis); avis();

  if (!EN_LIGNE) {
    var b = document.createElement('p'); b.style.cssText = 'margin:0;padding:8px 12px;background:#9e4758;color:#fff;font:700 13px Lato,sans-serif;text-align:center'; b.textContent = 'Aperçu : vous seule voyez cette version';
    document.body.insertBefore(b, document.body.firstChild);
  }
  try { renderAll(); } catch (e) {}
})();

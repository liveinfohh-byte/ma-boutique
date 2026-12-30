/* =====================================================================
   DISCOUNT LIVE — aide à l'achat : bouton panier toujours visible,
   « Complétez le look » et coups de cœur. À charger après animations.js.
   Pour tout couper : supprimer la ligne « plus.js » dans index.html.
   ===================================================================== */
(function () {
  if (window.dlPlus || !document.getElementById('p-shop')) return;
  window.dlPlus = true;
  var calme = !Element.prototype.animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(id) { return document.getElementById(id); }
  function saut(el) { if (el && !calme) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)' }); }
  function trouver(id) { return prods.find(function (p) { return p.id === id; }); }
  function photo(p) { var c = p.couleurs || []; return validImg(p.image || (c[0] && c[0].image), PROD_DEF); }
  function ajoute(nom, suite) { // complète une fonction du site sans la remplacer
    var orig = window[nom]; if (typeof orig !== 'function') return;
    window[nom] = function () { var r = orig.apply(this, arguments); suite.apply(this, arguments); return r; };
  }
  var COEUR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.3A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2.3c0 3.7-2.5 7.2-9.5 12.2Z"/></svg>';

  var st = document.createElement('style');
  st.textContent =
    '.dl-coeur{position:absolute;top:4px;right:4px;z-index:2;width:44px;height:44px;padding:0;border:0;background:none;color:var(--dark);cursor:pointer;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent}' +
    '.dl-coeur span{width:36px;height:36px;border-radius:50%;background:rgba(250,242,239,.9);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(22,22,22,.14)}' +
    '.dl-coeur.on{color:var(--rose)}.dl-coeur.on svg{fill:currentColor}' +
    '.dl-coeur:focus-visible,#dl-favoris:focus-visible,.dl-look button:focus-visible{outline:2px solid var(--rose);outline-offset:2px}' +
    '#prod-detail-box .prod-detail{position:relative}body.dl-achat-vu #btn-add-cart{display:none}' + // la barre du bas le remplace ; sans barre, il reste visible
    '@media(min-width:768px){#prod-detail-box .dl-coeur{right:calc(50% + 15px)}}' +
    '#dl-favoris{position:fixed;right:14px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:98;width:52px;height:52px;border-radius:50%;border:1px solid var(--border);background:var(--card);color:var(--rose);display:none;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 6px 18px rgba(22,22,22,.18)}' +
    '#dl-favoris svg{fill:currentColor}#dl-favoris.vu{display:flex}' +
    '#dl-achat{position:fixed;left:0;right:0;bottom:0;z-index:99;background:var(--card);border-top:1px solid var(--border);box-shadow:0 -6px 18px rgba(22,22,22,.08);padding:10px 4% calc(10px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 12px;visibility:hidden;transform:translateY(105%)' + (calme ? '' : ';transition:transform .25s ease,visibility .25s') + '}' +
    'body.dl-achat-vu #dl-achat{visibility:visible;transform:none}' +
    '#dl-choix{flex:none;min-height:48px;display:flex;align-items:center;gap:9px;padding:0;border:0;border-radius:8px;background:none;font:inherit;line-height:1.25;color:var(--dark);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#dl-choix strong{display:block;font-size:16px;color:var(--rose);white-space:nowrap}#dl-choix small{font-size:12px;text-decoration:underline}' +
    '#dl-choix i{flex:none;width:34px;height:34px;border-radius:8px;border:2px solid #fff;box-shadow:0 0 0 1px #cfc6bf}' +
    '#dl-choix em{flex:none;min-width:40px;height:40px;padding:0 7px;border-radius:999px;border:1.5px solid var(--dark);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:13px;font-weight:700}' +
    '#dl-choix:disabled{cursor:default;opacity:1}#dl-choix:disabled small{display:none}#dl-choix:focus-visible{outline:2px solid var(--rose);outline-offset:4px}' +
    '#dl-achat>.btn{flex:1 1 150px;max-width:300px;min-height:48px;padding:0 10px;font-size:13px;white-space:nowrap}' +
    '#dl-panneau{position:absolute;left:0;right:0;bottom:100%;background:var(--card);border-top:1px solid var(--border);border-radius:16px 16px 0 0;box-shadow:0 -10px 24px rgba(22,22,22,.12);padding:16px 4% 14px;display:none;max-height:60vh;overflow-y:auto}' +
    '#dl-achat.ouvert #dl-panneau{display:block}' +
    '#dl-panneau>div{display:flex;gap:14px;max-width:640px;margin:0 auto}#dl-panneau img{width:84px;height:112px;object-fit:cover;border-radius:8px;flex:none}' +
    '#dl-panneau p{font-size:13px;font-weight:700;margin:0 0 8px}#dl-panneau .size-group{margin:0}#dl-panneau .color-group{margin:0 0 14px}#dl-panneau button{-webkit-tap-highlight-color:transparent}#dl-panneau .color-btn{width:40px;height:40px}#dl-panneau .color-btn.photo{width:54px;height:72px}#dl-panneau .color-btn.photo img{width:100%;height:100%;min-width:0;max-width:none;margin:0;aspect-ratio:auto;border-radius:0}#dl-panneau .color-btn.photo img.seule{object-fit:contain}' +
    '.dl-restant{font-size:13px;color:#5b4a46;margin:-12px 0 18px}' +
    'body.dl-achat-vu .toast-notif{bottom:calc(84px + env(safe-area-inset-bottom))}body.dl-achat-vu #dl-favoris{bottom:calc(84px + env(safe-area-inset-bottom))}' +
    'body.dl-achat-vu footer{padding-bottom:100px}' +
    '.dl-look{margin:22px 0 4px}.dl-look h3{font-size:18px;margin-bottom:10px}' +
    '.dl-look>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;max-width:620px}' +
    '.dl-look button{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;width:100%;padding:0 0 9px;text-align:left;font:inherit;color:inherit;background:var(--card);border:1px solid var(--border);border-radius:8px;overflow:hidden;cursor:pointer}' +
    '.dl-look img{width:100%;aspect-ratio:3/4;object-fit:cover;display:block}' +
    '.dl-look span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;line-height:1.3;font-weight:700;margin:7px 8px 2px}' +
    '.dl-look b{font-size:13px;color:var(--rose);margin:0 8px}' +
    '#dl-look-panier{margin:14px 0 18px;padding:14px 0 2px;border-top:1px solid var(--border)}#dl-look-panier h3{font-size:16px}' +
    '.dl-fav-vide{grid-column:1/-1;text-align:center;font-size:14px;color:#5b4a46;padding:26px 10px}.dl-fav-vide .btn{margin-top:14px}';
  document.head.appendChild(st);

  /* ---------- 1. Coups de cœur (gardés sur le téléphone de la cliente, sans compte) ---------- */
  var favoris = getDB('dl_favoris', []); if (!Array.isArray(favoris)) favoris = [];
  function boutonCoeur(id) {
    var on = favoris.indexOf(id) >= 0;
    return '<button type="button" class="dl-coeur' + (on ? ' on' : '') + '" data-id="' + esc(id) + '" aria-pressed="' + on + '" aria-label="Coup de cœur"><span>' + COEUR + '</span></button>';
  }
  var carteOrig = window.cardHTML;
  if (typeof carteOrig === 'function') window.cardHTML = function (p) { return carteOrig(p).replace('<div class="card-img">', boutonCoeur(p.id).replace(/\$/g, '$$$$') + '<div class="card-img">'); };

  var page = document.createElement('section'); page.id = 'p-favoris'; page.className = 'page';
  page.innerHTML = '<button class="btn btn-back" onclick="goBack()">← Retour</button><h2>Mes coups de cœur</h2><div class="grid" id="fav-grid"></div>';
  $('p-shop').insertAdjacentElement('afterend', page);
  var rond = document.createElement('button'); rond.id = 'dl-favoris'; rond.type = 'button';
  rond.innerHTML = COEUR + '<span class="cart-badge"></span>'; rond.onclick = function () { showPage('p-favoris'); };
  document.body.appendChild(rond);
  var compte = $('c-login');
  if (compte) {
    var lien = document.createElement('button'); lien.type = 'button'; lien.className = 'btn'; lien.style.cssText = 'width:100%;margin-bottom:16px;padding:11px'; lien.textContent = '♥ Mes coups de cœur';
    lien.onclick = function () { showPage('p-favoris'); }; compte.parentNode.insertBefore(lien, compte);
  }
  function visibles() { return favoris.map(trouver).filter(Boolean); }
  function pageActive() { var a = document.querySelector('.page.active'); return a ? a.id : ''; }
  function majRond() {
    var n = visibles().length;
    rond.classList.toggle('vu', n > 0 && ['p-live', 'p-shop', 'p-detail'].indexOf(pageActive()) >= 0);
    rond.querySelector('.cart-badge').textContent = n; rond.setAttribute('aria-label', 'Mes coups de cœur (' + n + ')');
  }
  function majFavoris() {
    var l = visibles();
    poserGrille($('fav-grid'), l.length ? l.map(function (p) { return cardHTML(p); }) :
      ['<div class="dl-fav-vide"><p>Touchez le cœur sur une pièce pour la retrouver ici.</p><button class="btn" onclick="showPage(\'p-shop\')">Voir la collection</button></div>']);
    majRond();
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('.dl-coeur'); if (!b) return;
    ev.stopPropagation(); ev.preventDefault(); // le cœur n'ouvre pas la fiche
    var id = b.dataset.id, i = favoris.indexOf(id), on = i < 0;
    if (on) favoris.unshift(id); else favoris.splice(i, 1);
    setDB('dl_favoris', favoris);
    document.querySelectorAll('.dl-coeur').forEach(function (x) { if (x.dataset.id === id) { var k = x.closest('.card'); if (k) k._code = ''; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); } });
    if (on) { saut(b.firstChild); toast('Ajouté à vos coups de cœur'); }
    majFavoris(); if (on) saut(rond);
  }, true);

  /* ---------- 2. « Complétez le look » : un haut appelle un bas, une robe une veste ou un accessoire ---------- */
  var GENRES = [
    ['robe', /\b(robe|combinaison|combi|ensemble|tailleur)/], ['bas', /\b(jean|pantalon|jupe|short|legging|jogging|cargo)/],
    ['veste', /\b(veste|manteau|blazer|gilet|cardigan|doudoune|trench|blouson|parka|cape)/],
    ['plus', /\b(sac|ceinture|foulard|echarpe|bijou|collier|bracelet|boucles|chapeau|bonnet|chaussure|botte|bottine|basket|escarpin|sandale)/],
    ['haut', /\b(pull|top|blouse|chemis|t-?shirt|tee|body|sweat|debardeur|tunique|polo|caraco|bustier)/]
  ];
  var VA_AVEC = { haut: ['bas', 'veste', 'plus'], bas: ['haut', 'veste', 'plus'], robe: ['veste', 'plus'], veste: ['robe', 'haut', 'bas', 'plus'], plus: ['robe', 'haut', 'bas', 'veste'] };
  function genreNom(nom) {
    var n = String(nom || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), g = '', ou = 1e9;
    GENRES.forEach(function (x) { var k = n.search(x[1]); if (k >= 0 && k < ou) { ou = k; g = x[0]; } }); // le premier mot compte : « Robe Pull » est une robe
    return g;
  }
  window.dlGenreNom = genreNom; window.dlGenre = genre; // utilisés par les catégories et le conseil de taille
  function genre(p) { return (window.dlRoleCategorie && dlRoleCategorie(p)) || genreNom(p.nom); } // la catégorie choisie dans l'admin passe avant le nom
  function suggestions(bases) {
    var pris = bases.map(function (p) { return p.id; }).concat(cart.map(function (x) { return x.id; })), genres = bases.map(genre), look = false;
    var l = prods.filter(function (p) { return pris.indexOf(p.id) < 0 && totalStock(p) > 0; }).map(function (p, i) {
      var g = genre(p), note = 0;
      genres.forEach(function (b) { var k = (VA_AVEC[b] || []).indexOf(g); if (k >= 0) note = Math.max(note, 10 - k); });
      if (genres.indexOf(g) >= 0 && note) note -= 4; // déjà un article du même genre
      return { p: p, note: note, i: i };
    }).sort(function (a, b) { return b.note - a.note || a.i - b.i; });
    look = l.length > 0 && l[0].note > 0;
    if (look) l = l.filter(function (x) { return x.note > 0; }); // seulement ce qui va vraiment avec
    l = l.slice(0, 3);
    return { titre: look ? 'Complétez le look' : 'Vous aimerez aussi', liste: l.map(function (x) { return x.p; }) };
  }
  function dessiner(zone, bases) {
    var s = bases.length ? suggestions(bases) : { liste: [] }, code = s.liste.length ? '<h3>' + s.titre + '</h3><div>' + s.liste.map(function (p) {
      return '<button type="button" data-id="' + esc(p.id) + '"><img src="' + esc(photo(p)) + '" alt="" loading="lazy" decoding="async"><span>' + esc(p.nom) + '</span><b>' + prixFR(p.prix) + '</b></button>';
    }).join('') + '</div>' : '';
    if (zone._code !== code) { zone._code = code; zone.innerHTML = code; } // pas de clignotement si rien n'a changé
    zone.style.display = code ? '' : 'none';
  }
  function zoneLook(id, apres) {
    var z = $(id);
    if (!z && apres) {
      z = document.createElement('div'); z.id = id; z.className = 'dl-look'; apres.insertAdjacentElement('afterend', z);
      z.addEventListener('click', function (ev) { var b = ev.target.closest('button[data-id]'); if (b) openDetail(b.dataset.id); });
    }
    return z;
  }
  function majLook() {
    var a = zoneLook('dl-look-fiche', $('prod-detail-box')), b = zoneLook('dl-look-panier', $('dl-port-barre') || $('cart-items'));
    if (a) dessiner(a, currentProd ? [currentProd] : []);
    if (b) dessiner(b, cart.map(function (x) { return trouver(x.id) || (x.nom ? { id: x.id, nom: x.nom } : null); }).filter(Boolean));
  }

  /* ---------- 3. Barre du bas : prix, couleur, taille et « Ajouter au panier », toujours visible sur la fiche ---------- */
  var barre = document.createElement('div'); barre.id = 'dl-achat';
  barre.innerHTML = '<div id="dl-panneau" role="group" aria-label="Choisir la couleur et la taille"><div><img alt=""><div></div></div></div>' +
    '<button type="button" id="dl-choix" aria-expanded="false" aria-controls="dl-panneau"><span><strong></strong><small>Modifier</small></span><i></i><em></em></button>' +
    '<button type="button" class="btn">Ajouter au panier</button>';
  document.body.appendChild(barre);
  var bBarre = barre.querySelector('.btn'), bChoix = $('dl-choix'), panneau = $('dl-panneau'), tBarre = 0, choisi = false;
  function vrais(genre) { return Array.from(document.querySelectorAll('#prod-detail-box .' + genre + '-btn')); }
  function ouvrir(on) { barre.classList.toggle('ouvert', on); bChoix.setAttribute('aria-expanded', on); }
  function vignette(url) { // la photo ne change qu'une fois la nouvelle chargée : pas de clignotement
    var im = panneau.querySelector('img'); if (im._url === url) return;
    im._url = url;
    var n = new Image(); n.src = url;
    function poser() { if (im._url === url) im.src = url; }
    if (im.src && n.decode) n.decode().then(poser, poser); else poser();
  }
  function dessinerPanneau(p, c) { // copie des vrais boutons de la fiche : mêmes choix, mêmes tailles épuisées
    var copie = function (genre) {
      return vrais(genre).map(function (b, i) {
        return '<button type="button" class="' + esc(b.className) + '" data-genre="' + genre + '" data-n="' + i + '" aria-pressed="' + b.classList.contains('active') + '"' + (b.disabled ? ' disabled' : '') +
          (genre === 'color' ? ' aria-label="' + esc(b.title) + '" style="background:' + esc(b.style.background) + '">' + (b.querySelector('img') ? '<img class="' + esc(b.querySelector('img').className) + '" src="' + esc(b.querySelector('img').src) + '" alt="">' : '') : '>' + esc(b.textContent)) + '</button>';
      }).join('');
    };
    var couleurs = copie('color');
    vignette(c && c.image ? validImg(c.image, photo(p)) : photo(p));
    var code = (couleurs ? '<p>Couleur : ' + esc(c ? c.nom : '') + '</p><div class="color-group">' + couleurs + '</div>' : '') +
      '<p>' + (c && c.tailles ? 'Tailles en ' + esc(c.nom) : 'Taille') + '</p><div class="size-group">' + copie('size') + '</div>';
    if (panneau._code === code) return;
    var f = document.activeElement, garde = panneau.contains(f) ? '[data-genre="' + f.dataset.genre + '"][data-n="' + f.dataset.n + '"]' : '';
    panneau._code = code; panneau.firstChild.lastChild.innerHTML = code;
    if (garde && panneau.querySelector(garde)) panneau.querySelector(garde).focus({ preventScroll: true });
  }
  function restant(c) { // sur la fiche, sous les tailles : ce qu'il reste dans la couleur choisie
    var g = document.querySelector('#prod-detail-box .size-group'), z = $('dl-restant'); if (!g) return;
    if (!z) { z = document.createElement('p'); z.id = 'dl-restant'; z.className = 'dl-restant'; z.setAttribute('aria-live', 'polite'); g.insertAdjacentElement('afterend', z); }
    var l = c && c.tailles ? vrais('size').map(function (b) { return b.textContent.trim(); }).filter(function (t) { return stockTaille(c, t) > 0; }) : []; // jamais la quantité
    z.style.display = c && c.tailles ? '' : 'none';
    var texte = c ? (l.length ? 'Disponible en ' + c.nom + ' : ' + l.join(' · ') : c.nom + ' : épuisé') : '';
    if (z.textContent !== texte) z.textContent = texte;
  }
  function majBarre() {
    var vrai = $('btn-add-cart'), p = currentProd;
    var on = !!(p && vrai && pageActive() === 'p-detail');
    document.body.classList.toggle('dl-achat-vu', on);
    if (!on) ouvrir(false);
    majRond();
    if (!p || !vrai) return;
    var c = (p.couleurs || [])[selectedColorIdx], pastille = bChoix.querySelector('i');
    bChoix.querySelector('strong').textContent = prixFR(p.prix);
    bChoix.querySelector('em').textContent = /^unique$/i.test(selectedSize) ? 'Taille unique' : selectedSize;
    bChoix.setAttribute('aria-label', 'Modifier la taille ou la couleur. Choix : ' + selectedSize + (c ? ', ' + c.nom : '') + ', ' + prixFR(p.prix));
    pastille.style.display = c ? '' : 'none'; if (c) { pastille.style.background = c.hex || '#ccc'; pastille.classList.toggle('dl-mini', avecMinis(p)); var mc = miniCouleur(p, c); if (pastille._code !== mc) { pastille._code = mc; pastille.innerHTML = mc; } }
    bChoix.disabled = vrais('size').length < 2 && vrais('color').length < 2;
    dessinerPanneau(p, c); restant(c);
    bBarre.disabled = vrai.disabled;
    if (!tBarre) bBarre.textContent = vrai.disabled ? 'Épuisé' : 'Ajouter au panier';
  }
  bChoix.onclick = function () { ouvrir(!barre.classList.contains('ouvert')); majBarre(); };
  panneau.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-genre]'); if (!b || b.disabled) return;
    choisi = true; vrais(b.dataset.genre)[Number(b.dataset.n)].click(); // on touche le vrai bouton : fiche et barre restent d'accord
    saut(panneau.querySelector('[data-genre="' + b.dataset.genre + '"].active'));
  });
  $('prod-detail-box').addEventListener('click', function (ev) { if (ev.target.closest('.size-btn')) choisi = true; });
  document.addEventListener('click', function (ev) { if (ev.isTrusted && barre.classList.contains('ouvert') && ev.target.isConnected && !barre.contains(ev.target)) { ouvrir(false); majBarre(); } });
  window.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && barre.classList.contains('ouvert')) { ev.stopImmediatePropagation(); ouvrir(false); majBarre(); bChoix.focus(); } }, true);
  bBarre.onclick = function () {
    if (!choisi && !bChoix.disabled && !barre.classList.contains('ouvert')) { choisi = true; ouvrir(true); majBarre(); saut(panneau.querySelector('[data-genre="size"].active')); var tb = panneau.querySelector('[data-genre="size"].active'); if (tb) tb.focus({ preventScroll: true }); if (vrais('size').length > 1) toast('Vérifiez votre taille : ' + selectedSize + '. Puis touchez encore « Ajouter ».'); return; } // 1re fois : on montre les tailles pour éviter une erreur
    var n = cart.length; addToCart(currentProd.id);
    if (cart.length <= n) { if (!calme) bBarre.animate([0, -7, 7, -5, 5, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), 380); return; }
    ouvrir(false);
    clearTimeout(tBarre); bBarre.textContent = '✓ Ajouté';
    tBarre = setTimeout(function () { tBarre = 0; majBarre(); }, 1500); majBarre();
  };

  /* ---------- Branchements ---------- */
  ajoute('openDetail', function () {
    var f = document.querySelector('#prod-detail-box .prod-detail'); if (!f || !currentProd) return;
    f.insertAdjacentHTML('beforeend', boutonCoeur(currentProd.id));
    choisi = false; ouvrir(false); majBarre(); majLook();
  });
  ajoute('updateColorUI', majBarre); ajoute('selectSize', function () { panneau._code = ''; majBarre(); }); // le site retire le rond noir partout : on redessine
  ajoute('updateCartUI', majLook);
  ajoute('renderAll', function () { majFavoris(); majLook(); });
  document.querySelectorAll('.page').forEach(function (p) { new MutationObserver(majBarre).observe(p, { attributes: true, attributeFilter: ['class'] }); });
  function lienDirect() { if (location.hash === '#favoris') showPage('p-favoris'); }
  window.addEventListener('hashchange', lienDirect);
  renderAll(); lienDirect();
})();

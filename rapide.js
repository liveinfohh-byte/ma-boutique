/* =====================================================================
   DISCOUNT LIVE — collection rapide : ajouter au panier et glisser les photos
   sans ouvrir la fiche, étiquette « Nouveau », livraison et retours sur la fiche.
   À charger en dernier, après zoom.js. Pour tout couper : supprimer la ligne dans index.html.
   ===================================================================== */
(function () {
  if (window.dlRapide || !window.dlCollection || !window.dlFiche) return;
  window.dlRapide = true;
  var JOURS_NOUVEAU = 14, MAX_PHOTOS = 5;
  function $(id) { return document.getElementById(id); }
  function trouver(id) { return prods.find(function (p) { return p.id === id; }); }
  function listeTailles(p) { return String(p.tailles || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean); }
  function reste(p, c, t) { return (p.couleurs || []).length ? !!c && stockTaille(c, t) > 0 : Number(p.stock) > 0; }
  function enVente(p) { var cols = p.couleurs || []; return listeTailles(p).some(function (t) { return cols.length ? cols.some(function (c) { return reste(p, c, t); }) : reste(p, null, t); }); }
  var SAC = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';

  var st = document.createElement('style');
  st.textContent =
    '.dl-cadre{position:relative}.dl-cadre .card-img{display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}.dl-cadre .card-img::-webkit-scrollbar{display:none}' +
    '.dl-cadre .card-img img{flex:0 0 100%;min-width:0;scroll-snap-align:start;scroll-snap-stop:always}' +
    '.dl-reperes{position:absolute;left:12px;bottom:12px;display:flex;gap:5px;pointer-events:none}.dl-reperes i{width:7px;height:7px;border-radius:50%;background:#fff;opacity:.75;box-shadow:0 0 0 1px rgba(22,22,22,.35)}.dl-reperes i.on{background:var(--dark);opacity:1;box-shadow:0 0 0 1px #fff}' +
    '.dl-sac{position:absolute;right:4px;bottom:4px;width:44px;height:44px;padding:0;border:0;background:none;color:var(--dark);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.dl-sac span{width:36px;height:36px;border-radius:50%;background:rgba(250,242,239,.94);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(22,22,22,.14)}' +
    '.dl-ligne-prix{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.dl-neuf{font-size:12px;font-weight:700;color:var(--dark);white-space:nowrap}' +
    '#dl-vite{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:none;align-items:flex-end;justify-content:center}#dl-vite.ouvert{display:flex}' +
    '#dl-vite>div{background:var(--card);width:100%;max-width:520px;max-height:85vh;overflow:auto;border-radius:16px 16px 0 0;padding:18px 18px calc(22px + env(safe-area-inset-bottom))}@media(min-width:768px){#dl-vite{align-items:center}#dl-vite>div{border-radius:14px}}' +
    '#dl-vite .tete{display:flex;gap:14px;align-items:flex-start;margin-bottom:16px}#dl-vite .tete img{width:84px;height:112px;object-fit:cover;border-radius:8px;flex:none}#dl-vite .tete>div{flex:1;min-width:0}' +
    '#dl-vite h3{font-size:18px;margin:2px 0 4px;overflow-wrap:anywhere}#dl-vite .prix{font-weight:700;color:var(--rose)}#dl-vite .tete .btn{padding:8px 12px}' +
    '#dl-vite p.t{font-size:13px;font-weight:700;margin:0 0 8px}#dl-vite .color-group{margin:0 0 16px}#dl-vite .size-group{margin:0 0 6px}#dl-vite .aide{font-size:13px;color:#5b4a46;margin:8px 0 0;line-height:1.45}' +
    '#dl-vite .lien{display:block;margin:14px 0 0;padding:6px 0;border:0;background:none;font:700 13px Lato,sans-serif;color:var(--dark);text-decoration:underline;cursor:pointer}' +
    '.dl-sac:focus-visible span,#dl-vite button:focus-visible,#dl-envoi-retour a:focus-visible{outline:2px solid var(--rose);outline-offset:2px}' +
    '#dl-envoi-retour{list-style:none;margin:16px 0 4px;padding:0;font-size:14px;line-height:1.45}#dl-envoi-retour li{display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-top:1px solid var(--border)}#dl-envoi-retour li:last-child{border-bottom:1px solid var(--border)}' +
    '#dl-envoi-retour svg{flex:none;width:20px;height:20px;color:var(--rose);margin-top:1px}#dl-envoi-retour small{display:block;font-size:12px;color:#6b5a55}#dl-envoi-retour a{color:inherit}';
  document.head.appendChild(st);

  /* ---------- 1. Cartes : photos à glisser, petit sac, « Nouveau » ---------- */
  function photosEnPlus(p) { return dlPhotosDe(p).slice(0, MAX_PHOTOS - 1); }
  function nouveau(p) { var t = Date.parse(p.cree || ''); return t > 0 && Date.now() - t < JOURS_NOUVEAU * 864e5; }
  var carteOrig = window.cardHTML;
  window.cardHTML = function (p) {
    var t = document.createElement('template'); t.innerHTML = carteOrig.apply(this, arguments);
    var im = t.content.querySelector('.card-img'); if (!im) return t.innerHTML;
    var cadre = document.createElement('div'); cadre.className = 'dl-cadre'; im.parentNode.insertBefore(cadre, im); cadre.appendChild(im);
    var premiere = im.querySelector('img'), plus = photosEnPlus(p).filter(function (u) { return u !== premiere.getAttribute('src'); });
    plus.forEach(function (u, i) { var n = premiere.cloneNode(); n.src = u; n.alt = p.nom + ', photo ' + (i + 2); im.appendChild(n); });
    if (plus.length) cadre.insertAdjacentHTML('beforeend', '<div class="dl-reperes" aria-hidden="true"><i class="on"></i>' + plus.map(function () { return '<i></i>'; }).join('') + '</div>');
    if (enVente(p)) cadre.insertAdjacentHTML('beforeend', '<button type="button" class="dl-sac" data-id="' + esc(p.id) + '" aria-label="Ajouter au panier : ' + esc(p.nom) + '"><span>' + SAC + '</span></button>');
    var prix = t.content.querySelector('h3 + p');
    if (prix && nouveau(p)) { prix.classList.add('dl-ligne-prix'); prix.insertAdjacentHTML('beforeend', '<span class="dl-neuf">Nouveau</span>'); }
    return t.innerHTML;
  };
  function reperes(b) { var k = Math.round(b.scrollLeft / (b.clientWidth || 1)), r = b.parentNode.querySelectorAll('.dl-reperes i'); r.forEach(function (x, i) { x.classList.toggle('on', i === k); }); }
  document.addEventListener('scroll', function (ev) { var b = ev.target; if (b.classList && b.classList.contains('card-img')) reperes(b); }, { capture: true, passive: true });
  function cle(b) { var g = b.closest('[id]'), c = b.closest('.card').querySelector('.dl-coeur'); return (g ? g.id : '') + '|' + (c ? c.dataset.id : ''); }
  var renduOrig = window.renderAll;
  window.renderAll = function () { // la mise à jour du stock ne remet pas les photos au début
    var ou = {}; document.querySelectorAll('.dl-cadre .card-img').forEach(function (b) { if (b.scrollLeft > 4) ou[cle(b)] = b.scrollLeft; });
    var r = renduOrig.apply(this, arguments);
    if (Object.keys(ou).length) document.querySelectorAll('.dl-cadre .card-img').forEach(function (b) { var x = ou[cle(b)]; if (x) { b.scrollTo({ left: x, behavior: 'instant' }); reperes(b); } });
    if (vite && vite.classList.contains('ouvert')) dessiner();
    return r;
  };

  /* ---------- 2. Ajout rapide : on touche le sac, puis sa taille ---------- */
  var vite = null, p = null, ton = 0, depart = null, avant = null;
  function photo() { var c = (p.couleurs || [])[ton]; return validImg((c && c.image) || p.image, PROD_DEF); }
  function dessiner() {
    p = trouver(p.id); if (!p || !enVente(p)) { fermer(); return toast('Cette pièce vient de partir'); }
    var cols = p.couleurs || [], c = cols[ton], conseil = window.dlConseilCoupe ? dlConseilCoupe(p) : '';
    var code = '<div class="tete"><img src="' + esc(photo()) + '" alt=""><div><h3>' + esc(p.nom) + '</h3><div class="prix">' + prixFR(p.prix) + '</div></div><button type="button" class="btn" data-fermer="1" aria-label="Fermer">✕</button></div>' +
      (cols.length ? '<p class="t">Couleur : ' + esc(c.nom) + '</p><div class="color-group">' + cols.map(function (x, i) {
        var vide = !listeTailles(p).some(function (t) { return reste(p, x, t); });
        return '<button type="button" class="color-btn' + (avecMinis(p) ? ' photo' : '') + (i === ton ? ' active' : '') + (vide ? ' soldout' : '') + '" data-ton="' + i + '" aria-pressed="' + (i === ton) + '" aria-label="' + esc(x.nom) + (vide ? ', épuisé' : '') + '" style="background:' + esc(x.hex || '#ccc') + '"' + (vide ? ' disabled' : '') + '>' + miniCouleur(p, x) + '</button>'; }).join('') + '</div>' : '') +
      '<p class="t">Touchez votre taille pour l\'ajouter</p><div class="size-group">' + listeTailles(p).map(function (t) { return '<button type="button" class="size-btn' + (reste(p, c, t) ? '' : ' soldout') + '" data-taille="' + esc(t) + '"' + (reste(p, c, t) ? '' : ' disabled aria-label="' + esc(t) + ', épuisé"') + '>' + esc(t) + '</button>'; }).join('') + '</div>' +
      (conseil ? '<p class="aide">' + esc(conseil) + '</p>' : '') + '<button type="button" class="lien" data-fiche="1">Voir la fiche complète</button>';
    if (vite._code !== code) { vite._code = code; vite.firstChild.innerHTML = code; }
  }
  function ajouter(t) { // passe par l'ajout normal du site : mêmes contrôles de stock
    var s = selectedSize, k = selectedColorIdx, n = cart.length;
    selectedSize = t; selectedColorIdx = ton; window.dlDepartVol = depart;
    try { addToCart(p.id); } finally { selectedSize = s; selectedColorIdx = k; window.dlDepartVol = null; }
    if (cart.length > n) fermer();
  }
  function fermer() {
    if (!vite || !vite.classList.contains('ouvert')) return false;
    vite.classList.remove('ouvert'); if (avant && avant.isConnected) avant.focus({ preventScroll: true }); return true;
  }
  window.dlFermerVite = fermer;
  function ouvrir(b) {
    p = trouver(b.dataset.id); if (!p) return;
    var carte = b.closest('.card'), on = carte.querySelector('.card-swatches i.on'), cols = p.couleurs || [];
    depart = carte.querySelector('.card-img img'); avant = b;
    ton = on ? Number(on.dataset.n) : 0;
    if (cols.length && !listeTailles(p).some(function (t) { return reste(p, cols[ton], t); })) ton = cols.findIndex(function (c) { return listeTailles(p).some(function (t) { return reste(p, c, t); }); });
    if (cols.length < 2 && listeTailles(p).length === 1) return ajouter(listeTailles(p)[0]); // taille unique : rien à choisir
    if (!vite) {
      vite = document.createElement('div'); vite.id = 'dl-vite'; vite.setAttribute('role', 'dialog'); vite.setAttribute('aria-modal', 'true'); vite.setAttribute('aria-label', 'Ajouter au panier'); vite.tabIndex = -1; vite.innerHTML = '<div></div>'; vite.style.outline = 'none';
      document.body.appendChild(vite);
      vite.addEventListener('click', function (ev) {
        var x = ev.target.closest('button');
        if (ev.target === vite || (x && x.dataset.fermer)) return fermer();
        if (!x || x.disabled) return;
        if (x.dataset.ton) { ton = Number(x.dataset.ton); dessiner(); vite.querySelector('[data-ton="' + ton + '"]').focus({ preventScroll: true }); }
        else if (x.dataset.taille) ajouter(x.dataset.taille);
        else if (x.dataset.fiche) { var id = p.id; avant = null; fermer(); openDetail(id); }
      });
      window.addEventListener('keydown', function (ev) {
        if (!vite.classList.contains('ouvert')) return;
        if (ev.key === 'Escape') { ev.stopImmediatePropagation(); fermer(); }
        else if (ev.key === 'Tab') { var l = Array.from(vite.querySelectorAll('button:not([disabled])')), i = l.indexOf(document.activeElement); ev.preventDefault(); l[(i + (ev.shiftKey ? -1 : 1) + l.length) % l.length].focus(); }
      }, true);
    }
    vite._code = ''; vite.classList.add('ouvert'); dessiner(); vite.focus({ preventScroll: true });
  }
  document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('.dl-sac'); if (b) { ev.stopPropagation(); ev.preventDefault(); ouvrir(b); } }, true);
  document.addEventListener('click', function (ev) { var i = ev.target.closest && ev.target.closest('.card-swatches i'); if (i) { var b = i.closest('.card').querySelector('.card-img'); if (b) b.scrollTo({ left: 0, behavior: 'instant' }); } }, true); // autre couleur : on revient à sa photo

  /* ---------- 3. Livraison et retours, sur la fiche ---------- */
  function envoiRetour() {
    var apres = $('dl-partager'); if (!apres || $('dl-envoi-retour') || !window.dlIcones || !window.dlTarifFrance) return;
    var u = document.createElement('ul'); u.id = 'dl-envoi-retour';
    u.innerHTML = '<li>' + dlIcones.camion + '<span>Livraison dès ' + prixFR(dlTarifFrance.mini) + ', point relais offert dès ' + dlTarifFrance.seuil + ' €<small>En France. Colis expédié sous 24 h, hors dimanches et jours fériés.</small></span></li>' +
      '<li>' + dlIcones.retour + '<span>Vous avez 14 jours pour changer d\'avis<small>Le renvoi est à votre charge, sauf défaut ou erreur de notre part. <a href="#livraison-retours">En savoir plus</a></small></span></li>';
    u.querySelector('a').onclick = function () { if (window.openLegal) { openLegal('retours'); return false; } };
    apres.insertAdjacentElement('afterend', u);
  }
  var ficheOrig = window.openDetail;
  window.openDetail = function () { ficheOrig.apply(this, arguments); envoiRetour(); };
  envoiRetour(); renderAll();
})();

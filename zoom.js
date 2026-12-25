/* =====================================================================
   DISCOUNT LIVE — photo en grand : un toucher sur la photo de la fiche l'ouvre
   en plein écran. Deux doigts ou double toucher pour zoomer, glisser pour la suivante.
   À charger après fiche.js.
   ===================================================================== */
(function () {
  var box = document.getElementById('prod-detail-box');
  if (window.dlZoom || !box || !window.dlPhotos) return;
  window.dlZoom = true;
  var MAX = 3, fond = null, piste, vig, compteur, photos = [], rang = 0, z = 1, x = 0, y = 0, geste = null, tape = 0, tx = 0, ty = 0, dernierToucher = 0, avant = null;
  var LOUPE = '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M11 8v6M8 11h6"/></svg>';
  var st = document.createElement('style');
  st.textContent = '#detail-img{cursor:zoom-in}' +
    '#dl-loupe{position:absolute;right:8px;bottom:8px;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:rgba(250,242,239,.92);color:var(--dark);display:flex;align-items:center;justify-content:center;cursor:pointer}' +
    '#dl-zoom{position:fixed;inset:0;z-index:10001;background:var(--bg,#f3e7e3);display:none;flex-direction:column;-webkit-user-select:none;user-select:none}#dl-zoom.ouvert{display:flex}#dl-zoom:focus{outline:none}' +
    '#dl-zoom .haut{position:absolute;z-index:2;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:center;padding:calc(12px + env(safe-area-inset-top)) 14px 0;pointer-events:none}' +
    '#dl-zoom .haut span{background:rgba(250,242,239,.92);border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700}#dl-zoom .haut button{pointer-events:auto;width:44px;height:44px;padding:0;font-size:17px}' +
    '#dl-zoom .piste{flex:1;min-height:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior:contain;touch-action:pan-x}#dl-zoom .piste::-webkit-scrollbar{display:none}' +
    '#dl-zoom .piste.zoome{overflow:hidden;touch-action:none}' +
    '#dl-zoom .vue{flex:0 0 100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;overflow:hidden;display:flex;align-items:center;justify-content:center}' +
    '#dl-zoom .vue img{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;display:block;cursor:zoom-in;-webkit-user-drag:none;-webkit-touch-callout:none;will-change:transform}#dl-zoom .zoome img{cursor:zoom-out}#dl-zoom .doux img{transition:transform .22s ease-out}' +
    '#dl-zoom .bas{display:flex;gap:8px;justify-content:safe center;overflow-x:auto;scrollbar-width:none;padding:12px 14px calc(14px + env(safe-area-inset-bottom))}' +
    '#dl-zoom .bas button{flex:none;width:52px;height:66px;padding:0;border:0;border-radius:8px;background:var(--dark);cursor:pointer}#dl-zoom .bas img{width:100%;height:100%;object-fit:cover;border-radius:8px;display:block}' +
    '#dl-zoom .bas button[aria-pressed=true]{box-shadow:0 0 0 2px var(--bg,#f3e7e3),0 0 0 4px var(--dark)}#dl-zoom button:focus-visible,#dl-loupe:focus-visible{outline:2px solid var(--rose);outline-offset:3px}' +
    '@media(prefers-reduced-motion:reduce){#dl-zoom .doux img{transition:none}}';
  document.head.appendChild(st);

  function image() { return piste.children[rang] && piste.children[rang].firstChild; }
  function borner() { // la photo ne sort jamais de l'écran
    var im = image(), v = piste.children[rang]; if (!im) return;
    var W = v.clientWidth, H = v.clientHeight, r = (im.naturalWidth || W) / (im.naturalHeight || H), w = Math.min(W, H * r), h = w / r;
    var mx = Math.max(0, (w * z - W) / 2), my = Math.max(0, (h * z - H) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
  }
  function poser(doux) {
    piste.classList.toggle('doux', !!doux); piste.classList.toggle('zoome', z > 1.01);
    var im = image(); if (im) im.style.transform = z > 1.01 ? 'translate(' + x + 'px,' + y + 'px) scale(' + z + ')' : '';
  }
  function raz(doux) { z = 1; x = y = 0; poser(doux); }
  function zoomer(nz, px, py, doux) { // le point touché reste sous le doigt
    var r = piste.getBoundingClientRect(), cx = px - r.left - r.width / 2, cy = py - r.top - r.height / 2;
    nz = Math.min(MAX, Math.max(1, nz)); x = cx - (cx - x) * nz / z; y = cy - (cy - y) * nz / z; z = nz; borner(); poser(doux);
  }
  function basculer(px, py) { if (z > 1.01) raz(true); else zoomer(2.5, px, py, true); }
  function marquer() {
    compteur.textContent = (rang + 1) + ' / ' + photos.length; compteur.style.visibility = photos.length > 1 ? '' : 'hidden';
    Array.from(vig.children).forEach(function (b, i) { b.setAttribute('aria-pressed', i === rang); });
  }
  function aller(i, doux) { if (z > 1) raz(); rang = Math.max(0, Math.min(photos.length - 1, i)); piste.scrollTo({ left: rang * piste.clientWidth, behavior: doux ? 'smooth' : 'instant' }); marquer(); }
  function construire() {
    fond = document.createElement('div'); fond.id = 'dl-zoom'; fond.tabIndex = -1; fond.setAttribute('role', 'dialog'); fond.setAttribute('aria-modal', 'true'); fond.setAttribute('aria-label', 'Photo en grand');
    fond.innerHTML = '<div class="haut"><span aria-live="polite"></span><button type="button" class="btn" aria-label="Fermer">✕</button></div><div class="piste"></div><div class="bas"></div>';
    document.body.appendChild(fond);
    piste = fond.querySelector('.piste'); vig = fond.querySelector('.bas'); compteur = fond.querySelector('.haut span');
    fond.querySelector('.haut button').onclick = fermer;
    vig.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) aller(Number(b.dataset.i), true); });
    piste.addEventListener('scroll', function () { if (z > 1.01) return; var i = Math.round(piste.scrollLeft / piste.clientWidth); if (i !== rang && photos[i]) { rang = i; marquer(); } }, { passive: true });
    function ecart(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
    piste.addEventListener('touchstart', function (ev) {
      var t = ev.touches; dernierToucher = Date.now();
      if (t.length === 2) geste = { deux: true, d: ecart(t), z: z, mx: (t[0].clientX + t[1].clientX) / 2, my: (t[0].clientY + t[1].clientY) / 2 };
      else if (t.length === 1) { geste = { px: t[0].clientX, py: t[0].clientY, x: x, y: y, x0: t[0].clientX, y0: t[0].clientY }; }
    }, { passive: true });
    piste.addEventListener('touchmove', function (ev) {
      var t = ev.touches; if (!geste) return;
      if (geste.deux && t.length === 2) {
        if (ev.cancelable) ev.preventDefault();
        var mx = (t[0].clientX + t[1].clientX) / 2, my = (t[0].clientY + t[1].clientY) / 2;
        x += mx - geste.mx; y += my - geste.my; geste.mx = mx; geste.my = my; geste.bouge = true;
        zoomer(geste.z * ecart(t) / geste.d, mx, my);
      } else if (!geste.deux && t.length === 1) {
        if (Math.hypot(t[0].clientX - geste.x0, t[0].clientY - geste.y0) > 10) geste.bouge = true;
        if (z > 1.01) { if (ev.cancelable) ev.preventDefault(); x = geste.x + t[0].clientX - geste.px; y = geste.y + t[0].clientY - geste.py; borner(); poser(); }
      }
    }, { passive: false });
    piste.addEventListener('touchend', function (ev) {
      dernierToucher = Date.now(); var g = geste, t = ev.changedTouches[0];
      if (ev.touches.length === 1) { geste = { px: ev.touches[0].clientX, py: ev.touches[0].clientY, x: x, y: y, x0: 0, y0: 0, bouge: true }; return; } // un doigt levé après un zoom à deux doigts
      geste = null; if (z < 1.08) raz(true);
      if (!g || g.bouge || g.deux) { tape = 0; return; }
      if (Date.now() - tape < 320 && Math.hypot(t.clientX - tx, t.clientY - ty) < 40) { tape = 0; if (ev.cancelable) ev.preventDefault(); basculer(t.clientX, t.clientY); }
      else { tape = Date.now(); tx = t.clientX; ty = t.clientY; }
    }, { passive: false });
    piste.addEventListener('touchcancel', function () { geste = null; tape = 0; }, { passive: true });
    ['gesturestart', 'gesturechange'].forEach(function (n) { fond.addEventListener(n, function (ev) { ev.preventDefault(); }); }); // Safari : pas de zoom de toute la page
    piste.addEventListener('click', function (ev) { if (Date.now() - dernierToucher > 800 && ev.target.tagName === 'IMG') basculer(ev.clientX, ev.clientY); }); // souris
    piste.addEventListener('mousemove', function (ev) { if (z <= 1.01 || Date.now() - dernierToucher < 800) return; var r = piste.getBoundingClientRect(); x = (r.left + r.width / 2 - ev.clientX) * (z - 1); y = (r.top + r.height / 2 - ev.clientY) * (z - 1); borner(); poser(); });
    window.addEventListener('resize', function () { if (fond.classList.contains('ouvert')) aller(rang); });
    window.addEventListener('keydown', function (ev) {
      if (!fond.classList.contains('ouvert')) return;
      if (ev.key === 'Escape') { ev.stopImmediatePropagation(); fermer(); }
      else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); aller(rang + (ev.key === 'ArrowRight' ? 1 : -1), true); }
      else if (ev.key === 'Tab') { var b = Array.from(fond.querySelectorAll('button')).filter(function (e) { return e.offsetParent; }), i = b.indexOf(document.activeElement); ev.preventDefault(); b[(i + (ev.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
    }, true);
  }
  function ouvrir() {
    var g = dlPhotos(); if (!g.photos.length || !currentProd) return;
    if (!fond) construire();
    photos = g.photos; avant = document.activeElement; z = 1; x = y = 0;
    piste.className = 'piste'; piste.innerHTML = photos.map(function (u, i) { return '<div class="vue"><img src="' + esc(u) + '" alt="' + esc(currentProd.nom) + ', photo ' + (i + 1) + '" draggable="false"></div>'; }).join('');
    vig.style.display = photos.length > 1 ? '' : 'none';
    vig.innerHTML = photos.map(function (u, i) { return '<button type="button" data-i="' + i + '" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>'; }).join('');
    fond.classList.add('ouvert'); document.documentElement.style.overflow = 'hidden'; aller(g.rang); fond.focus({ preventScroll: true });
  }
  function fermer() {
    if (!fond || !fond.classList.contains('ouvert')) return false;
    fond.classList.remove('ouvert'); document.documentElement.style.overflow = ''; if (dlPhotos().rang !== rang) dlVoirPhoto(rang); // la fiche garde la dernière photo regardée
    if (avant && avant.isConnected) avant.focus({ preventScroll: true });
    return true;
  }
  window.dlFermerZoom = fermer;
  function loupe() {
    var sc = box.querySelector('.dl-scene'); if (!sc || document.getElementById('dl-loupe')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'dl-loupe'; b.setAttribute('aria-label', 'Voir la photo en grand'); b.innerHTML = LOUPE; b.onclick = ouvrir;
    sc.insertBefore(b, sc.firstChild.nextSibling);
  }
  box.addEventListener('click', function (ev) { if (ev.target.id === 'detail-img') ouvrir(); });
  var ficheOrig = window.openDetail;
  window.openDetail = function () { ficheOrig.apply(this, arguments); loupe(); };
  loupe();
})();

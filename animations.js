/* =====================================================================
   DISCOUNT LIVE — animations de la boutique (pages, couleurs, panier, code live).
   À charger en dernier, après marketing.js.
   Rien n'est animé si la cliente a coupé les animations sur son téléphone.
   Pour tout couper : supprimer la ligne « animations.js » dans index.html.
   ===================================================================== */
(function () {
  if (window.dlAnimations) return;
  window.dlAnimations = true;
  var calme = !Element.prototype.animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DOUX = 'cubic-bezier(.22,.8,.3,1)', REBOND = 'cubic-bezier(.34,1.56,.64,1)';
  function $(id) { return document.getElementById(id); }
  function anime(el, images, opt) { return el && !calme ? el.animate(images, opt) : null; }
  function saut(el, taille) { anime(el, [{ transform: 'scale(1)' }, { transform: 'scale(' + (taille || 1.35) + ')' }, { transform: 'scale(1)' }], { duration: 380, easing: REBOND }); }
  function secousse(el) { anime(el, [0, -7, 7, -5, 5, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 380, easing: 'ease-out' }); }

  var st = document.createElement('style');
  st.textContent =
    '#dl-port-barre{margin:12px 0 4px;font-size:13px;font-weight:700;text-align:center}' +
    '#dl-port-barre div{height:8px;margin-top:6px;border-radius:8px;background:var(--border);overflow:hidden}' +
    '#dl-port-barre i{display:block;height:100%;width:100%;border-radius:8px;background:var(--rose);transform-origin:left;transform:scaleX(0)}' +
    '.dl-astuce{font-size:12px;color:#5b4a46;margin:6px 0 0}' +
    '#prod-detail-box .prod-detail{position:relative}#detail-img{touch-action:pan-y pinch-zoom}' +
    '.dl-vol,.dl-confetti{position:fixed;z-index:9998;pointer-events:none;margin:0}' +
    (calme ? '' :
      '#dl-port-barre i{transition:transform .7s ' + DOUX + '}' +
      '.page:not(#p-admin) .card:active{transform:scale(.97)}' +
      'header .btn:active,header .icon-btn:active,.page:not(#p-admin) .btn:active,.size-btn:active,.color-btn:active{transform:scale(.94)}');
  document.head.appendChild(st);
  document.addEventListener('touchstart', function () {}, { passive: true }); // iPhone : active l'effet d'appui

  /* ---------- 1. Titre de l'accueil et changement de page ---------- */
  document.querySelectorAll('#hero-banner h1, #hero-banner .hero-sub').forEach(function (el, i) {
    anime(el, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 120 + i * 160, easing: DOUX, fill: 'backwards' });
  });
  var pageOrig = window.showPage;
  if (typeof pageOrig === 'function') window.showPage = function (id) {
    var p = $(id), dejaLa = p && p.classList.contains('active');
    var r = pageOrig.apply(this, arguments);
    if (p && !dejaLa && id !== 'p-admin') anime(p, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    return r;
  };

  /* ---------- 2. Fiche produit : la photo reste en place, on ajoute seulement l'astuce ---------- */
  var ficheOrig = window.openDetail;
  if (typeof ficheOrig === 'function') window.openDetail = function () { ficheOrig.apply(this, arguments); astuce(); };

  /* ---------- 3. Couleurs : fondu sur place, et on peut glisser la photo du doigt pour changer ---------- */
  function couleursDispo() {
    if (typeof currentProd === 'undefined' || !currentProd) return [];
    return (currentProd.couleurs || []).map(function (c, i) { return Number(c.stock) > 0 ? i : -1; }).filter(function (i) { return i >= 0; });
  }
  function astuce() {
    var g = document.querySelector('#prod-detail-box .color-group');
    if (!g || couleursDispo().length < 2 || !('ontouchstart' in window)) return;
    var p = document.createElement('p'); p.className = 'dl-astuce'; p.textContent = 'Glissez la photo pour voir les autres couleurs';
    g.insertAdjacentElement('afterend', p);
  }
  var couleurOrig = window.selectColor;
  if (typeof couleurOrig === 'function') window.selectColor = function () {
    var im = $('detail-img'), avant = im && im.src, copie = im && !calme ? im.cloneNode() : null;
    couleurOrig.apply(this, arguments);
    saut(document.querySelector('#prod-detail-box .color-btn.active'), 1.25);
    if (!copie || im.src === avant) return;
    im.parentNode.querySelectorAll('.dl-copie').forEach(function (c) { c.remove(); });
    copie.removeAttribute('id'); copie.className = 'dl-copie'; copie.alt = ''; copie.setAttribute('aria-hidden', 'true');
    copie.style.cssText = 'position:absolute;pointer-events:none;left:' + im.offsetLeft + 'px;top:' + im.offsetTop + 'px;width:' + im.offsetWidth + 'px;height:' + im.offsetHeight + 'px';
    im.parentNode.appendChild(copie);
    function fondu() { copie.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, easing: 'ease-out', fill: 'forwards' }).onfinish = function () { copie.remove(); }; }
    // l'ancienne photo reste affichée tant que la nouvelle n'est pas chargée : jamais de blanc
    if (im.decode) im.decode().then(fondu, fondu); else fondu();
  };
  var boite = $('prod-detail-box'), dx0 = null, dy0 = 0;
  if (boite) {
    boite.addEventListener('touchstart', function (ev) {
      if (window.dlGalerie && dlGalerie()) { dx0 = null; return; } // plusieurs photos : fiche.js s'en occupe
      dx0 = ev.target.id === 'detail-img' && ev.touches.length === 1 ? ev.touches[0].clientX : null; dy0 = ev.touches[0].clientY;
    }, { passive: true });
    boite.addEventListener('touchend', function (ev) {
      if (dx0 === null) return;
      var dx = ev.changedTouches[0].clientX - dx0, dy = ev.changedTouches[0].clientY - dy0; dx0 = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      var d = couleursDispo(); if (d.length < 2) return;
      var sens = dx < 0 ? 1 : -1;
      window.selectColor(d[(Math.max(0, d.indexOf(selectedColorIdx)) + sens + d.length) % d.length]);
    }, { passive: true });
  }
  var tailleOrig = window.selectSize;
  if (typeof tailleOrig === 'function') window.selectSize = function (b) { tailleOrig.apply(this, arguments); if (b && !b.disabled) saut(b, 1.18); };

  /* ---------- 4. Ajout au panier : la photo s'envole vers le sac ---------- */
  function envoler(im, fin) {
    var sac = document.querySelector('.cart-btn'), a = im && im.getBoundingClientRect(), b = sac && sac.getBoundingClientRect();
    if (calme || !a || !b || !a.width) return fin();
    var t = 110, v = im.cloneNode(); v.removeAttribute('id'); v.alt = ''; v.className = 'dl-vol';
    var haut = Math.min(Math.max(a.top + a.height / 2, 120), innerHeight - 120) - t / 2, gauche = a.left + a.width / 2 - t / 2;
    v.style.cssText = 'left:' + gauche + 'px;top:' + haut + 'px;width:' + t + 'px;height:' + t + 'px;object-fit:cover;border-radius:50%;box-shadow:0 8px 24px rgba(22,22,22,.3)';
    document.body.appendChild(v);
    var x = b.left + b.width / 2 - gauche - t / 2, y = b.top + b.height / 2 - haut - t / 2;
    v.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .25 },
      { transform: 'translate(' + x * .55 + 'px,' + (y * .75 - 20) + 'px) scale(.6)', opacity: 1, offset: .65 },
      { transform: 'translate(' + x + 'px,' + y + 'px) scale(.12)', opacity: .5 }], { duration: 750, easing: 'ease-in-out' }).onfinish = function () { v.remove(); fin(); };
  }
  function sacContent() {
    var s = document.querySelector('.cart-btn'), n = s && s.querySelector('.cart-badge');
    if (!n) return;
    saut(n, 1.7);
    anime(s.querySelector('svg'), [0, -14, 11, -7, 0].map(function (d) { return { transform: 'rotate(' + d + 'deg)' }; }), { duration: 480 });
  }
  var enVol = false;
  var ajoutOrig = window.addToCart;
  if (typeof ajoutOrig === 'function') window.addToCart = function () {
    var n = cart.length, b = $('btn-add-cart');
    enVol = true; try { ajoutOrig.apply(this, arguments); } finally { enVol = false; }
    if (cart.length <= n) return secousse(b);
    envoler(window.dlDepartVol || $('detail-img'), sacContent); // rapide.js : départ depuis la carte
    if (!b || window.dlDepartVol) return;
    clearTimeout(b._dlT); b.textContent = '✓ Ajouté';
    b._dlT = setTimeout(function () { b.textContent = 'Ajouter au panier'; }, 1500);
  };

  /* ---------- 5. Panier : barre « livraison offerte », confettis, retrait en douceur ---------- */
  function confettis() {
    if (calme) return;
    var tons = ['#9e4758', '#c8a96e', '#161616', '#e9a6b2', '#ffffff'];
    for (var i = 0; i < 46; i++) {
      var c = document.createElement('i'), g = i % 2 ? 1 : -1, l = 6 + Math.random() * 6;
      c.className = 'dl-confetti';
      c.style.cssText = 'left:' + (g > 0 ? -10 : innerWidth) + 'px;top:' + innerHeight * .6 + 'px;width:' + l + 'px;height:' + l * 1.6 + 'px;background:' + tons[i % 5];
      document.body.appendChild(c);
      var x = g * innerWidth * (.1 + Math.random() * .8), y = -innerHeight * (.2 + Math.random() * .4), tour = 360 + Math.random() * 720;
      c.animate([{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.15,.7,.4,1)' },
        { transform: 'translate(' + x * .8 + 'px,' + y + 'px) rotate(' + tour * .5 + 'deg)', opacity: 1, offset: .4, easing: 'ease-in' },
        { transform: 'translate(' + x + 'px,' + innerHeight * .5 + 'px) rotate(' + tour + 'deg)', opacity: 0 }],
        { duration: 1700 + Math.random() * 900, delay: Math.random() * 150, fill: 'backwards' }).onfinish = (function (k) { return function () { k.remove(); }; })(c);
    }
  }
  function etat() {
    var sous = cart.reduce(function (s, it) { return s + Number(it.prix); }, 0);
    if (typeof activePromo !== 'undefined' && activePromo) sous -= sous * activePromo.pct / 100;
    var info = /dès (\d+) €/.exec(($('dl-seuil-info') || {}).textContent || ''); // seuil du pays choisi, écrit par extras.js
    return { n: cart.length, sous: sous, seuil: info ? Number(info[1]) : 0, total: ($('cart-tot') || {}).textContent, port: Number(String(($('cart-ship') || {}).textContent || '').replace(',', '.')) || 0 };
  }
  function barre(e) {
    var liste = $('cart-items'); if (!liste) return;
    var z = $('dl-port-barre');
    if (!z) {
      z = document.createElement('div'); z.id = 'dl-port-barre'; z.innerHTML = '<span></span><div><i></i></div>';
      liste.insertAdjacentElement('afterend', z);
    }
    z.style.display = e.n && e.seuil ? '' : 'none';
    if (!e.n || !e.seuil) return;
    var gagne = e.sous >= e.seuil || window._dlPortLive;
    z.firstChild.textContent = gagne ? (e.port ? '🎉 ' + (window._dlPortOffert || 0).toFixed(2).replace('.', ',') + ' € de livraison offerts : vous payez seulement la différence' : '🎉 La livraison est offerte !') : 'Plus que ' + (e.seuil - e.sous).toFixed(2).replace('.', ',') + ' € pour le point relais offert';
    z.querySelector('i').style.transform = 'scaleX(' + (gagne ? 1 : Math.max(.03, e.sous / e.seuil)) + ')';
  }
  var dernier = null;
  var panierOrig = window.updateCartUI;
  if (typeof panierOrig === 'function' && typeof cart !== 'undefined') {
    window.updateCartUI = function () {
      panierOrig.apply(this, arguments);
      var e = etat(), d = dernier; dernier = e;
      barre(e);
      if (!d) return;
      if (e.total !== d.total) saut($('cart-tot') && $('cart-tot').parentNode, 1.05);
      if (e.n <= d.n) return;
      if (!enVol) sacContent();
      var live = cart[cart.length - 1].expire;
      if (live || (e.seuil && e.sous >= e.seuil && d.sous < e.seuil)) setTimeout(confettis, enVol ? 700 : 200);
    };
    window.updateCartUI();
  }
  var retraitOrig = window.removeFromCart;
  if (typeof retraitOrig === 'function') window.removeFromCart = function (idx) {
    var it = cart[idx], ligne = document.querySelectorAll('#cart-items .row')[idx];
    if (!it) return;
    if (calme || !ligne) return retraitOrig(idx);
    if (ligne.dataset.dlPart) return;
    ligne.dataset.dlPart = '1';
    ligne.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(70px)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
    setTimeout(function () { var i = cart.indexOf(it); if (i >= 0) retraitOrig(i); }, 240);
  };

  /* ---------- 6. Code live refusé : la case fait « non » ; questions fréquentes en douceur ---------- */
  ['accueil', 'page', 'panier'].forEach(function (ou) {
    var er = $('rc-err-' + ou); if (!er) return;
    new MutationObserver(function () { if (er.textContent.trim()) secousse($('rc-saisie-' + ou)); }).observe(er, { childList: true, characterData: true, subtree: true });
  });
  document.querySelectorAll('.seo-faq details').forEach(function (d) {
    d.addEventListener('toggle', function () { if (d.open) anime(d.querySelector('p'), [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); });
  });
})();

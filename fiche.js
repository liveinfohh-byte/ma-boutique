/* =====================================================================
   DISCOUNT LIVE — fiche complète : plusieurs photos, petite vidéo, matière,
   longueur, taille portée, et « Quelle est ma taille ? ».
   Tout se remplit dans Admin → Produits. À charger avant collection.js.
   ===================================================================== */
(function () {
  if (window.dlFiche || !document.getElementById('prod-detail-box')) return;
  window.dlFiche = true;
  function $(id) { return document.getElementById(id); }
  function details(p) { return (p && p.details && typeof p.details === 'object') ? p.details : {}; }
  function lienSur(u) { return typeof u === 'string' && /^(https:\/\/|\/(?!\/)|blob:)/.test(u) ? u : ''; }

  var st = document.createElement('style');
  st.textContent =
    '.dl-scene{position:relative}.dl-galerie{min-width:0}.dl-galerie.multi #detail-img{height:480px;max-height:none}@media(max-width:400px){.dl-galerie.multi #detail-img{height:430px}}' +
    '.dl-scene video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:var(--card);border-radius:8px;z-index:1}' +
    '#dl-pause{position:absolute;right:8px;bottom:8px;z-index:2;width:40px;height:40px;padding:0;border:0;border-radius:50%;cursor:pointer;background:rgba(247,242,238,.92) url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%23161616\'%3E%3Cpath d=\'M7 6h3.5v12H7zM13.500 6H17v12h-3.500z\'/%3E%3C/svg%3E") center/20px no-repeat;-webkit-tap-highlight-color:transparent}' +
    '#dl-pause.arret{background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%23161616\'%3E%3Cpath d=\'M8 5.500v13l10.500-6.500z\'/%3E%3C/svg%3E")}#dl-pause:focus-visible{outline:2px solid var(--rose);outline-offset:3px}' +
    '.dl-vignettes{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:12px 5px 6px;margin:0 -5px}.dl-vignettes::-webkit-scrollbar{display:none}' +
    '.dl-vignettes button{position:relative;flex:none;width:58px;height:74px;padding:0;border:0;border-radius:8px;background:var(--dark);cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#prod-detail-box .dl-vignettes img{width:100%;height:100%;max-height:none;object-fit:cover;border-radius:8px;display:block}' +
    '.dl-vignettes button[aria-pressed=true]{box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--dark)}' +
    '.dl-vignettes .lire::after{content:"";position:absolute;inset:0;margin:auto;width:28px;height:28px;border-radius:50%;background:rgba(22,22,22,.72) url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'white\'%3E%3Cpath d=\'M9 7v10l8-5z\'/%3E%3C/svg%3E") center/20px no-repeat}' +
    '.dl-infos{margin:0 0 14px;font-size:14px;line-height:1.5}.dl-infos div{display:flex;gap:10px;padding:7px 0;border-top:1px solid var(--border)}.dl-infos div:last-child{border-bottom:1px solid var(--border)}' +
    '.dl-infos dt{flex:0 0 88px;color:#6b5a55}.dl-infos dd{margin:0;min-width:0;overflow-wrap:anywhere;font-weight:700}' +
    '#dl-coupe{font-size:14px;line-height:1.45;margin:-6px 0 14px;color:#5b4a46}' +
    '#dl-ma-taille{display:inline-flex;align-items:center;min-height:40px;margin:0 0 14px;padding:0 15px;border:1px solid var(--dark);border-radius:999px;background:var(--dark);color:var(--beige-txt);font:700 13px Lato,sans-serif;cursor:pointer}' +
    '#prod-detail-box #dl-lien-guide{background:var(--dark)!important;border-color:var(--dark)!important;color:var(--beige-txt)!important}#prod-detail-box #dl-lien-guide svg{stroke:currentColor!important}' +
    '.dl-vignettes button:focus-visible,#dl-ma-taille:focus-visible{outline:2px solid var(--rose);outline-offset:3px}' +
    '#dl-taille-fond{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;padding:14px}#dl-taille-fond.ouvert{display:flex}' +
    '#dl-taille-boite{background:var(--card);border-radius:14px;width:100%;max-width:420px;max-height:90vh;overflow:auto;padding:18px}' +
    '#dl-taille-boite header{all:unset;display:flex;justify-content:space-between;align-items:center;gap:10px}#dl-taille-boite h3{margin:0;font-size:20px}' +
    '#dl-taille-boite p{font-size:13px;color:#5b4a46;margin:8px 0 12px;line-height:1.5}#dl-taille-boite label{display:block;font-size:14px;font-weight:700;margin-bottom:10px}#dl-taille-boite label small{display:block;font-weight:400;color:#6b5a55;font-size:12px}' +
    '#dl-taille-boite .inp{margin:5px 0 0;font-size:16px}#dl-taille-res{margin-top:14px;text-align:center}#dl-taille-res:empty{display:none}' +
    '#dl-taille-res b{display:flex;align-items:center;justify-content:center;min-width:64px;width:max-content;height:64px;padding:0 14px;margin:0 auto 8px;border-radius:999px;background:var(--dark);color:var(--beige-txt);font-size:22px}' +
    '.dl-medias{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}.dl-medias figure{position:relative;margin:0;width:72px;height:92px;border-radius:8px;background:#231F20}.dl-medias img{width:100%;height:100%;object-fit:cover;border-radius:8px;display:block}' +
    '.dl-medias button{position:absolute;top:-8px;right:-8px;width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:var(--rose);color:#fff;font-weight:700;cursor:pointer}.dl-medias figcaption{position:absolute;left:0;right:0;bottom:0;font-size:11px;text-align:center;color:#fff;background:rgba(0,0,0,.6);border-radius:0 0 8px 8px;padding:2px}' +
    '.dl-fichier{position:relative;display:inline-flex!important;align-items:center;justify-content:center;min-height:42px;margin:0 8px 8px 0}.dl-fichier input{position:absolute;inset:0;opacity:0;cursor:pointer;font-size:0}.dl-fichier:focus-within{outline:2px solid var(--rose);outline-offset:2px}';
  document.head.appendChild(st);

  /* ---------- 1. Photos et vidéo sur la fiche ---------- */
  var liste = [], rang = 0, couleurVue = -1;
  function construire() {
    var p = currentProd, d = details(p), c = (p.couleurs || [])[selectedColorIdx], vus = {};
    liste = [validImg((c && c.image) || p.image, PROD_DEF)].concat((Array.isArray(d.photos) ? d.photos : []).map(lienSur).filter(Boolean).map(mediaSite))
      .filter(function (u) { if (vus[u]) return false; vus[u] = 1; return true; }).map(function (u) { return { photo: u }; });
    if (lienSur(d.video)) liste.push({ video: mediaSite(lienSur(d.video)), photo: mediaSite(lienSur(d.apercu)) || liste[0].photo });
  }
  function dessinerVignettes() {
    var g = document.querySelector('.dl-galerie'), v = g && g.querySelector('.dl-vignettes'); if (!g) return;
    g.classList.toggle('multi', liste.length > 1);
    v.style.display = liste.length > 1 ? '' : 'none';
    v.innerHTML = liste.map(function (m, i) {
      return '<button type="button" data-rang="' + i + '" aria-pressed="' + (i === rang) + '" aria-label="' + (m.video ? 'Voir la vidéo' : 'Photo ' + (i + 1)) + '"' + (m.video ? ' class="lire"' : '') + '><img src="' + esc(m.photo) + '" alt="" loading="lazy" decoding="async"></button>';
    }).join('');
  }
  function retirerVideo() { var v = document.querySelector('.dl-scene video'); if (v) { v.pause(); v.remove(); } var p = $('dl-pause'); if (p) p.remove(); }
  function voir(i) {
    var m = liste[i], im = $('detail-img'); if (!m || !im) return;
    rang = i; retirerVideo();
    document.querySelectorAll('.dl-vignettes button').forEach(function (b, k) {
      b.setAttribute('aria-pressed', k === i);
      if (k === i) b.parentNode.scrollTo({ left: b.offsetLeft - b.parentNode.offsetLeft - 80, behavior: 'smooth' });
    });
    if (m.video) {
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.poster = m.photo; v.src = m.video;
      v.setAttribute('aria-label', 'Vidéo : ' + currentProd.nom);
      v.onerror = function () { if (v.isConnected) { voir(0); toast('Vidéo indisponible pour le moment'); } };
      im.parentNode.appendChild(v);
      // Pas de son : un petit bouton pause suffit, les grands boutons du téléphone cachaient la pièce
      var p = document.createElement('button'); p.type = 'button'; p.id = 'dl-pause';
      function etatPause() { p.className = v.paused ? 'arret' : ''; p.setAttribute('aria-label', v.paused ? 'Lire la vidéo' : 'Mettre la vidéo en pause'); }
      function basculer() { if (v.paused) { var l = v.play(); if (l) l.catch(function () {}); } else v.pause(); }
      v.addEventListener('play', etatPause); v.addEventListener('pause', etatPause); p.onclick = basculer; v.onclick = basculer;
      im.parentNode.appendChild(p); etatPause();
      if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { var j = v.play(); if (j) j.catch(function () {}); }
      return;
    }
    var n = new Image(); n.src = m.photo; // la photo change une fois chargée, sur place
    function poser() { if (rang === i && liste[i] === m) im.src = m.photo; }
    if (n.decode) n.decode().then(poser, poser); else poser();
  }
  window.dlPhotos = function () { var p = liste.filter(function (m) { return !m.video; }).map(function (m) { return m.photo; }); return { photos: p, rang: Math.min(rang, p.length - 1) }; }; // utilisés par zoom.js
  window.dlVoirPhoto = voir;
  window.dlPhotosDe = function (p) { var l = details(p).photos; return (Array.isArray(l) ? l : []).map(lienSur).filter(Boolean).map(mediaSite); }; // utilisé par rapide.js
  var COUPES = { petit: 'Cette pièce taille petit : prenez une taille au-dessus de votre taille habituelle.', normal: 'Cette pièce taille normalement : prenez votre taille habituelle.', grand: 'Cette pièce taille grand : prenez une taille en dessous de votre taille habituelle.' };
  window.dlConseilCoupe = function (p) { return /^unique$/i.test(String(p && p.tailles).trim()) ? '' : (COUPES[details(p).coupe] || ''); };
  window.dlFermerTaille = function () { if (!fond || !fond.classList.contains('ouvert')) return false; fermer(); return true; };
  window.dlGalerie = function () { return liste.length > 1; };
  function installer() {
    var im = $('detail-img'); if (!im || !currentProd) return;
    rang = 0; couleurVue = selectedColorIdx; construire();
    if (!im.closest('.dl-galerie')) {
      var g = document.createElement('div'); g.className = 'dl-galerie'; g.innerHTML = '<div class="dl-scene"></div><div class="dl-vignettes"></div>';
      im.parentNode.insertBefore(g, im); g.firstChild.appendChild(im);
      g.lastChild.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) voir(Number(b.dataset.rang)); });
    }
    dessinerVignettes();
    var d = details(currentProd), lignes = [['Mannequin', d.mannequin], ['Matière', d.matiere], ['Longueur', d.longueur]].filter(function (l) { return l[1]; });
    var titre = document.querySelector('#prod-detail-box .prod-detail > div:not(.dl-galerie) h3'), desc = titre && titre.nextElementSibling;
    if (lignes.length && desc && !document.querySelector('.dl-infos')) desc.insertAdjacentHTML('afterend', '<dl class="dl-infos">' + lignes.map(function (l) { return '<div><dt>' + l[0] + '</dt><dd>' + esc(l[1]) + '</dd></div>'; }).join('') + '</dl>');
    var tailles = document.querySelector('#prod-detail-box .size-group');
    if (tailles && !$('dl-ma-taille')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'dl-ma-taille'; b.textContent = 'Quelle est ma taille ?'; b.onclick = ouvrirTaille;
      tailles.insertAdjacentElement('afterend', b);
    }
    var coupe = dlConseilCoupe(currentProd), bt = $('dl-ma-taille');
    if (coupe && bt && !$('dl-coupe')) { var pc = document.createElement('p'); pc.id = 'dl-coupe'; pc.textContent = coupe; bt.insertAdjacentElement('beforebegin', pc); }
    var ast = document.querySelector('.dl-astuce'); if (ast && liste.length > 1) ast.textContent = 'Glissez la photo pour voir les autres';
  }
  var ficheOrig = window.openDetail;
  window.openDetail = function () { ficheOrig.apply(this, arguments); installer(); vue = resume(currentProd); };
  // La fiche s'ouvre avec le catalogue gardé sur le téléphone : si la pièce a changé entre-temps (photos, vidéo, prix…), elle se remet à jour sur place
  var vue = '';
  function resume(p) { return p ? JSON.stringify([p.id, p.nom, p.prix, p.desc, p.image, p.tailles, details(p), (p.couleurs || []).map(function (c) { return [c.nom, c.hex, c.image, Object.keys(c.tailles || {})]; })]) : ''; }
  function actualiserFiche() {
    if (!currentProd || !$('p-detail').classList.contains('active') || (fond && fond.classList.contains('ouvert')) || document.querySelector('#dl-zoom.ouvert')) return;
    var p = prods.find(function (x) { return x.id === currentProd.id; }); if (!p || resume(p) === vue) return;
    var y = window.scrollY, t = selectedSize, c = (currentProd.couleurs || [])[selectedColorIdx];
    openDetail(p.id);
    var i = c ? (p.couleurs || []).findIndex(function (x) { return x.nom === c.nom; }) : -1;
    if (i >= 0 && i !== selectedColorIdx) selectColor(i);
    var b = Array.from(document.querySelectorAll('#prod-detail-box .size-btn')).find(function (x) { return x.textContent.trim() === t; });
    if (b && !b.disabled && t !== selectedSize) b.click();
    window.scrollTo(0, y);
  }
  var renduOrig = window.renderAll;
  window.renderAll = function () { var r = renduOrig.apply(this, arguments); actualiserFiche(); return r; };
  var majOrig = window.updateColorUI;
  window.updateColorUI = function () {
    var im = $('detail-img'), garde = im && im.closest('.dl-galerie') && selectedColorIdx === couleurVue && rang > 0 ? im.src : '';
    majOrig.apply(this, arguments);
    if (!im || !im.closest('.dl-galerie')) return;
    if (garde) { im.src = garde; return; } // changer de taille ne fait pas revenir à la première photo
    if (selectedColorIdx !== couleurVue) { couleurVue = selectedColorIdx; rang = 0; retirerVideo(); construire(); dessinerVignettes(); }
  };
  var x0 = null, y0 = 0, boite = $('prod-detail-box');
  boite.addEventListener('touchstart', function (ev) { x0 = ev.target.id === 'detail-img' && ev.touches.length === 1 && liste.length > 1 ? ev.touches[0].clientX : null; y0 = ev.touches[0].clientY; }, { passive: true });
  boite.addEventListener('touchend', function (ev) {
    if (x0 === null) return;
    var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    voir((rang + (dx < 0 ? 1 : -1) + liste.length) % liste.length);
  }, { passive: true });
  var pd = $('p-detail'); new MutationObserver(function () { if (!pd.classList.contains('active')) { var v = document.querySelector('.dl-scene video'); if (v) v.pause(); } }).observe(pd, { attributes: true, attributeFilter: ['class'] });

  /* ---------- 2. Quelle est ma taille ? (mêmes mesures que le guide des tailles) ---------- */
  var MESURES = [['poitrine', 'Tour de poitrine', 'À l\'endroit le plus fort', 2], ['taille', 'Tour de taille', 'Au creux, au-dessus du nombril', 3], ['hanches', 'Tour de hanches', 'À l\'endroit le plus large', 4]];
  var fond = null, avantFocus = null;
  function utiles() { var g = window.dlGenre ? dlGenre(currentProd) : ''; return MESURES.filter(function (m) { return g === 'bas' ? m[0] !== 'poitrine' : (g === 'haut' || g === 'veste') ? m[0] !== 'hanches' : true; }); }
  function calculer(valeurs) { // la plus grande des tailles demandées par chaque mesure
    var rangs = Object.keys(valeurs).map(function (k) {
      var col = MESURES.find(function (m) { return m[0] === k; })[3], v = valeurs[k];
      var i = dlTableTailles.findIndex(function (l) { return v < Number(l[col].split('–')[1]) || (l === dlTableTailles[dlTableTailles.length - 1] && v <= Number(l[col].split('–')[1])); });
      return i < 0 ? 99 : i;
    });
    var r = Math.max.apply(null, rangs); return r === 99 ? null : dlTableTailles[r];
  }
  function boutonTaille(l) { // S, 36 ou « S/M » : on retrouve la bonne pastille de la fiche
    return Array.from(document.querySelectorAll('#prod-detail-box .size-btn')).find(function (b) {
      return b.textContent.toUpperCase().split(/[\/\-]/).some(function (t) { t = t.trim(); return t === l[0] || t === l[1]; });
    });
  }
  function fermer() { fond.classList.remove('ouvert'); if (avantFocus && avantFocus.isConnected) avantFocus.focus(); }
  function ouvrirTaille() {
    if (!window.dlTableTailles) return;
    if (!fond) {
      fond = document.createElement('div'); fond.id = 'dl-taille-fond'; fond.setAttribute('role', 'dialog'); fond.setAttribute('aria-modal', 'true'); fond.setAttribute('aria-label', 'Quelle est ma taille ?');
      fond.innerHTML = '<div id="dl-taille-boite"></div>'; document.body.appendChild(fond);
      fond.addEventListener('click', function (ev) {
        if (ev.target === fond || ev.target.closest('[data-fermer]')) return fermer();
        if (ev.target.closest('[data-calcul]')) return resultat();
        var c = ev.target.closest('[data-choisir]'); if (c) { var b = boutonTaille(dlTableTailles[Number(c.dataset.choisir)]); if (b && !b.disabled) b.click(); fermer(); toast('Taille ' + (b ? b.textContent.trim() : '') + ' choisie'); }
      });
      fond.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); resultat(); } });
      window.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && fond.classList.contains('ouvert')) { ev.stopImmediatePropagation(); fermer(); } }, true);
    }
    avantFocus = document.activeElement;
    var garde = getDB('dl_mesures', {}) || {};
    $('dl-taille-boite').innerHTML = '<header><h3>Quelle est ma taille ?</h3><button type="button" class="btn" data-fermer="1" aria-label="Fermer" style="padding:8px 12px">✕</button></header>' +
      '<p>Entrez vos mesures en centimètres. Une seule suffit, mais plus il y en a, plus le conseil est juste.</p>' +
      utiles().map(function (m) { return '<label>' + m[1] + '<small>' + m[2] + '</small><input class="inp" type="number" inputmode="decimal" min="50" max="180" data-mesure="' + m[0] + '" placeholder="cm" value="' + (Number(garde[m[0]]) || '') + '"></label>'; }).join('') +
      '<button type="button" class="btn btn-full" data-calcul="1">Voir ma taille</button><div id="dl-taille-res" aria-live="polite"></div>' +
      '<p style="font-size:12px;margin:12px 0 0">Conseil indicatif d\'après notre guide des tailles. Vos mesures restent sur votre téléphone.</p>';
    fond.classList.add('ouvert'); fond.querySelector('[data-fermer]').focus();
  }
  function resultat() {
    var v = {}, faux = false, res = $('dl-taille-res');
    fond.querySelectorAll('[data-mesure]').forEach(function (i) { if (i.value === '') return; var n = Number(String(i.value).replace(',', '.')); if (!(n >= 50 && n <= 180)) faux = true; else v[i.dataset.mesure] = n; });
    if (faux) { res.innerHTML = '<p>Vérifiez vos mesures : elles doivent être en centimètres, entre 50 et 180.</p>'; return; }
    if (!Object.keys(v).length) { res.innerHTML = '<p>Entrez au moins une mesure.</p>'; return; }
    setDB('dl_mesures', Object.assign({}, getDB('dl_mesures', {}), v));
    if (document.activeElement) document.activeElement.blur();
    var l = calculer(v), contact = 'Écrivez-nous à sav@discount-live.fr, on vous conseille.';
    if (!l) { res.innerHTML = '<p>Vos mesures dépassent notre guide des tailles. ' + contact + '</p>'; return; }
    var unique = /^unique$/i.test(selectedSize), k = dlTableTailles.indexOf(l), b = boutonTaille(l), texte;
    if (unique) texte = '<p>Cette pièce est en taille unique, qui va en général du 36 au 42. ' + (k >= 1 && k <= 4 ? 'Elle devrait vous aller.' : 'Elle risque de ne pas vous aller. ' + contact) + '</p>';
    else if (b && !b.disabled) texte = '<button type="button" class="btn btn-full" data-choisir="' + k + '">Choisir cette taille</button>';
    else texte = '<p>Cette taille n\'est pas disponible' + (b && (currentProd.couleurs || []).length > 1 ? ' dans cette couleur. Essayez-en une autre.' : ' pour cette pièce.') + '</p>';
    res.innerHTML = '<p style="margin-bottom:8px">Nous vous conseillons</p><b>' + esc(l[0]) + ' / ' + esc(l[1]) + '</b>' + (!unique && dlConseilCoupe(currentProd) && details(currentProd).coupe !== 'normal' ? '<p>D\'après vos mesures. ' + esc(dlConseilCoupe(currentProd)) + '</p>' : '') + texte;
    res.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- 3. Admin : photos, vidéo et précisions ---------- */
  if (!$('np-img')) return;
  var photos = [], video = '', apercu = '', enCours = 0, MAX = 6, DUREE = 15;
  var zone = document.createElement('div'); zone.className = 'dl-cat-bloc'; zone.id = 'dl-fiche-admin';
  zone.innerHTML = '<h4>📸 Autres photos et petite vidéo</h4><p>Jusqu\'à ' + MAX + ' photos en plus de la photo principale, et une vidéo de ' + DUREE + ' secondes maximum (le son est retiré).</p><div class="dl-medias"></div>' +
    '<label class="btn dl-fichier">Ajouter des photos<input type="file" accept="image/*" multiple data-type="photos" aria-label="Ajouter des photos"></label>' +
    '<label class="btn dl-fichier">Ajouter la vidéo<input type="file" accept="video/*" data-type="video" aria-label="Ajouter la vidéo"></label><p id="dl-envoi" aria-live="polite" style="font-weight:700;margin:0"></p>' +
    '<input type="text" id="np-mannequin" class="inp" maxlength="120" placeholder="Mannequin (ex : 1,72 m, porte du S)"><input type="text" id="np-matiere" class="inp" maxlength="120" placeholder="Matière (ex : 95 % coton, 5 % élasthanne)"><input type="text" id="np-longueur" class="inp" maxlength="120" placeholder="Longueur (ex : 120 cm en taille S)">' +
    '<label for="np-coupe" style="display:block;font-weight:700;font-size:14px;margin:4px 0">Cette pièce taille comment ?</label><select id="np-coupe" class="inp"><option value="">Ne rien afficher</option><option value="petit">Taille petit</option><option value="normal">Taille normalement</option><option value="grand">Taille grand</option></select>';
  $('np-img').insertAdjacentElement('afterend', zone);
  function dessiner() {
    zone.querySelector('.dl-medias').innerHTML = photos.map(function (u, i) { return '<figure><img src="' + esc(u) + '" alt=""><button type="button" data-oter="' + i + '" aria-label="Retirer la photo ' + (i + 1) + '">✕</button></figure>'; }).join('') +
      (video ? '<figure>' + (apercu ? '<img src="' + esc(apercu) + '" alt="">' : '') + '<figcaption>Vidéo</figcaption><button type="button" data-oter="video" aria-label="Retirer la vidéo">✕</button></figure>' : '');
  }
  function etat(t) { $('dl-envoi').textContent = t; }
  function remplir(d) {
    photos = (Array.isArray(d.photos) ? d.photos : []).map(lienSur).filter(Boolean); video = lienSur(d.video); apercu = lienSur(d.apercu);
    ['mannequin', 'matiere', 'longueur'].forEach(function (k) { $('np-' + k).value = d[k] || ''; }); $('np-coupe').value = COUPES[d.coupe] ? d.coupe : ''; etat(''); dessiner();
  }
  window.dlDetailsChoisis = function () { // lu par saveProduct
    var d = {}; if (photos.length) d.photos = photos.slice(); if (video) { d.video = video; if (apercu) d.apercu = apercu; }
    ['mannequin', 'matiere', 'longueur'].forEach(function (k) { var v = $('np-' + k).value.trim(); if (v) d[k] = v; });
    if ($('np-coupe').value) d.coupe = $('np-coupe').value;
    return d;
  };
  zone.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-oter]'); if (!b) return;
    if (b.dataset.oter === 'video') { video = ''; apercu = ''; } else photos.splice(Number(b.dataset.oter), 1);
    dessiner();
  });
  zone.addEventListener('change', async function (ev) {
    var i = ev.target; if (i.type !== 'file') return;
    var fichiers = Array.from(i.files || []), type = i.dataset.type; i.value = ''; if (!fichiers.length) return;
    enCours++;
    try { if (type === 'photos') await ajouterPhotos(fichiers); else await ajouterVideo(fichiers[0]); }
    catch (e) { console.warn('Média :', e); etat(''); toast(e && e.clair ? e.message : 'Fichier non envoyé. Vérifiez votre connexion et réessayez.'); }
    finally { enCours--; }
  });
  function erreur(t) { var e = new Error(t); e.clair = true; return e; }
  async function ajouterPhotos(fichiers) {
    var place = MAX - photos.length; if (place <= 0) throw erreur('Maximum ' + MAX + ' photos en plus');
    for (var k = 0; k < Math.min(place, fichiers.length); k++) {
      etat('Envoi de la photo ' + (k + 1) + ' sur ' + Math.min(place, fichiers.length) + '…');
      var u = await dlEnvoyerPhoto(fichiers[k]); if (!lienSur(u)) throw erreur('Photo non envoyée : reconnectez-vous à l\'admin');
      photos.push(u); dessiner();
    }
    etat(''); if (fichiers.length > place) toast('Maximum ' + MAX + ' photos en plus : les autres n\'ont pas été ajoutées');
  }
  // La vidéo du téléphone est réduite ici (720 px, sans son, 15 s) pour s'ouvrir vite chez la cliente
  function attendre(el, evt) { return new Promise(function (ok, ko) { el.addEventListener(evt, ok, { once: true }); el.addEventListener('error', function () { ko(erreur('Vidéo illisible sur cet appareil')); }, { once: true }); setTimeout(function () { ko(erreur('La vidéo met trop de temps à s\'ouvrir')); }, 20000); }); }
  async function reduireVideo(f) {
    var v = document.createElement('video'), url = URL.createObjectURL(f), arret = null;
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.appendChild(v);
    try {
      var pret = attendre(v, 'loadeddata'); v.src = url; v.load(); await pret;
      var ech = Math.min(1, 720 / Math.min(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * ech / 2) * 2, h = Math.round(v.videoHeight * ech / 2) * 2;
      if (!w || !h) throw erreur('Vidéo illisible sur cet appareil');
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d');
      var type = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported(t); });
      if (!type || !cv.captureStream) throw erreur('Cet appareil ne sait pas préparer la vidéo. Essayez avec Chrome ou Safari à jour.');
      var duree = Math.min(DUREE, isFinite(v.duration) ? v.duration : DUREE), morceaux = [];
      await v.play(); cx.drawImage(v, 0, 0, w, h);
      var rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 1800000 });
      rec.ondataavailable = function (e) { if (e.data && e.data.size) morceaux.push(e.data); };
      var fini = new Promise(function (ok, ko) { rec.onstop = ok; rec.onerror = function () { ko(erreur('La vidéo n\'a pas pu être préparée')); }; }), vignette = null;
      arret = function () { if (rec.state !== 'inactive') rec.stop(); };
      rec.start(500);
      var debut = Date.now();
      (function image() {
        if (rec.state === 'inactive') return;
        cx.drawImage(v, 0, 0, w, h);
        if (!vignette && v.currentTime > .3) { vignette = document.createElement('canvas'); vignette.width = w; vignette.height = h; vignette.getContext('2d').drawImage(cv, 0, 0); }
        etat('Préparation de la vidéo : ' + Math.min(99, Math.round(v.currentTime / duree * 100)) + ' %. Gardez cette page ouverte.');
        if (v.ended || v.currentTime >= duree || Date.now() - debut > 60000) { arret(); return; }
        requestAnimationFrame(image);
      })();
      await fini;
      var base = type.split(';')[0], blob = new Blob(morceaux, { type: base });
      if (blob.size < 2000) throw erreur('La vidéo n\'a pas pu être préparée. Gardez la page ouverte pendant l\'envoi.');
      var im = await new Promise(function (ok) { (vignette || cv).toBlob(ok, 'image/jpeg', .82); });
      return { blob: blob, ext: base === 'video/mp4' ? 'mp4' : 'webm', apercu: im };
    } finally { if (arret) arret(); v.pause(); v.removeAttribute('src'); v.remove(); URL.revokeObjectURL(url); }
  }
  async function ajouterVideo(f) {
    if (!sb || !sb.storage) throw erreur('Connexion impossible');
    etat('Ouverture de la vidéo…');
    var r = await reduireVideo(f), base = new Date().toISOString().slice(0, 7) + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    etat('Envoi de la vidéo (' + (r.blob.size / 1048576).toFixed(1).replace('.', ',') + ' Mo)…');
    var a = await sb.storage.from('videos').upload(base + '.' + r.ext, r.blob, { contentType: r.blob.type, cacheControl: '31536000' });
    if (a.error) throw erreur('Vidéo non envoyée : reconnectez-vous à l\'admin');
    var b = await sb.storage.from('photos').upload(base + '-video.jpg', r.apercu, { contentType: 'image/jpeg', cacheControl: '31536000' });
    video = sb.storage.from('videos').getPublicUrl(base + '.' + r.ext).data.publicUrl;
    apercu = b.error ? '' : sb.storage.from('photos').getPublicUrl(base + '-video.jpg').data.publicUrl;
    etat(''); dessiner(); toast('Vidéo ajoutée. Touchez « Enregistrer » pour la mettre en ligne.');
  }
  window.dlDetailsVider = function () { remplir({}); };
  var editOrig = window.editProd;
  window.editProd = function (i) { var r = editOrig.apply(this, arguments); remplir(details(prods[i])); return r; };
  var saveOrig = window.saveProduct;
  window.saveProduct = async function () {
    if (enCours || window.dlEnvois) { toast('Attendez la fin de l\'envoi des photos ou de la vidéo'); return false; }
    var r = await saveOrig.apply(this, arguments); if (r !== false && editProdIndex < 0 && !$('np-name').value) remplir({}); return r;
  };

  /* ---------- 4. Admin : prévenir si les quantités par taille manquent ---------- */
  function demander(texte) {
    return new Promise(function (ok) {
      var d = document.createElement('div'); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'dl-alerte-t');
      d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px';
      d.innerHTML = '<div class="box" style="max-width:380px;width:100%;margin:0"><h3 id="dl-alerte-t" style="margin:0 0 8px">Il manque les tailles</h3><p style="font-size:15px;line-height:1.5;margin:0 0 16px">' + esc(texte) + '</p>' +
        '<button type="button" class="btn" data-r="1" style="width:100%;min-height:46px">Compléter les tailles</button><button type="button" class="btn" data-r="" style="width:100%;min-height:46px;margin-top:8px;background:transparent;color:var(--dark)">Enregistrer quand même</button></div>';
      d.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (!b) return; d.remove(); ok(!!b.dataset.r); });
      document.body.appendChild(d); dlModale(d, function () { d.remove(); ok(true); });
    });
  }
  function manqueTailles() {
    var tailles = adminSizes(), cols = readColorRows();
    if (!$('np-name').value.trim() || !Number($('np-price').value)) return ''; // le message habituel s'en charge
    if (tailles.length === 1) return '';
    if (!cols.length) return Number($('np-stock').value) > 0 ? 'Sans couleur, le site connaît seulement le total\u00a0: il peut vendre un M alors qu\'il ne reste que du S. Ajoutez au moins une couleur, puis la quantité de chaque taille.' : '';
    var sans = cols.filter(function (c) { return !c.tailles && c.stock > 0; }).map(function (c) { return c.nom || 'sans nom'; });
    return sans.length ? 'Pour ' + sans.join(', ') + ', vous avez mis le total mais pas la quantité de chaque taille. Le site peut vendre une taille que vous n\'avez plus.' : '';
  }
  var saveFinal = window.saveProduct, demandeOuverte = false;
  window.saveProduct = async function () {
    if (demandeOuverte) return false;
    var m = manqueTailles();
    if (m) {
      demandeOuverte = true; var completer = await demander(m); demandeOuverte = false;
      if (completer) {
        if (!adminSizes().length) { $('np-sizes').value = 'S,M,L'; refreshColorSizes(); }
        if (!document.querySelector('#np-colors .color-row')) addColorRow();
        else document.querySelectorAll('#np-colors .color-row').forEach(function (r) { if (!r.querySelector('.cr-sz-q')) refreshColorSizes(); });
        var ls = Array.from(document.querySelectorAll('#np-colors .color-row')), l = ls.find(function (r) { return !Array.from(r.querySelectorAll('.cr-sz-q')).some(function (i) { return i.value !== ''; }); }) || ls[0], c = l && (l.querySelector('.cr-name').value ? l.querySelector('.cr-sz-q') : l.querySelector('.cr-name'));
        if (l) l.scrollIntoView({ block: 'center' }); if (c) c.focus();
        return false;
      }
    }
    normaliserTailles(); return saveFinal.apply(this, arguments);
  };
  var saveVerrou = window.saveProduct, enregistre = false; // un double appui ne crée pas deux pièces
  window.saveProduct = async function () {
    if (enregistre || demandeOuverte) return false;
    enregistre = true; var b = document.querySelector('button[onclick^="saveProduct"]'), t = b && b.textContent;
    if (b) { b.disabled = true; b.textContent = 'Enregistrement…'; }
    try { return await saveVerrou.apply(this, arguments); }
    catch (er) { toast('Connexion interrompue : vérifiez la liste avant de recommencer'); return false; }
    finally { enregistre = false; if (b) { b.disabled = false; b.textContent = t; } }
  };
})();

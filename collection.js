/* =====================================================================
   DISCOUNT LIVE — collection vivante : filtres, couleurs à toucher sur les
   cartes, « Vu récemment », partage, étiquette « Vu en live ».
   À charger après plus.js et categories.js. Pour tout couper : supprimer la ligne dans index.html.
   ===================================================================== */
(function () {
  if (window.dlCollection || !window.dlPlus || !window.dlCategories) return;
  window.dlCollection = true;
  var calme = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(id) { return document.getElementById(id); }
  function trouver(id) { return prods.find(function (p) { return p.id === id; }); }
  function simple(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  function ajoute(nom, suite) { var o = window[nom]; if (typeof o === 'function') window[nom] = function () { var r = o.apply(this, arguments); suite.apply(this, arguments); return r; }; }

  var st = document.createElement('style');
  st.textContent =
    '#dl-filtres{margin:0 0 6px}#dl-filtres .inp{margin:0 0 10px;border-radius:12px;padding:13px 16px}' +
    '#dl-f-carte{background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 4px 14px rgba(22,22,22,.04);overflow:hidden}' +
    '#dl-f-tetes{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}' +
    '#dl-f-tetes button{position:relative;min-width:0;min-height:62px;padding:10px 26px 10px 14px;border:0;border-left:1px solid var(--border);background:none;color:var(--dark);font-family:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent' + (calme ? '' : ';transition:background .2s') + '}' +
    '#dl-f-tetes button:first-child{border-left:0}#dl-f-tetes button[aria-expanded=true]{background:#fdf9f8}' +
    '#dl-f-tetes small{display:block;font-size:12px;line-height:1.3;color:#6b5a55}' +
    '#dl-f-tetes b{display:flex;align-items:center;gap:6px;font-size:14px;line-height:1.4}#dl-f-tetes b span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#dl-f-tetes b i{flex:none;width:12px;height:12px;border-radius:50%;box-shadow:0 0 0 1px #cfc6bf}' +
    '#dl-f-tetes button.mis b{color:var(--rose)}' +
    '#dl-f-tetes button::before,#dl-f-tetes button::after{content:"";position:absolute;right:12px;top:50%;width:11px;height:1.5px;background:var(--dark)' + (calme ? '' : ';transition:transform .25s') + '}' +
    '#dl-f-tetes button::after{transform:rotate(90deg)}#dl-f-tetes button[aria-expanded=true]::after{transform:rotate(0)}' +
    '.dl-pli{display:grid;grid-template-rows:0fr;visibility:hidden' + (calme ? '' : ';transition:grid-template-rows .3s cubic-bezier(.22,.8,.3,1),visibility .3s') + '}.dl-pli.ouvert{grid-template-rows:1fr;visibility:visible}' +
    '.dl-pli>div{min-height:0;overflow:hidden;background:#fdf9f8}.dl-rang{display:flex;flex-wrap:wrap;gap:8px;padding:16px 14px;border-top:1px solid var(--border)}' +
    '.dl-rang button{min-width:46px;height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--dark);font:700 13px Lato,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.dl-rang button[aria-pressed=true]{background:var(--dark);border-color:var(--dark);color:var(--beige-txt)}' +
    '#dl-f-ton{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:12px 4px}' +
    '.dl-rang button.ton{width:auto;min-width:0;height:auto;padding:4px 0;border:0;border-radius:8px;background:none;color:var(--dark);font-weight:400;display:flex;flex-direction:column;align-items:center;gap:7px}' +
    '.dl-rang button.ton i{width:34px;height:34px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #cfc6bf}.dl-rang button.ton[aria-pressed=true]{font-weight:700}.dl-rang button.ton[aria-pressed=true] i{box-shadow:0 0 0 2px var(--dark)}' +
    '#dl-f-tetes button:focus-visible{outline:2px solid var(--rose);outline-offset:-3px;border-radius:12px}.dl-rang button:focus-visible,.card-swatches i:focus-visible,#dl-partager:focus-visible{outline:2px solid var(--rose);outline-offset:2px}' +
    '#dl-effacer{background:none;border:0;font:700 13px Lato,sans-serif;color:var(--rose);text-decoration:underline;padding:8px 0;cursor:pointer}#dl-effacer[hidden]{display:none}' +
    '.card-swatches.dl-choix-ton{gap:10px;margin:9px 0 2px 2px}.card-swatches.dl-choix-ton i{position:relative;width:24px;height:24px;border-radius:6px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.card-swatches.dl-choix-ton i::after{content:"";position:absolute;inset:-9px -5px}.card-swatches.dl-choix-ton i.on{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--dark)}' +
    '#dl-partager{margin:0 0 6px}#dl-partager svg{width:18px;height:18px}' +
    '.card{-webkit-tap-highlight-color:transparent}' +
    '.dl-vide{grid-column:1/-1;text-align:center;font-size:14px;color:#5b4a46;padding:26px 10px}';
  document.head.appendChild(st);

  /* ---------- 1. Couleurs à toucher sur les cartes : la photo change sans ouvrir la fiche ---------- */
  var choix = {}; // couleur choisie pour chaque pièce
  var carteOrig = window.cardHTML;
  window.cardHTML = function (p, filtre) {
    var cols = p.couleurs || [], k = typeof filtre === 'string' && filtre ? cols.findIndex(function (c) { return famille(c.nom) === filtre; }) : -1;
    if (k < 0) k = choix[p.id] == null ? -1 : choix[p.id];
    var t = document.createElement('template');
    t.innerHTML = carteOrig(k >= 0 && cols[k] && cols[k].image ? Object.assign({}, p, { image: cols[k].image }) : p);
    var z = t.content.querySelector('.card-swatches');
    if (z && cols.length > 1) {
      z.classList.add('dl-choix-ton');
      Array.from(z.children).forEach(function (i, n) { i.setAttribute('role', 'button'); i.tabIndex = 0; i.setAttribute('aria-label', 'Voir en ' + cols[n].nom); i.dataset.n = n; i.classList.toggle('on', n === k); });
    }
    return t.innerHTML;
  };
  function changerTon(i) {
    var carte = i.closest('.card'), id = carte.querySelector('.dl-coeur').dataset.id, p = trouver(id), n = Number(i.dataset.n), c = p && p.couleurs[n]; if (!c) return;
    choix[id] = n;
    document.querySelectorAll('.card').forEach(function (k) { // la même pièce peut être sur l'accueil et dans la collection
      var h = k.querySelector('.dl-coeur'); if (!h || h.dataset.id !== id) return;
      k.querySelectorAll('.card-swatches i').forEach(function (x, m) { x.classList.toggle('on', m === n); });
      var im = k.querySelector('.card-img img'), u = validImg(c.image || p.image, PROD_DEF), neuve = new Image();
      function poser() { if (choix[id] === n) im.src = u; } // l'ancienne photo reste tant que la nouvelle n'est pas prête
      neuve.src = u; if (neuve.decode) neuve.decode().then(poser, poser); else poser();
    });
  }
  document.addEventListener('click', function (ev) { var i = ev.target.closest && ev.target.closest('.dl-choix-ton i'); if (i) { ev.stopPropagation(); changerTon(i); } }, true);
  document.addEventListener('keydown', function (ev) { var i = ev.target.closest && ev.target.closest('.dl-choix-ton i'); if (i && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); changerTon(i); } });

  /* ---------- 2. Filtres de la collection ---------- */
  var f = { mot: '', genre: '', taille: '', ton: '' };
  function famille(nom) { return simple(nom).split(/[\s-]+/)[0]; } // « Bleu nuit » et « Bleu ciel » : bleu
  function tailles(p, ton) { // tailles qui restent, dans la couleur choisie s'il y en a une
    var liste = String(p.tailles || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean), cols = (p.couleurs || []).filter(function (c) { return !ton || famille(c.nom) === ton; });
    if (!(p.couleurs || []).length) return Number(p.stock) > 0 ? liste : [];
    return liste.filter(function (t) { return cols.some(function (c) { return stockTaille(c, t) > 0; }); });
  }
  function dansCat(p, id) { return dlCatsDe(p).some(function (c) { return String(c.id) === id; }); }
  function garde(p) {
    if (f.genre && !dansCat(p, f.genre)) return false;
    if (f.ton && !(p.couleurs || []).some(function (c) { return famille(c.nom) === f.ton; })) return false;
    if (f.taille && !tailles(p, f.ton).some(function (t) { return t.toUpperCase() === f.taille; })) return false;
    var texte = simple([p.nom, p.desc, (p.couleurs || []).map(function (c) { return c.nom; }).join(' ')].join(' '));
    return simple(f.mot).split(/\s+/).every(function (m) { return texte.indexOf(m) >= 0; });
  }
  var zone = document.createElement('div'); zone.id = 'dl-filtres';
  zone.innerHTML = '<input type="search" id="dl-chercher" class="inp" placeholder="Rechercher une pièce, une couleur…" aria-label="Rechercher une pièce" autocomplete="off">' +
    '<div id="dl-f-carte"><div id="dl-f-tetes"></div>' + [['genre', 'Catégorie'], ['taille', 'Taille'], ['ton', 'Couleur']].map(function (x) {
      return '<div class="dl-pli" id="dl-pli-' + x[0] + '"><div><div class="dl-rang" id="dl-f-' + x[0] + '" role="group" aria-label="' + x[1] + '"></div></div></div>'; }).join('') + '</div>' +
    '<button type="button" id="dl-effacer" hidden>Tout effacer</button>';
  $('shop-grid').insertAdjacentElement('beforebegin', zone);
  var ouvert = ''; // un seul filtre déplié à la fois
  function bouton(cle, val, texte, ton) {
    return '<button type="button" data-cle="' + cle + '" data-val="' + esc(val) + '" aria-pressed="' + (f[cle] === val) + '"' + (ton ? ' class="ton"><i style="background:' + esc(ton) + '"></i>' : '>') + esc(texte) + '</button>';
  }
  function poser(id, code) { var z = $(id); if (z._code !== code) { z._code = code; z.innerHTML = code; } }
  function capitale(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function deplier(cle) {
    ouvert = cle;
    document.querySelectorAll('.dl-pli').forEach(function (p) { p.classList.toggle('ouvert', p.id === 'dl-pli-' + cle); });
    document.querySelectorAll('#dl-f-tetes button').forEach(function (b) { b.setAttribute('aria-expanded', b.dataset.pli === cle); });
  }
  function dessinerFiltres() {
    var genres = dlCategories().filter(function (c) { return prods.some(function (p) { return dansCat(p, String(c.id)); }); }), nomCat = '';
    if (f.genre && !genres.some(function (c) { if (String(c.id) !== f.genre) return false; nomCat = c.nom; return true; })) f.genre = ''; // catégorie supprimée entre-temps
    var t = {}; prods.forEach(function (p) { tailles(p).forEach(function (x) { if (!/^unique$/i.test(x)) t[x.toUpperCase()] = 1; }); }); t = trierTailles(Object.keys(t));
    var c = {}; prods.forEach(function (p) { (p.couleurs || []).forEach(function (x) { var k = famille(x.nom); if (k && !c[k]) c[k] = { hex: x.hex || '#ccc', nom: capitale(String(x.nom).trim().split(/[\s-]+/)[0]) }; }); });
    poser('dl-f-genre', bouton('genre', '', 'Toutes') + genres.map(function (c) { return bouton('genre', String(c.id), c.nom); }).join(''));
    poser('dl-f-taille', bouton('taille', '', 'Toutes') + t.map(function (x) { return bouton('taille', x, x); }).join(''));
    poser('dl-f-ton', Object.keys(c).map(function (k) { return bouton('ton', k, c[k].nom, c[k].hex); }).join(''));
    var tete = function (cle, nom, valeur, utile, point) { // titre + choix en cours ; caché s'il n'y a rien à choisir
      return utile ? '<button type="button" data-pli="' + cle + '" aria-controls="dl-pli-' + cle + '" aria-expanded="' + (ouvert === cle) + '"' + (f[cle] ? ' class="mis"' : '') + '><small>' + nom + '</small><b>' + (point ? '<i style="background:' + esc(point) + '"></i>' : '') + '<span>' + esc(valeur) + '</span></b></button>' : '';
    };
    poser('dl-f-tetes', tete('genre', 'Catégorie', f.genre ? nomCat.split(' et ')[0] : 'Toutes', genres.length > 1 || f.genre) + tete('taille', 'Taille', f.taille || 'Toutes', t.length > 1 || f.taille) +
      tete('ton', 'Couleur', f.ton ? (c[f.ton] ? c[f.ton].nom : capitale(f.ton)) : 'Toutes', Object.keys(c).length > 1 || f.ton, f.ton && c[f.ton] && c[f.ton].hex));
    $('dl-f-carte').style.display = $('dl-f-tetes').children.length ? '' : 'none';
    $('dl-effacer').hidden = !(f.mot || f.genre || f.taille || f.ton);
  }
  function filtrer() {
    if (!prods.length) return;
    dessinerFiltres();
    $('shop-grid').innerHTML = prods.filter(garde).map(function (p) { return cardHTML(p, f.ton); }).join('') || '<p class="dl-vide">Aucune pièce avec ces choix pour le moment.</p>';
  }
  zone.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.pli) { deplier(ouvert === b.dataset.pli ? '' : b.dataset.pli); return; }
    if (b.id === 'dl-effacer') { f = { mot: '', genre: '', taille: '', ton: '' }; $('dl-chercher').value = ''; deplier(''); filtrer(); return; }
    var cle = b.dataset.cle, val = b.dataset.val;
    f[cle] = f[cle] === val ? '' : val; filtrer(); // toucher une 2e fois enlève le filtre
    setTimeout(function () { // on laisse voir le choix, puis le volet se referme
      if (ouvert !== cle) return;
      deplier(''); var h = document.querySelector('#dl-f-tetes [data-pli="' + cle + '"]'); if (h) h.focus({ preventScroll: true });
    }, calme ? 0 : 260);
  });
  document.addEventListener('click', function (ev) { if (ouvert && ev.isTrusted && ev.target.isConnected && !$('dl-f-carte').contains(ev.target)) deplier(''); });
  window.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && ouvert) { ev.stopImmediatePropagation(); deplier(''); } }, true);
  $('dl-chercher').addEventListener('input', function () { f.mot = this.value; filtrer(); });

  /* ---------- 3. « Vu récemment » sur l'accueil (gardé sur le téléphone) ---------- */
  var vus = getDB('dl_vus', []); if (!Array.isArray(vus)) vus = [];
  var bloc = document.createElement('div'); bloc.id = 'dl-vus'; bloc.className = 'dl-look';
  $('live-list').insertAdjacentElement('afterend', bloc);
  bloc.addEventListener('click', function (ev) { var b = ev.target.closest('button[data-id]'); if (b) openDetail(b.dataset.id); });
  function majVus() {
    var l = vus.map(trouver).filter(Boolean).slice(0, 3), code = l.length < 2 ? '' : '<h3>Vu récemment</h3><div>' + l.map(function (p) {
      var c = p.couleurs || [];
      return '<button type="button" data-id="' + esc(p.id) + '"><img src="' + esc(validImg(p.image || (c[0] && c[0].image), PROD_DEF)) + '" alt="" loading="lazy" decoding="async"><span>' + esc(p.nom) + '</span><b>' + prixFR(p.prix) + '</b></button>';
    }).join('') + '</div>';
    if (bloc._code !== code) { bloc._code = code; bloc.innerHTML = code; }
    bloc.style.display = code ? '' : 'none';
  }

  /* ---------- 4. Envoyer à une copine ---------- */
  function partager() {
    var p = currentProd, url = 'https://discount-live.fr/?produit=' + encodeURIComponent(p.id), texte = 'Regarde cette pièce : ' + p.nom + ', ' + prixFR(p.prix);
    function copier() { return navigator.clipboard.writeText(url).then(function () { toast('Lien copié : collez-le dans un message'); }); }
    if (navigator.share) navigator.share({ title: p.nom, text: texte, url: url }).catch(function (e) { if (e && e.name !== 'AbortError') copier().catch(function () {}); });
    else if (navigator.clipboard) copier().catch(function () { toast('Partage impossible sur cet appareil'); });
  }

  /* ---------- Branchements ---------- */
  ajoute('openDetail', function (id) {
    if (!currentProd || currentProd.id !== id) return;
    var n = choix[id] != null ? choix[id] : (f.ton && document.activeElement ? (currentProd.couleurs || []).findIndex(function (c) { return famille(c.nom) === f.ton; }) : -1), c = (currentProd.couleurs || [])[n];
    if (c && Number(c.stock) > 0 && n !== selectedColorIdx) selectColor(n); // la fiche s'ouvre dans la couleur choisie sur la carte
    if (f.taille) { var b = Array.from(document.querySelectorAll('#prod-detail-box .size-btn')).find(function (x) { return x.textContent.trim().toUpperCase() === f.taille && !x.disabled; }); if (b) b.click(); }
    vus = [id].concat(vus.filter(function (x) { return x !== id; })).slice(0, 12); setDB('dl_vus', vus); majVus();
    var ancre = $('dl-restant') || document.querySelector('#prod-detail-box .size-group');
    if (ancre && !$('dl-partager')) {
      var b2 = document.createElement('button'); b2.type = 'button'; b2.id = 'dl-partager'; b2.className = 'btn btn-full'; b2.onclick = partager;
      b2.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>Envoyer à une copine';
      ancre.insertAdjacentElement('afterend', b2);
    }
  });
  ajoute('renderAll', function () { filtrer(); majVus(); });
  var direct = !!window.dlEnDirect;
  ajoute('dlMajBoutonLive', function () { if (!!window.dlEnDirect !== direct) { direct = !!window.dlEnDirect; renderAll(); } });
  renderAll();
})();

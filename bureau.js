/* DISCOUNT LIVE — back-office rangé : onglets toujours visibles, une seule place pour chaque chose,
   un seul gros bouton par commande. Ce fichier déplace les blocs existants, il ne les remplace pas. */
(function () {
  var dash = document.getElementById('a-dash'), page = document.getElementById('p-admin');
  if (!dash || !page) return;
  function $(id) { return document.getElementById(id); }
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function norme(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function euro(n) { return Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICO = {
    accueil: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    live: '<rect x="2" y="6" width="13" height="12" rx="2"/><path d="M15 10l7-4v12l-7-4z"/>',
    commandes: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/>',
    produits: '<path d="M8 3L2 7l3 4 2-1v11h10V10l2 1 3-4-6-4a4 4 0 0 1-8 0z"/>',
    clientes: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    chiffres: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
  };
  var ONGLETS = [['accueil', 'Accueil', 't-accueil'], ['live', 'Live', 't-codes'], ['commandes', 'Commandes', 't-orders'], ['produits', 'Produits', 't-prods'], ['clientes', 'Clientes', 't-clientes'], ['chiffres', 'Chiffres', 't-stats']];
  var REGLAGES = ['reglages', 'Réglages', 't-apparence'];

  var st = document.createElement('style');
  st.textContent = [
    'body.bo-on>.banner,body.bo-on>header,body.bo-on>footer,body.bo-on .seo-faq,body.bo-on .seo-about,body.bo-on .dl-appli-haut,body.bo-on #p-admin>.btn-back,body.bo-on #dl-avis,body.bo-on #dl-news{display:none!important}',
    'body.bo-on #p-admin{padding-top:0!important}',
    'body.bo-on #a-dash{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0 auto!important;max-width:1100px}',
    '#p-admin .adm-tabs{display:none!important}',
    '#bo-tete{position:sticky;top:0;z-index:90;margin:0 -14px 14px;padding:8px 8px 0;background:rgba(243,231,227,.92);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}',
    '#bo-tete .l1{display:flex;align-items:center;gap:6px;padding:0 4px}',
    '#bo-tete .l1 b{flex:1;font-family:"Playfair Display",serif;font-size:18px;color:#161616;white-space:nowrap}',
    '#bo-tete button{font:inherit;background:none;border:0;color:#161616;cursor:pointer}',
    '#bo-tete .ic{width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:10px}',
    '#bo-tete .ic svg{width:22px;height:22px}#bo-tete .ic[aria-current=page]{background:#161616;color:#faf2ef}',
    '#bo-direct{display:flex;align-items:center;gap:6px;height:34px;padding:0 12px!important;border:1px solid var(--border)!important;border-radius:99px;font-size:12px!important;font-weight:700!important;background:#fff!important}',
    '#bo-direct i{width:8px;height:8px;border-radius:50%;background:#8a8a8a}#bo-direct.on{background:#e53935!important;color:#fff!important;border-color:#e53935!important}#bo-direct.on i{background:#fff}',
    '#bo-nav{display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}',
    '#bo-nav button{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;min-height:54px;padding:7px 0 8px;font-size:11px;font-weight:600;color:#6b5a55;border-bottom:3px solid transparent}',
    '#bo-nav svg{width:22px;height:22px}#bo-nav button[aria-current=page]{color:#161616;border-bottom-color:var(--rose)}',
    '#bo-nav em{position:absolute;top:2px;left:calc(50% + 5px);min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:99px;background:var(--rose);color:#fff;font-size:10.5px;font-style:normal;line-height:17px;text-align:center}',
    '#p-admin .bo-vue{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important}',
    '.bo-carte,#p-admin .bo-vue>.box,#p-admin #dl-mode-live-zone{background:#fff!important;border:1px solid #EAE3DA!important;border-radius:16px!important;padding:16px!important;margin:0 0 12px!important;box-shadow:none!important;color:#161616}',
    '#p-admin .bo-vue h3,.bo-carte h3{font-size:17px!important}',
    '.bo-h{font-family:"Playfair Display",serif;font-size:21px;margin:4px 2px 12px;color:#161616}',
    '.bo-faire{padding:0!important;overflow:hidden}.bo-faire button{width:100%;display:flex;align-items:center;gap:14px;min-height:62px;padding:10px 16px;background:none;border:0;border-top:1px solid #F0EAE1;font:inherit;font-size:15px;text-align:left;color:#161616;cursor:pointer}.bo-faire button:first-child{border-top:0}',
    '.bo-faire .n{flex:none;min-width:38px;height:38px;padding:0 6px;box-sizing:border-box;border-radius:10px;background:#f6e3e6;color:#7a2e3b;font-size:18px;font-weight:700;display:flex;align-items:center;justify-content:center}.bo-faire .zero .n{background:#eef3ea;color:#2f6b34}.bo-faire .zero{color:#6b6460}',
    '.bo-faire span.t{flex:1}.bo-faire small{display:block;font-size:12.5px;color:#6b6460;margin-top:1px}.bo-faire svg{width:18px;height:18px;color:#a58f88;flex:none}',
    '#p-admin #dl-hero-cards{display:grid!important;grid-template-columns:1fr 1fr!important;gap:10px!important;margin:0 0 12px!important}#p-admin #dl-hero-cards .dl-hero-card{margin:0!important}',
    '.bo-filtres{display:flex;gap:8px;overflow-x:auto;margin:0 -14px 12px;padding:0 14px;scrollbar-width:none}.bo-filtres::-webkit-scrollbar{display:none}',
    '.bo-filtres button{flex:none;min-height:42px;padding:0 15px;border-radius:99px;border:1px solid #E5DFD5;background:#fff;font:inherit;font-size:13.5px;font-weight:600;color:#161616;cursor:pointer}.bo-filtres button[aria-pressed=true]{background:#161616;color:#faf2ef;border-color:#161616}',
    '#bo-orders{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));align-items:start}#bo-orders .bo-carte{margin:0!important}',
    '.bo-l{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.bo-l strong{font-size:16.5px}.bo-meta{font-size:13px;color:#6b6460;margin:3px 0 9px}',
    '.bo-puce{display:inline-block;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700}',
    '.bo-art{font-size:14.5px;line-height:1.45;margin:9px 0 0}',
    '.bo-go{width:100%;min-height:50px;margin-top:13px;border:0;border-radius:10px;background:#161616;color:#faf2ef;font:inherit;font-size:15px;font-weight:700;cursor:pointer}',
    '.bo-carte details{margin-top:4px}.bo-carte summary{list-style:none;min-height:44px;display:flex;align-items:center;justify-content:center;font-size:13.5px;font-weight:600;color:#6b5a55;cursor:pointer}.bo-carte summary::-webkit-details-marker{display:none}',
    '.bo-det{border-top:1px solid #F0EAE1;padding-top:12px;font-size:13.5px;line-height:1.55}.bo-det .duo{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}',
    '.bo-sec{min-height:46px;padding:0 8px;border:1px solid #d9cec7;border-radius:10px;background:#fff;color:#161616;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}.bo-stop{width:100%;margin-top:20px;color:#b3261e;border-color:#e7b9b5}',
    '.bo-lab{display:block;font-size:13px;font-weight:600;color:#4c413d;margin:12px 0 -2px}',
    '.bo-tete-prod{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.bo-tete-prod .bo-h{margin:0 2px}.bo-tete-prod .bo-go{width:auto;margin:0;padding:0 18px;min-height:46px}',
    '#bo-form[hidden]{display:none!important}',
    '#p-admin #a-prods>.row{display:flex!important;align-items:center;gap:12px;flex-wrap:wrap}#p-admin #a-prods .bo-ph{width:52px;height:64px;border-radius:8px;object-fit:cover;flex:none;background:#eee4df}#p-admin #a-prods>.row>span{min-width:130px}#p-admin #a-prods>.row button{min-height:40px}',
    '#bo-promo hr{display:none}#t-apparence>.btn{margin:0 0 10px!important}',
    '#p-admin #a-codes-list .row button{min-width:42px;min-height:42px}',
    '#p-admin .bo-vue button.btn{min-height:44px}',
    '@media(min-width:900px){#bo-nav button{flex-direction:row;justify-content:center;font-size:14px;gap:8px}#bo-nav em{position:static}#t-codes.active,#t-clientes.active{display:grid!important;grid-template-columns:1fr 1fr;gap:12px;align-items:start}#t-clientes .bo-h{grid-column:1/-1}}'
  ].join('');
  document.head.appendChild(st);

  /* ---------- En-tête et onglets ---------- */
  function bouton(o) { return '<button type="button" data-o="' + o[0] + '">' + svg(ICO[o[0]]) + '<span>' + o[1] + '</span></button>'; }
  var tete = document.createElement('div'); tete.id = 'bo-tete';
  tete.innerHTML = '<div class="l1"><button type="button" class="ic" id="bo-sortir" aria-label="Retour à la boutique">' + svg('<path d="M15 5l-7 7 7 7"/>') + '</button><b>Ma boutique</b>' +
    '<button type="button" id="bo-direct"><i></i><span>Hors live</span></button>' +
    '<button type="button" class="ic" data-o="reglages" aria-label="Réglages">' + svg(ICO.reglages) + '</button></div>' +
    '<nav id="bo-nav" aria-label="Back-office">' + ONGLETS.map(bouton).join('') + '</nav>';
  dash.insertBefore(tete, dash.firstChild);

  function vue(id, titre) { var d = document.createElement('div'); d.id = id; d.className = 'adm-pane bo-vue'; if (titre) d.innerHTML = '<h2 class="bo-h">' + titre + '</h2>'; dash.appendChild(d); return d; }
  function carte(id, titre) { var d = document.createElement('div'); d.className = 'bo-carte'; if (id) d.id = id; if (titre) d.innerHTML = '<h3 style="margin-bottom:10px">' + titre + '</h3>'; return d; }
  var accueil = vue('t-accueil'), clientes = vue('t-clientes', 'Clientes');
  accueil.innerHTML = '<h2 class="bo-h">À faire aujourd\'hui</h2><div id="bo-faire" class="bo-carte bo-faire"></div><div id="bo-resume"></div>';
  ['t-codes', 't-orders', 't-prods', 't-stats', 't-apparence'].forEach(function (id) { $(id).classList.add('bo-vue'); $(id).classList.remove('box'); });

  /* ---------- Rangement (une seule fois par bloc) ---------- */
  // Live : le mode live, la liste des codes ; les codes promo vont chez les clientes
  var codes = $('t-codes'), listeCodes = carte('bo-codes'), promo = carte('bo-promo');
  (function () {
    var cible = listeCodes;
    Array.prototype.slice.call(codes.children).forEach(function (n) {
      if (n.id === 'dl-mode-live-zone') return;
      if (n.tagName === 'HR') { cible = promo; n.remove(); return; }
      cible.appendChild(n);
    });
    codes.appendChild(listeCodes);
    var t = listeCodes.querySelector('h3'); if (t) { t.textContent = 'Codes du live'; t.style.marginTop = '0'; }
  })();
  // Produits : la liste d'abord, le formulaire s'ouvre à la demande
  var prodsVue = $('t-prods'), form = carte('bo-form'); form.hidden = true;
  Array.prototype.slice.call(prodsVue.children).forEach(function (n) { if (n.id !== 'a-prods' && n.id !== 'dl-cat-gerer') form.appendChild(n); });
  var tp = document.createElement('div'); tp.className = 'bo-tete-prod'; tp.innerHTML = '<h2 class="bo-h">Produits</h2><button type="button" class="bo-go" id="bo-ajout">+ Ajouter une pièce</button>';
  prodsVue.insertBefore(form, prodsVue.firstChild); prodsVue.insertBefore(tp, form);
  if ($('dl-cat-gerer')) { prodsVue.appendChild($('dl-cat-gerer')); $('dl-cat-gerer').classList.add('bo-carte'); }
  [['np-id', 'Référence'], ['np-name', 'Nom de la pièce'], ['np-sizes', 'Tailles, séparées par une virgule'], ['np-price', 'Prix de vente (€)'], ['np-desc', 'Description'], ['np-file', 'Photo principale'], ['np-stock', 'Stock total']].forEach(function (x) {
    var el = $(x[0]); if (!el) return; var l = document.createElement('label'); l.className = 'bo-lab'; l.htmlFor = x[0]; l.textContent = x[1]; el.parentNode.insertBefore(l, el);
  });
  function ouvrirForm(oui) { form.hidden = !oui; $('bo-ajout').textContent = oui ? 'Fermer' : '+ Ajouter une pièce'; }
  $('bo-ajout').onclick = function () {
    var ouvrir = form.hidden;
    if (typeof editProdIndex !== 'undefined' && editProdIndex >= 0) { // on quitte une modification : formulaire vidé
      editProdIndex = -1; ['np-id', 'np-name', 'np-sizes', 'np-price', 'np-desc', 'np-img', 'np-stock'].forEach(function (i) { if ($(i)) $(i).value = ''; }); $('np-live').checked = false; $('np-colors').innerHTML = '';
      if (typeof syncStockField === 'function') syncStockField();
    }
    ouvrirForm(ouvrir);
  };
  var editOrig = window.editProd;
  if (typeof editOrig === 'function') window.editProd = function () { ouvrirForm(true); var r = editOrig.apply(this, arguments); tete.scrollIntoView(); return r; };
  // Commandes
  var cmd = $('t-orders'), rech = $('adm-order-search'), expo = cmd.querySelector('button[onclick^="exportPaid"]');
  $('a-orders').style.display = 'none';
  if (rech) rech.placeholder = 'Rechercher un nom, un pseudo, un n°…';
  var filtres = document.createElement('div'); filtres.className = 'bo-filtres'; filtres.setAttribute('role', 'group'); filtres.setAttribute('aria-label', 'Filtrer les commandes');
  var liste = document.createElement('div'); liste.id = 'bo-orders';
  cmd.appendChild(filtres); cmd.appendChild(liste);
  if (expo) { expo.className = 'bo-sec'; expo.style.cssText = 'width:100%;margin-top:14px'; expo.textContent = 'Télécharger les commandes payées (fichier colis)'; cmd.appendChild(expo); }
  // Chiffres et réglages
  var chiffres = $('t-stats'), stats = carte('bo-pics'); while (chiffres.firstChild) stats.appendChild(chiffres.firstChild);
  var reg = $('t-apparence'), app = carte('bo-app'); while (reg.firstChild) app.appendChild(reg.firstChild);
  chiffres.appendChild(stats); reg.innerHTML = '<h2 class="bo-h">Réglages</h2>'; reg.appendChild(app);

  // Blocs créés par les autres fichiers, parfois plus tard : chacun est rangé dans son onglet
  var PLACE = { 'dl-live-admin': [codes, 1], 'dl-hero-cards': [$('bo-resume')], 'a-2fa-offre': [accueil, 1], 'dl-retours': [clientes], 'dl-admin-mkt': [clientes], 'dl-annonce': [clientes], 'dl-compta': [chiffres], 'dl-direct-btn': [reg], 'dl-deconnexion': [reg] };
  var kpi = dash.querySelector('.kpi-grid'); if (kpi) chiffres.insertBefore(kpi, chiffres.firstChild);
  function ranger() {
    Object.keys(PLACE).forEach(function (id) {
      var n = $(id), p = PLACE[id]; if (!n || p[0].contains(n)) return;
      if (p[1]) p[0].insertBefore(n, p[0].firstChild); else p[0].appendChild(n);
    });
    if (dash.firstElementChild !== tete) dash.insertBefore(tete, dash.firstChild);
  }
  ranger();
  clientes.appendChild(promo); // après les retours et les avis
  new MutationObserver(ranger).observe(dash, { childList: true });

  /* ---------- Navigation ---------- */
  var actif = 'accueil'; try { actif = sessionStorage.getItem('bo_onglet') || 'accueil'; } catch (e) {}
  function aller(nom, haut) {
    var o = ONGLETS.concat([REGLAGES]).find(function (x) { return x[0] === nom; }) || ONGLETS[0]; actif = o[0];
    dash.querySelectorAll('.adm-pane').forEach(function (p) { p.classList.toggle('active', p.id === o[2]); });
    tete.querySelectorAll('[data-o]').forEach(function (b) { if (b.dataset.o === actif) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    try { sessionStorage.setItem('bo_onglet', actif); } catch (e) {}
    if (haut !== false) window.scrollTo(0, 0);
    if (!ouvert()) return;
    if (haut !== false && typeof syncFromSupabase === 'function') syncFromSupabase();
    if (actif === 'chiffres' && window.renderHourlyStats) window.renderHourlyStats();
    if (actif === 'clientes') { if (window.dlChargerRetours) window.dlChargerRetours(); if (window.dlAdminAvis) window.dlAdminAvis(); if (window.dlAnnonceInfos) window.dlAnnonceInfos(); }
    if (actif === 'accueil') compter();
  }
  window.boAller = aller;
  tete.addEventListener('click', function (ev) { var b = ev.target.closest('[data-o]'); if (b) aller(b.dataset.o); });
  $('bo-sortir').onclick = function () { showPage('p-live'); };
  $('bo-direct').onclick = function () { aller('live'); };
  function ouvert() { return page.classList.contains('active') && dash.style.display === 'block'; }

  /* ---------- Commandes ---------- */
  function etape(o) {
    var s = norme(o.status);
    if (/annul/.test(s)) return 'annulee'; if (/exp|livr/.test(s)) return 'expediee'; if (/prepar/.test(s)) return 'expedier';
    if (/pay/.test(s) && !/attente/.test(s)) return 'preparer'; if (/attente/.test(s)) return 'payer'; return 'autre';
  }
  var ETAPE = { payer: ['Pas encore payée', '#fff4d6', '#7a5200'], preparer: ['Payée, à préparer', '#f6e3e6', '#7a2e3b'], expedier: ['En préparation', '#e4ecf7', '#27466f'], expediee: ['Expédiée', '#e3f0e4', '#24602a'], annulee: ['Annulée', '#eeeae7', '#6b6460'], autre: ['', '#eeeae7', '#6b6460'] };
  var FILTRES = [['preparer', 'À préparer'], ['expedier', 'À expédier'], ['payer', 'Pas payées'], ['expediee', 'Expédiées'], ['toutes', 'Toutes']];
  var filtre = null, plis = {}, badges = {};
  function compte(k) { return k === 'toutes' ? orders.length : orders.filter(function (o) { return etape(o) === k; }).length; }
  window.boFiltre = function (k) { filtre = k; dessiner(); };
  filtres.addEventListener('click', function (ev) { var b = ev.target.closest('[data-f]'); if (b) window.boFiltre(b.dataset.f); });

  function carteCommande(o) {
    var i = orders.indexOf(o), e = etape(o), x = ETAPE[e], b = badges[o.id];
    var go = { payer: ['relancer', 'Relancer sur WhatsApp'], preparer: ['preparer', 'Préparer ce colis'], expedier: ['expedier', 'Marquer comme expédiée'], expediee: ['suivi', 'Envoyer le suivi sur WhatsApp'] }[e];
    var arts = (o.items || []).map(function (a) { return h((a.qty || 1) + ' × ' + itemLabel(a)); }).join('<br>');
    return '<article class="bo-carte" data-i="' + i + '"><div class="bo-l"><strong>' + h(o.name) + '</strong><strong>' + euro(o.total) + '</strong></div>' +
      '<div class="bo-meta">' + h(o.id) + ' · ' + h(o.date) + (o.pseudo ? ' · ' + h(o.pseudo) : '') + '</div>' +
      '<span class="bo-puce" style="background:' + x[1] + ';color:' + x[2] + '">' + h(x[0] || o.status) + '</span>' +
      '<p class="bo-art">' + arts + '</p>' +
      (b ? '<div style="margin-top:9px;padding:8px 11px;border-radius:8px;background:#fff4d6;color:#7a5200;font-size:13px;font-weight:600">' + h(b) + '</div>' : '') +
      (e === 'expedier' ? '<label class="bo-lab" for="bo-s' + i + '">Numéro de suivi du colis</label><input id="bo-s' + i + '" class="inp bo-suivi" style="width:100%" autocomplete="off" placeholder="Exemple : 12345678" value="' + h(o.tracking) + '">' : '') +
      (go ? '<button type="button" class="bo-go" data-a="' + go[0] + '">' + go[1] + '</button>' : '') +
      '<details' + (plis[o.id] ? ' open' : '') + '><summary>Détails et autres actions</summary><div class="bo-det">' + h(o.shipping || 'Livraison standard') + '<br>' + h(o.addr) + '<br>' + h(o.phone) + ' · ' + h(o.mail) + (o.tracking ? '<br>Suivi : <strong>' + h(o.tracking) + '</strong>' : '') +
      '<div class="duo"><button type="button" class="bo-sec" data-a="bon">Imprimer le bon</button><button type="button" class="bo-sec" data-a="' + (e === 'payer' ? 'payee' : 'suivi') + '">' + (e === 'payer' ? 'Payée à la main' : 'Suivi WhatsApp') + '</button></div>' +
      (e === 'annulee' ? '' : '<label class="bo-lab">Changer l\'étape<select class="inp bo-etape" style="width:100%">' + [['En attente de paiement', 'payer'], ['Payée', 'preparer'], ['En preparation', 'expedier'], ['Expediee', 'expediee']].map(function (v) { return '<option value="' + v[0] + '"' + (v[1] === e ? ' selected' : '') + '>' + ETAPE[v[1]][0] + '</option>'; }).join('') + (e === 'autre' ? '<option selected disabled>' + h(o.status) + '</option>' : '') + '</select></label>' +
        '<button type="button" class="bo-sec bo-stop" data-a="annuler">Annuler la commande</button>') + '</div></details></article>';
  }
  function dessiner() {
    if (typeof orders === 'undefined') return;
    if (filtre === null && orders.length) filtre = (['preparer', 'expedier', 'payer'].find(function (k) { return compte(k); })) || 'toutes';
    var q = norme(rech ? rech.value : '').trim(), f = filtre || 'toutes';
    filtres.innerHTML = FILTRES.map(function (x) { return '<button type="button" data-f="' + x[0] + '" aria-pressed="' + (!q && f === x[0]) + '">' + x[1] + ' (' + compte(x[0]) + ')</button>'; }).join('');
    var l = orders.filter(function (o) { return q ? norme([o.id, o.name, o.mail, o.pseudo, o.addr, o.shipping, o.phone].join(' ')).indexOf(q) >= 0 : (f === 'toutes' || etape(o) === f); });
    // on ne redessine pas pendant que quelqu'un tape un numéro de suivi
    if (document.activeElement && liste.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    liste.innerHTML = l.length ? l.map(carteCommande).join('') : '<div class="bo-carte" style="text-align:center;color:#6b6460">' + (q ? 'Aucune commande ne correspond.' : 'Rien ici pour le moment.') + '</div>';
  }
  liste.addEventListener('toggle', function (ev) { var a = ev.target.closest('[data-i]'); if (a) plis[orders[+a.dataset.i].id] = ev.target.open; }, true);
  liste.addEventListener('change', function (ev) { if (ev.target.classList.contains('bo-etape')) { var i = +ev.target.closest('[data-i]').dataset.i, v = ev.target.value; ev.target.blur(); if (v === 'Payée' && etape(orders[i]) === 'payer') window.markOrderPaid(orders[i].id).then(dessiner); else window.setOrderStatus(i, v); } });
  var occupe = false;
  liste.addEventListener('click', async function (ev) {
    var b = ev.target.closest('[data-a]'); if (!b || occupe) return;
    var c = b.closest('[data-i]'), i = +c.dataset.i, o = orders[i]; if (!o) return;
    occupe = true;
    try {
      switch (b.dataset.a) {
        case 'relancer': window.sendCardWhatsApp(b, 'remind', i); break;
        case 'suivi': window.sendCardWhatsApp(b, 'track', i); break;
        case 'bon': window.printOrderSlip(i); break;
        case 'payee': await window.markOrderPaid(o.id); break;
        case 'annuler': await window.cancelAndRestockOrder(o.id); refreshAdmin(); break;
        case 'preparer': await window.setOrderStatus(i, 'En preparation'); break;
        case 'expedier':
          var s = c.querySelector('.bo-suivi'), v = s.value.trim();
          if (!v) { s.focus(); toast('Tapez d\'abord le numéro de suivi'); break; }
          s.blur();
          if (v === (o.tracking || '')) await window.setOrderStatus(i, 'Expediee'); else await window.setTracking(i, v);
      }
    } finally { occupe = false; }
  });

  /* ---------- Accueil ---------- */
  var autres = { retours: null, avis: null }, dernier = 0;
  async function compter() {
    if (typeof sb === 'undefined' || !sb || Date.now() - dernier < 20000) return; dernier = Date.now();
    var r = await Promise.all([sb.from('retours').select('id', { count: 'exact', head: true }).eq('statut', 'Demandé'), sb.from('avis_clients').select('id', { count: 'exact', head: true }).eq('approuve', false)]);
    if (!r[0].error) autres.retours = r[0].count || 0; if (!r[1].error) autres.avis = r[1].count || 0;
    accueilMaj();
  }
  function pl(n, un, des) { return n > 1 ? des : un; }
  function accueilMaj() {
    var a = compte('preparer'), b = compte('expedier'), c = compte('payer');
    var bas = (typeof prods === 'undefined' ? [] : prods).filter(function (p) { return totalStock(p) <= 2; });
    var L = [[a, pl(a, 'colis à préparer', 'colis à préparer'), 'Payés par la cliente', 'commandes:preparer'], [b, pl(b, 'colis à expédier', 'colis à expédier'), 'Il manque le numéro de suivi', 'commandes:expedier'],
      [c, pl(c, 'commande pas encore payée', 'commandes pas encore payées'), 'À relancer si besoin', 'commandes:payer'], [autres.retours, pl(autres.retours, 'retour à traiter', 'retours à traiter'), '', 'clientes'],
      [autres.avis, 'avis à valider', '', 'clientes'], [bas.length, pl(bas.length, 'pièce bientôt épuisée', 'pièces bientôt épuisées'), bas.slice(0, 2).map(function (p) { return p.nom; }).join(', '), 'produits']];
    $('bo-faire').innerHTML = L.map(function (x) { return '<button type="button" data-v="' + x[3] + '"' + (x[0] ? '' : ' class="zero"') + '><span class="n">' + (x[0] === null ? '–' : x[0] || '✓') + '</span><span class="t">' + (x[0] === 0 ? 'Aucun' + (/^(commande|pièce)/.test(x[1]) ? 'e ' : ' ') + x[1] : x[1]) + (x[2] && x[0] ? '<small>' + h(x[2]) + '</small>' : '') + '</span>' + svg('<path d="M9 5l7 7-7 7"/>') + '</button>'; }).join('');
    [['commandes', a + b], ['clientes', (autres.retours || 0) + (autres.avis || 0)]].forEach(function (x) {
      var t = tete.querySelector('[data-o=' + x[0] + ']'), e = t.querySelector('em'); if (e) e.remove();
      if (x[1]) t.insertAdjacentHTML('beforeend', '<em aria-label="' + x[1] + ' à traiter">' + x[1] + '</em>');
    });
  }
  $('bo-faire').addEventListener('click', function (ev) { var b = ev.target.closest('[data-v]'); if (!b) return; var v = b.dataset.v.split(':'); if (v[1]) filtre = v[1]; if (rech && v[1]) rech.value = ''; aller(v[0]); dessiner(); });

  /* ---------- Branchement sur l'existant ---------- */
  var refreshOrig = window.refreshAdmin;
  window.refreshAdmin = function () {
    var r = refreshOrig.apply(this, arguments);
    badges = {}; document.querySelectorAll('#a-orders>.box').forEach(function (c) { var b = c.querySelector('.dl-colis'), s = c.querySelector('strong'); if (b && s) badges[s.textContent.split(' — ')[0].trim()] = b.textContent; });
    $('a-prods').querySelectorAll(':scope>.row').forEach(function (row, i) { if (prods[i] && !row.querySelector('.bo-ph')) { var im = new Image(); im.className = 'bo-ph'; im.alt = ''; im.loading = 'lazy'; im.src = prods[i].image; row.insertBefore(im, row.firstChild); } });
    dessiner(); accueilMaj(); return r;
  };
  var etait = false;
  function etat() {
    var o = ouvert(); document.body.classList.toggle('bo-on', !!o);
    if (o && !etait) { aller(actif, false); dessiner(); accueilMaj(); compter(); window.scrollTo(0, 0); }
    etait = o;
    var d = $('bo-direct'), on = !!window.dlEnDirect; if (d.classList.contains('on') !== on) { d.classList.toggle('on', on); d.lastElementChild.textContent = on ? 'En direct' : 'Hors live'; }
  }
  var mo = new MutationObserver(etat); mo.observe(page, { attributes: true, attributeFilter: ['class'] }); mo.observe(dash, { attributes: true, attributeFilter: ['style'] });
  setInterval(function () { etat(); if (ouvert()) compter(); }, 1000);
  aller(actif, false); etat();
})();

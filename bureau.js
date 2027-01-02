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
    '@media(min-width:1200px){body.bo-on #p-admin{max-width:1560px}body.bo-on #a-dash{max-width:1500px}#p-admin #a-prods{display:grid;grid-template-columns:repeat(auto-fill,minmax(520px,1fr));gap:0 12px;align-items:start}}',
    '#bo-tete .ic.nom{width:auto;min-width:52px;flex-direction:column;gap:1px;font-size:10px;font-weight:600;color:#6b5a55}@media(max-width:350px){#bo-tete .ic.nom span{display:none}}',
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
    '@media(max-width:350px){#bo-nav button{font-size:9.5px}}#bo-nav svg{width:22px;height:22px}#bo-nav button[aria-current=page]{color:#161616;border-bottom-color:var(--rose)}',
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
    '.bo-sortir summary{justify-content:space-between!important;font-size:15px!important;color:#161616!important;gap:8px}.bo-sortir summary::after{content:"▾"}.bo-sortir{padding:4px 16px!important;margin:0 0 12px!important}.bo-sortir[open]{padding-bottom:16px!important}',
    '.bo-piece{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid #F0EAE1;cursor:pointer;min-height:60px}.bo-piece input{width:24px;height:24px;flex:none;accent-color:#2f6b34;margin:0}.bo-piece img{width:40px;height:50px;object-fit:cover;border-radius:6px;background:#eee4df;flex:none}.bo-piece span{flex:1;font-size:15px;font-weight:600}.bo-piece small{display:block;font-weight:400;font-size:14px;color:#4c413d;margin-top:1px}.bo-piece b{font-size:19px}.bo-piece:has(input:checked) span{text-decoration:line-through;color:#8a817c}',
    '.bo-num{display:block;font-size:12.5px;color:#6b6460;margin-top:8px}.bo-mac{font-size:13px;color:#24602a;margin-top:9px}.bo-mac.att{color:#7a5200}',
    '.bo-tete-prod{margin-bottom:12px}.bo-tete-prod .bo-h{margin:4px 2px 12px}.bo-tete-prod .duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.bo-tete-prod .bo-go{margin:0;padding:6px 8px;min-height:50px;font-size:14px;line-height:1.2}#dl-cat-gerer[hidden]{display:none!important}',
    '#bo-form[hidden]{display:none!important}',
    '#p-admin #a-prods>.row{display:flex!important;align-items:center;gap:12px;flex-wrap:wrap}#p-admin #a-prods .bo-ph{width:52px;height:64px;border-radius:8px;object-fit:cover;flex:none;background:#eee4df}#p-admin #a-prods>.row>span{min-width:130px}#p-admin #a-prods>.row button{min-height:40px}',
    '#bo-promo hr{display:none}#t-apparence>.btn{margin:0 0 10px!important}',
    '#p-admin .bo-code{display:flex!important;flex-wrap:wrap;align-items:center;gap:10px 12px}.bo-code .num{flex:none;min-width:58px;padding:9px 0;border-radius:10px;background:#f6e3e6;color:#7a2e3b;font-size:20px;font-weight:700;text-align:center;font-variant-numeric:tabular-nums}.bo-code .txt{flex:1;min-width:170px;font-size:14px;line-height:1.45}.bo-code .act,.bo-act{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%}.bo-code .act{grid-template-columns:repeat(3,minmax(0,1fr))}.bo-code .act .bo-sec{padding:0 4px;font-size:13px}.bo-code .pieces{width:100%}.bo-code .piece{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #F0EAE1;font-size:14px;line-height:1.4}.bo-code .piece span{flex:1;min-width:0}.bo-code .piece .bo-sec{padding:0 10px;font-size:13px}.bo-code .act:has(>:only-child){grid-template-columns:1fr}.bo-code .ajout{width:100%;color:#7a2e3b;border-style:dashed;border-color:#7a2e3b}#bo-apercu{margin-top:10px;padding:8px 10px;border-radius:8px;background:#161616;color:#f3e7e3;text-align:center;font-size:11px;font-weight:700;letter-spacing:.8px;line-height:16px;text-wrap:balance;overflow-wrap:anywhere}@media(min-width:900px){.bo-code .act{width:auto;min-width:300px}#a-prods .bo-act{width:auto;min-width:220px}}',
    '#p-admin .bo-sec.rouge{color:#b3261e;border-color:#e7b9b5}#p-admin .bo-sec.vert{background:#24602a;border-color:#24602a;color:#fff}',
    '.bo-stock{display:inline-block;margin-top:5px;padding:3px 10px;border-radius:99px;font-style:normal;font-size:12.5px;font-weight:700;background:#e3f0e4;color:#24602a}.bo-stock.bas{background:#fff4d6;color:#7a5200}.bo-stock.vide{background:#fbe6e4;color:#a3261d}#p-admin #a-prods>.row>span{line-height:1.45}',
    '#bo-sommaire{margin-bottom:12px}#p-admin #bo-compte .btn{margin:0 0 10px!important}#p-admin #bo-compte .btn:last-child{margin:0!important}.bo-champ{display:block;font-size:13px;font-weight:600;color:#4c413d}.bo-champ .inp{width:100%;margin-top:4px;font-weight:400}#p-admin .bo-aide{font-size:13px;line-height:1.5;color:#6b6460;margin:0 0 10px}',
    '#bo-tete .ic.nom{border:1px solid var(--border);background:#fff;height:46px}#bo-tete .ic.nom[aria-current=page]{background:#161616;border-color:#161616}#bo-tete .ic.nom[aria-current=page] span{color:#faf2ef}',
    '#p-admin .bo-vue button.btn{min-height:44px}',
    '#p-admin #dl-hero-cards,#t-stats .kpi-grid{display:none!important}',
    '.bo-gros{font-size:38px;line-height:1.1;font-weight:700;letter-spacing:-.5px;color:#161616;margin:2px 0 6px;font-variant-numeric:tabular-nums}.bo-petit{font-size:13.5px;color:#6b6460}.bo-evo{display:inline-block;padding:3px 9px;border-radius:99px;font-size:13px;font-weight:700;margin-right:6px}',
    '.bo-duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 12px}.bo-duo .bo-carte{margin:0!important;padding:14px!important}.bo-duo b{display:block;font-size:21px;font-variant-numeric:tabular-nums;margin-top:3px}.bo-duo button.bo-carte{font:inherit;text-align:left;cursor:pointer}',
    '.bo-graf{display:flex;align-items:flex-end;gap:2px;height:150px;margin-top:16px;border-bottom:1px solid #d9cec7}.bo-graf button{flex:1;min-width:0;height:100%;padding:0;border:0;background:none;display:flex;align-items:flex-end;cursor:pointer}.bo-graf i{display:block;width:100%;border-radius:4px 4px 0 0;background:#dba9b2}.bo-graf button[aria-pressed=true] i{background:var(--rose)}',
    '.bo-axe{display:flex;justify-content:space-between;font-size:12px;color:#6b6460;margin-top:6px}.bo-lu{min-height:22px;font-size:14px;font-weight:600;margin-top:10px}',
    '.bo-tab{width:100%;border-collapse:collapse;font-size:14.5px}.bo-tab td{padding:9px 0;border-top:1px solid #F0EAE1;vertical-align:top}.bo-tab tr:first-child td{border-top:0}.bo-tab td:last-child{text-align:right;white-space:nowrap;padding-left:10px;font-variant-numeric:tabular-nums}.bo-tab .tot td{font-weight:700;border-top:2px solid #161616}.bo-tab small{display:block;color:#6b6460;font-size:12.5px}',
    '.bo-esp{height:12px}@media(min-width:900px){.bo-esp{display:none}}#t-stats details.bo-carte summary::after{content:"▾";margin-left:auto}#t-stats details.bo-carte summary{justify-content:flex-start;color:#161616;font-size:15px}',
    '@media(min-width:900px){#bo-chiffres{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}#bo-chiffres>.plein{grid-column:1/-1}#bo-chiffres .bo-duo{margin:0;grid-template-columns:repeat(4,minmax(0,1fr))}#bo-chiffres .bo-carte{margin:0!important}#bo-nav button{flex-direction:row;justify-content:center;font-size:14px;gap:8px}#bo-nav em{position:static}#t-codes.active,#t-clientes.active{display:grid!important;grid-template-columns:1fr 1fr;gap:12px;align-items:start}#t-clientes .bo-h{grid-column:1/-1}}'
  ].join('');
  document.head.appendChild(st);

  /* ---------- En-tête et onglets ---------- */
  function bouton(o) { return '<button type="button" data-o="' + o[0] + '">' + svg(ICO[o[0]]) + '<span>' + o[1] + '</span></button>'; }
  var tete = document.createElement('div'); tete.id = 'bo-tete';
  tete.innerHTML = '<div class="l1"><button type="button" class="ic" id="bo-sortir" aria-label="Retour à la boutique">' + svg('<path d="M15 5l-7 7 7 7"/>') + '</button><b>Ma boutique</b>' +
    '<button type="button" id="bo-direct"><i></i><span>Live éteint</span></button>' +
    '<button type="button" class="ic nom" data-o="reglages" aria-label="Réglages">' + svg(ICO.reglages) + '<span>Réglages</span></button></div>' +
    '<nav id="bo-nav" aria-label="Back-office">' + ONGLETS.map(bouton).join('') + '</nav>';
  dash.insertBefore(tete, dash.firstChild);

  function vue(id, titre) { var d = document.createElement('div'); d.id = id; d.className = 'adm-pane bo-vue'; if (titre) d.innerHTML = '<h2 class="bo-h">' + titre + '</h2>'; dash.appendChild(d); return d; }
  function carte(id, titre) { var d = document.createElement('div'); d.className = 'bo-carte'; if (id) d.id = id; if (titre) d.innerHTML = '<h3 style="margin-bottom:10px">' + titre + '</h3>'; return d; }
  var accueil = vue('t-accueil'), clientes = vue('t-clientes', 'Clientes<span style="display:block;font-size:14px;font-weight:400;color:#5f5450;margin-top:2px">Retours, avis, annonces aux inscrites et codes promo</span>');
  accueil.innerHTML = '<h2 class="bo-h">À faire aujourd\'hui</h2><div id="bo-faire" class="bo-carte bo-faire"></div><div id="bo-ca" class="bo-duo"></div><div id="bo-resume"></div>';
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
  var tp = document.createElement('div'); tp.className = 'bo-tete-prod'; tp.innerHTML = '<h2 class="bo-h">Produits</h2><div class="duo"><button type="button" class="bo-go" id="bo-ajout">+ Ajouter une pièce</button><button type="button" class="bo-go" id="bo-ajout-cat" aria-expanded="false">+ Ajouter une catégorie</button></div>';
  prodsVue.insertBefore(form, prodsVue.firstChild); prodsVue.insertBefore(tp, form);
  // Catégories : le bloc s'ouvre juste sous les boutons
  var blocCat = $('dl-cat-gerer');
  function ouvrirCat(oui) {
    blocCat.hidden = !oui; var bt = $('bo-ajout-cat'); bt.textContent = oui ? 'Fermer les catégories' : '+ Ajouter une catégorie'; bt.setAttribute('aria-expanded', oui);
    if (oui) { ouvrirForm(false); var n = $('dl-cat-nom'); if (n) n.focus({ preventScroll: true }); }
  }
  if (blocCat) { prodsVue.insertBefore(blocCat, form); blocCat.classList.add('bo-carte'); blocCat.hidden = true; $('bo-ajout-cat').onclick = function () { ouvrirCat(blocCat.hidden); }; }
  else $('bo-ajout-cat').remove();
  [['np-id', 'Référence'], ['np-name', 'Nom de la pièce'], ['np-sizes', 'Tailles, séparées par une virgule'], ['np-price', 'Prix de vente (€)'], ['np-desc', 'Description'], ['np-file', 'Photo principale'], ['np-stock', 'Stock total']].forEach(function (x) {
    var el = $(x[0]); if (!el) return; var l = document.createElement('label'); l.className = 'bo-lab'; l.htmlFor = x[0]; l.textContent = x[1]; el.parentNode.insertBefore(l, el);
  });
  function ouvrirForm(oui) { form.hidden = !oui; $('bo-ajout').textContent = oui ? 'Fermer la pièce' : '+ Ajouter une pièce'; if (oui && blocCat && !blocCat.hidden) ouvrirCat(false); }
  $('bo-ajout').onclick = function () {
    var ouvrir = form.hidden;
    if (typeof editProdIndex !== 'undefined' && editProdIndex >= 0) { // on quitte une modification : formulaire vidé
      if (modifie && !confirm('Quitter sans enregistrer vos changements ?')) return;
      viderPiece();
    }
    ouvrirForm(ouvrir);
  };
  // saisie en cours : on demande avant de la perdre
  var modifie = false;
  form.addEventListener('input', function (ev) { if (ev.isTrusted) modifie = true; }); form.addEventListener('change', function (ev) { if (ev.isTrusted) modifie = true; });
  var saveBureau = window.saveProduct;
  if (typeof saveBureau === 'function') window.saveProduct = async function () { var r = await saveBureau.apply(this, arguments); if (r !== false) modifie = false; return r; };
  window.boViderPiece = function () { viderPiece(); ouvrirForm(false); };
  function viderPiece() {
      modifie = false; editProdIndex = -1; editProdRef = null; ['np-id', 'np-name', 'np-sizes', 'np-price', 'np-desc', 'np-img', 'np-stock', 'np-file', 'np-achat', 'np-frais', 'np-fournisseur'].forEach(function (i) { if ($(i)) { $(i).value = ''; $(i).removeAttribute('data-dl-modifie'); } }); $('np-live').checked = false; if (window.dlCatsVider) dlCatsVider(); if (window.dlDetailsVider) dlDetailsVider(); if ($('np-achat')) $('np-achat').dispatchEvent(new Event('input')); $('np-colors').innerHTML = '';
      if (typeof syncStockField === 'function') syncStockField();
  }
  var editOrig = window.editProd;
  if (typeof editOrig === 'function') window.editProd = function () { if (modifie && !form.hidden && !confirm('Vous n\'avez pas enregistré la pièce en cours.\nPasser à une autre et perdre vos changements ?')) return; modifie = false; ouvrirForm(true); var r = editOrig.apply(this, arguments); tete.scrollIntoView(); return r; };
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
  var moments = document.createElement('details'); moments.className = 'bo-carte'; moments.innerHTML = '<summary>Meilleurs moments de vente, depuis l\'ouverture</summary>'; moments.appendChild(stats); stats.className = '';
  var vueCA = document.createElement('div'); vueCA.id = 'bo-chiffres'; chiffres.appendChild(vueCA); chiffres.appendChild(moments); reg.innerHTML = '<h2 class="bo-h">Réglages</h2>'; reg.appendChild(app);

  // Blocs créés par les autres fichiers, parfois plus tard : chacun est rangé dans son onglet
  var PLACE = { 'dl-live-admin': [codes, 1], 'dl-hero-cards': [$('bo-resume')], 'a-2fa-offre': [accueil, 1], 'dl-retours': [clientes], 'dl-admin-mkt': [clientes], 'dl-annonce': [clientes], 'dl-compta': [chiffres], 'dl-direct-btn': [reg], 'dl-deconnexion': [reg] };
  var kpi = dash.querySelector('.kpi-grid'); if (kpi) chiffres.insertBefore(kpi, chiffres.firstChild);
  function ranger() {
    Object.keys(PLACE).forEach(function (id) {
      var n = $(id), p = PLACE[id]; if (!n || p[0].contains(n)) return;
      if (p[1]) p[0].insertBefore(n, p[0].firstChild); else p[0].appendChild(n);
    });
    var an = $('dl-annonce'); if (an && !$('bo-liste-inscrites')) { var bi = document.createElement('button'); bi.type = 'button'; bi.id = 'bo-liste-inscrites'; bi.className = 'bo-sec'; bi.style.cssText = 'width:100%;margin-top:10px'; bi.textContent = 'Télécharger la liste des inscrites'; bi.onclick = function () { window.dlExportNewsletter(); }; an.appendChild(bi); }
    if (dash.firstElementChild !== tete) dash.insertBefore(tete, dash.firstChild);
  }
  ranger();
  clientes.appendChild(promo); // après les retours et les avis
  // Clientes : un sommaire en haut, pour aller droit au bon bloc
  var sommaire = document.createElement('div'); sommaire.id = 'bo-sommaire'; sommaire.className = 'bo-filtres'; sommaire.setAttribute('role', 'group'); sommaire.setAttribute('aria-label', 'Aller à');
  sommaire.innerHTML = [['dl-retours', 'Retours'], ['dl-admin-mkt', 'Avis'], ['dl-annonce', 'Écrire aux inscrites'], ['bo-promo', 'Codes promo']].map(function (x) { return '<button type="button" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('');
  clientes.insertBefore(sommaire, clientes.querySelector('h2').nextSibling);
  sommaire.addEventListener('click', function (ev) { var b = ev.target.closest('[data-v]'), n = b && $(b.dataset.v); if (n) window.scrollTo({ top: n.getBoundingClientRect().top + window.scrollY - tete.offsetHeight - 12, behavior: 'smooth' }); });
  // Codes promo : chaque case a son nom écrit au-dessus
  [['pr-code', 'Nom du code'], ['pr-pct', 'Remise (%)'], ['pr-fin', 'Dernier jour (facultatif)'], ['pr-max', 'Maximum (facultatif)']].forEach(function (x) { var el = $(x[0]); if (!el) return; var l = document.createElement('label'); l.className = 'bo-champ'; l.textContent = x[1]; el.parentNode.insertBefore(l, el); l.appendChild(el); });
  (function () { var t = promo.querySelector('h3'), b = promo.querySelector('button[onclick^="addPromoCode"]'); if (t) t.textContent = 'Codes promo'; if (b) b.textContent = 'Créer le code promo'; if ($('pr-code')) $('pr-code').placeholder = 'VIP15'; if ($('pr-pct')) $('pr-pct').placeholder = '15'; if ($('pr-max')) $('pr-max').placeholder = '100'; })();
  // Réglages : le lien technique de la photo est rangé, le compte est à part
  (function () {
    var t = $('adm-banner-txt'), z = document.createElement('div'); z.innerHTML = '<div id="bo-apercu" aria-hidden="true"></div><p class="bo-aide" style="margin:8px 0 0">Voici comment il s\'affichera, sur toutes les pages du site. <span id="bo-reste"></span></p>'; t.parentNode.insertBefore(z, t.nextSibling);
    window.dlApercuBandeau = function () { $('bo-apercu').textContent = t.value.replace(/\s+/g, ' ').trim() || 'Écrivez votre texte'; $('bo-reste').textContent = t.value.length > 120 ? 'Encore ' + (160 - t.value.length) + ' caractères.' : ''; };
    ['adm-banner-txt', 'adm-hero-title', 'adm-hero-img'].forEach(function (id) { $(id).addEventListener('input', function () { this.dataset.modifie = '1'; window.dlApercuBandeau(); }); });
    document.addEventListener('dl-bandeau', function () { if (!t.dataset.modifie && document.activeElement !== t) { t.value = window.dlBandeauLu; window.dlApercuBandeau(); } });
    window.dlApercuBandeau();
    var u = $('adm-hero-img'); if (u) { var d = document.createElement('details'); d.innerHTML = '<summary>Utiliser un lien de photo</summary>'; u.parentNode.insertBefore(d, u); d.appendChild(u); }
    var c = carte('bo-compte', 'Cet appareil'); reg.appendChild(c); PLACE['dl-direct-btn'] = [c]; PLACE['dl-deconnexion'] = [c];
  })();
  new MutationObserver(ranger).observe(dash, { childList: true });

  /* ---------- Navigation ---------- */
  var actif = 'accueil'; try { actif = sessionStorage.getItem('bo_onglet') || 'accueil'; } catch (e) {}
  function aller(nom, haut) {
    var o = ONGLETS.concat([REGLAGES]).find(function (x) { return x[0] === nom; }) || ONGLETS[0], avant = actif; actif = o[0];
    // le geste « retour » du téléphone revient à l'onglet précédent au lieu de quitter le back-office
    if (haut !== false && avant !== actif && ouvert()) try {
      history.replaceState({ dlPage: 'p-admin', bo: avant }, ''); history.pushState({ dlPage: 'p-admin', bo: actif }, '');
    } catch (e) {}
    dash.querySelectorAll('.adm-pane').forEach(function (p) { p.classList.toggle('active', p.id === o[2]); });
    tete.querySelectorAll('[data-o]').forEach(function (b) { if (b.dataset.o === actif) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    try { sessionStorage.setItem('bo_onglet', actif); } catch (e) {}
    if (haut !== false) window.scrollTo(0, 0);
    if (!ouvert()) return;
    if (haut !== false && typeof syncFromSupabase === 'function') syncFromSupabase();
    if (actif === 'chiffres') { chargerVentes(true); if (window.renderHourlyStats) window.renderHourlyStats(); }
    if (actif === 'clientes') { if (window.dlChargerRetours) window.dlChargerRetours(); if (window.dlAdminAvis) window.dlAdminAvis(); if (window.dlAnnonceInfos) window.dlAnnonceInfos(); }
    if (actif === 'accueil') { compter(); chargerVentes(); }
  }
  window.boAller = aller;
  window.addEventListener('popstate', function (ev) { if (ev.state && ev.state.bo && ouvert()) aller(ev.state.bo, false); });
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
  var ETAPE = { payer: ['Pas encore payée', '#fff4d6', '#7a5200'], preparer: ['Payée, à préparer', '#f6e3e6', '#7a2e3b'], expedier: ['Prêt, à expédier', '#e4ecf7', '#27466f'], expediee: ['Expédiée', '#e3f0e4', '#24602a'], annulee: ['Annulée', '#eeeae7', '#6b6460'], autre: ['', '#eeeae7', '#6b6460'] };
  var FILTRES = [['preparer', 'À préparer'], ['expedier', 'À expédier'], ['payer', 'Pas payées'], ['expediee', 'Expédiées'], ['annulee', 'Annulées'], ['toutes', 'Toutes']];
  var suivis = {}; // numéros de suivi tapés mais pas encore validés : gardés quand la liste se redessine
  var filtre = null, plis = {}, montrees = 40;
  // Un colis = même pseudo, même e-mail et même livraison (même règle que l'agent du Mac), sur 3 jours
  function cleColis(o) { return norme(o.pseudo).replace(/[@\s]/g, '') + '|' + norme(o.mail).trim() + '|' + norme(o.addr).trim() + '|' + norme(o.shipping).replace(/[—-]?\s*\(?port offert[^)]*\)?/g, '').trim(); }
  function groupes(l) {
    var G = [], par = {};
    l.forEach(function (o) { var k = cleColis(o), g = par[k]; if (g && Math.abs(g[0].db_id && new Date(g[0].cree) - new Date(o.cree)) < 3 * 864e5) g.push(o); else { par[k] = [o]; G.push(par[k]); } });
    return G;
  }
  function aLEtape(k) { return orders.filter(function (o) { return etape(o) === k; }); }
  function compte(k) { if (k === 'preparer' || k === 'expedier') return groupes(aLEtape(k)).length;  return k === 'toutes' ? orders.length : orders.filter(function (o) { return etape(o) === k; }).length; }
  window.boFiltre = function (k) { filtre = k; montrees = 40; dessiner(); };
  filtres.addEventListener('click', function (ev) { var b = ev.target.closest('[data-f]'); if (b) window.boFiltre(b.dataset.f); });

  // l'autre commande récente de la même cliente, avec son étape : pour ne pas envoyer deux colis par erreur
  function autresDe(g) {
    var o = g[0], e = etape(o); if (['preparer', 'expedier', 'payer'].indexOf(e) < 0) return '';
    var p = norme(o.pseudo).replace(/[@\s]/g, ''), m = norme(o.mail).trim(), mot = { payer: 'pas encore payée', preparer: 'à préparer', expedier: 'prête, à expédier', expediee: 'déjà expédiée' };
    var l = orders.filter(function (y) { return g.indexOf(y) < 0 && mot[etape(y)] && norme(y.mail).trim() === m && norme(y.pseudo).replace(/[@\s]/g, '') === p && Math.abs(new Date(y.cree) - new Date(o.cree)) < 3 * 864e5; }).slice(0, 3);
    return l.length ? 'Même cliente : ' + l.map(function (y) { return y.id + ' (' + mot[etape(y)] + ')'; }).join(', ') : '';
  }
  function carteCommande(g) {
    var o = g[0], n = g.length, i = orders.indexOf(o), e = etape(o), x = ETAPE[e], b = autresDe(g), somme = g.reduce(function (s, y) { return s + (Number(y.total) || 0); }, 0);
    var mac = orders.some(function (y) { return y.imprime; }), sansFiche = g.filter(function (y) { return !y.imprime; }), actives = e === 'preparer' || e === 'expedier';
    var go = { payer: ['relancer', 'Relancer sur WhatsApp'], preparer: ['preparer', 'Colis prêt'], expedier: ['expedier', 'Colis déposé'], expediee: ['suivi', 'Envoyer le suivi sur WhatsApp'] }[e];
    var arts = g.map(function (y) { return (n > 1 ? '<span class="bo-num">' + h(y.id) + '</span>' : '') + (y.items || []).map(function (a) { return h((a.qty || 1) + ' × ' + itemLabel(a)); }).join('<br>'); }).join('');
    return '<article class="bo-carte" data-i="' + i + '" data-ids="' + g.map(function (y) { return Number(y.db_id); }).join(',') + '"><div class="bo-l"><strong>' + h(o.name) + '</strong><strong>' + euro(somme) + '</strong></div>' +
      '<div class="bo-meta">' + (n > 1 ? n + ' commandes, un seul colis' : h(o.id)) + ' · ' + h(o.date) + (o.pseudo ? ' · ' + h(o.pseudo) : '') + '</div>' +
      '<span class="bo-puce" style="background:' + x[1] + ';color:' + x[2] + '">' + h(x[0] || o.status) + '</span>' +
      '<p class="bo-art">' + arts + '</p>' +
      (b ? '<div style="margin-top:9px;padding:8px 11px;border-radius:8px;background:#fff4d6;color:#7a5200;font-size:13px;font-weight:600">' + h(b) + '</div>' : '') +
      (o.modif && actives ? '<div style="margin-top:9px;padding:8px 11px;border-radius:8px;background:#e4ecf7;color:#27466f;font-size:13px;font-weight:600">La cliente a corrigé : ' + h([].concat(o.modif.quoi || []).join(', ')) + '</div>' : '') +
      (mac && actives ? '<div class="bo-mac' + (sansFiche.length ? ' att' : '') + '">' + (sansFiche.length ? 'Le Mac n\'a pas encore imprimé la fiche' : 'Fiche imprimée par le Mac' + (o.colis ? ' · colis ' + h(o.colis) : '')) + '</div>' : '') +
      (e === 'expedier' ? '<label class="bo-lab" for="bo-s' + i + '">Numéro de suivi du colis</label><input id="bo-s' + i + '" class="inp bo-suivi" style="width:100%" autocomplete="off" placeholder="Exemple : 12345678" value="' + h(suivis[o.id] != null ? suivis[o.id] : o.tracking) + '">' : '') +
      (go ? '<button type="button" class="bo-go" data-a="' + go[0] + '">' + go[1] + '</button>' : '') +
      '<details' + (plis[o.id] ? ' open' : '') + '><summary>Détails et autres actions</summary><div class="bo-det">' + h(o.shipping || 'Livraison standard') + '<br>' + h(o.addr) + '<br>' + h(o.phone) + ' · ' + h(o.mail) + (o.tracking ? '<br>Suivi : <strong>' + h(o.tracking) + '</strong>' : '') +
      (n > 1 ? '<br><span class="bo-petit">Pour modifier ou annuler une seule des commandes, cherchez son numéro.</span>' : '') + '<div class="duo"><button type="button" class="bo-sec" data-a="' + (o.imprime ? 'refaire' : 'bon') + '">' + (o.imprime ? 'Réimprimer sur le Mac' : 'Imprimer le bon') + '</button><button type="button" class="bo-sec" data-a="' + (e === 'payer' ? 'payee' : 'suivi') + '">' + (e === 'payer' ? 'Payée à la main' : 'Suivi WhatsApp') + '</button></div>' +
      (e === 'annulee' ? '' : '<button type="button" class="bo-sec" data-a="coord" style="width:100%;margin-top:8px">Modifier les coordonnées</button>') +
      (e === 'annulee' || n > 1 ? '' : '<label class="bo-lab">Changer l\'étape<select class="inp bo-etape" style="width:100%">' + [['En attente de paiement', 'payer'], ['Payée', 'preparer'], ['En preparation', 'expedier'], ['Expediee', 'expediee']].map(function (v) { return '<option value="' + v[0] + '"' + (v[1] === e ? ' selected' : '') + '>' + ETAPE[v[1]][0] + '</option>'; }).join('') + (e === 'autre' ? '<option selected disabled>' + h(o.status) + '</option>' : '') + '</select></label>' +
        '<button type="button" class="bo-sec bo-stop" data-a="annuler">Annuler la commande</button>') + '</div></details></article>';
  }
  function simple(s) { return norme(s).replace(/[’‘`´]/g, "'"); }
  function chercher(o, q) { // apostrophes et espaces du téléphone sans importance ; le numéro de suivi compte aussi
    q = simple(q); var c = q.replace(/[\s.]/g, '');
    return simple([o.id, o.name, o.mail, o.pseudo, o.addr, o.shipping, o.phone, o.tracking].join(' ')).indexOf(q) >= 0 || (/^\+?\d{4,}$/.test(c) && [o.phone, o.tracking].some(function (x) { return String(x || '').replace(/[\s.]/g, '').indexOf(c) >= 0; }));
  }
  function dessiner() {
    if (typeof orders === 'undefined') return;
    if (filtre === null && orders.length) filtre = (['preparer', 'expedier', 'payer'].find(function (k) { return compte(k); })) || 'toutes';
    var q = norme(rech ? rech.value : '').trim(), f = filtre || 'toutes';
    filtres.innerHTML = FILTRES.map(function (x) { return '<button type="button" data-f="' + x[0] + '" aria-pressed="' + (!q && f === x[0]) + '">' + x[1] + ' (' + compte(x[0]) + ')</button>'; }).join('');
    var l = orders.filter(function (o) { return q ? chercher(o, q) : (f === 'toutes' || etape(o) === f); });
    // on ne redessine pas pendant que quelqu'un tape un numéro de suivi
    if (document.activeElement && liste.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    var reunir = !q && (f === 'preparer' || f === 'expedier');
    dessinerPieces(!q && f === 'preparer' ? l : []);
    l = reunir ? groupes(l) : l.map(function (o) { return [o]; });
    liste.innerHTML = l.length ? l.slice(0, montrees).map(carteCommande).join('') + (l.length > montrees ? '<button type="button" class="bo-sec" data-plus style="width:100%">Voir les suivantes (' + (l.length - montrees) + ')</button>' : '') : '<div class="bo-carte" style="text-align:center;color:#6b6460">' + (q ? 'Aucune commande ne correspond.' : 'Rien ici pour le moment.') + '</div>';
  }
  /* Pièces à sortir : tout ce qu'il faut prendre en rayon, additionné */
  var pieces = document.createElement('div'); cmd.insertBefore(pieces, liste);
  var coche = {}, deplie = false; try { coche = JSON.parse(sessionStorage.getItem('bo_pieces') || '{}'); } catch (e) {}
  function additionner(l) {
    var P = {};
    l.forEach(function (o) { (o.items || []).forEach(function (a) { var n = a.nom || a.prod || 'Article', q = Number(a.qty || 1), v = [a.color, a.size || 'Unique'].filter(Boolean).join(' '); P[n] = P[n] || { nom: n, n: 0, v: {}, ids: [] }; if (P[n].ids.indexOf(o.id) < 0) P[n].ids.push(o.id); P[n].n += q; P[n].v[v] = (P[n].v[v] || 0) + q; }); });
    return Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); });
  }
  function detail(p) { return Object.keys(p.v).sort().map(function (v) { return p.v[v] + ' en ' + v; }).join(', '); }
  function dessinerPieces(l) {
    if (!l.length) { pieces.innerHTML = ''; return; }
    var P = additionner(l), tot = P.reduce(function (s, p) { return s + p.n; }, 0), nb = groupes(l).length;
    pieces.innerHTML = '<details class="bo-carte bo-sortir"' + (deplie ? ' open' : '') + '><summary><span>Pièces à sortir (' + tot + ')</span></summary>' +
      P.map(function (p) { var pr = prods.find(function (x) { return x.nom === p.nom; }), d = detail(p), k = p.nom + '|' + d + '|' + p.ids.slice().sort().join(','); return '<label class="bo-piece"><input type="checkbox" data-k="' + h(k) + '"' + (coche[k] ? ' checked' : '') + '>' + (pr ? '<img src="' + h(pr.image) + '" alt="">' : '') + '<span>' + h(p.nom) + '<small>' + h(d) + '</small></span><b>' + p.n + '</b></label>'; }).join('') +
      '<button type="button" class="bo-sec" data-imp style="width:100%;margin-top:12px">Imprimer cette liste</button></details>' +
      (nb > 1 ? '<button type="button" class="bo-sec" data-tous style="width:100%;margin-bottom:12px">Tous les colis sont prêts (' + nb + ')</button>' : '');
  }
  pieces.addEventListener('toggle', function (ev) { deplie = ev.target.open; }, true);
  pieces.addEventListener('change', function (ev) { var k = ev.target.dataset.k; if (!k) return; if (ev.target.checked) coche[k] = 1; else delete coche[k]; try { sessionStorage.setItem('bo_pieces', JSON.stringify(coche)); } catch (e) {} });
  pieces.addEventListener('click', async function (ev) {
    if (ev.target.closest('[data-imp]')) {
      var w = window.open('', '_blank'); if (!w) return toast('Autorisez les fenêtres pour imprimer');
      w.document.write('<meta charset="utf-8"><title>Pièces à sortir</title><body style="font-family:sans-serif;font-size:16px;padding:14px"><h2>Pièces à sortir</h2>' + additionner(aLEtape('preparer')).map(function (p) { return '<p style="border-top:1px solid #999;padding-top:8px;margin:8px 0">☐ <b>' + p.n + ' × ' + h(p.nom) + '</b><br>' + h(detail(p)) + '</p>'; }).join('') + '<script>window.print();<\/script>'); w.document.close(); return;
    }
    if (!ev.target.closest('[data-tous]') || occupe) return;
    var l = aLEtape('preparer'), nb = groupes(l).length;
    if (!confirm('Les ' + nb + ' colis sont emballés ?\nIls passeront tous dans « À expédier ».')) return;
    occupe = true; try { await avancer(l, 'En preparation'); } finally { occupe = false; }
  });
  // passe plusieurs commandes à l'étape suivante, et s'arrête à la première erreur
  async function avancer(l, statut) {
    var ok = 0;
    for (var j = 0; j < l.length; j++) { if (!await majCommande(l[j], { statut: statut })) break; l[j].status = statut; ok++; }
    setDB('dl_orders', orders.slice(0, 200)); refreshAdmin();
    if (ok === l.length) toast(ok > 1 ? ok + ' commandes mises à jour' : 'Commande mise à jour');
  }

  liste.addEventListener('input', function (ev) { var a = ev.target.closest('[data-i]'); if (a && ev.target.classList.contains('bo-suivi')) suivis[orders[+a.dataset.i].id] = ev.target.value; });
  liste.addEventListener('toggle', function (ev) { var a = ev.target.closest('[data-i]'); if (a) plis[orders[+a.dataset.i].id] = ev.target.open; }, true);
  liste.addEventListener('change', function (ev) { if (ev.target.classList.contains('bo-etape')) { var i = +ev.target.closest('[data-i]').dataset.i, v = ev.target.value, av = etape(orders[i]); ev.target.blur(); if (((v === 'En attente de paiement' && av !== 'payer') || av === 'expediee' || (v === 'Expediee' && !orders[i].tracking)) && !confirm(v === 'En attente de paiement' ? 'Remettre cette commande en « Pas encore payée » ?' : v === 'Expediee' ? 'Passer en « Expédiée » sans numéro de suivi ?' : 'Cette commande est déjà expédiée. Revenir en arrière ?')) return dessiner(); if (v === 'Payée' && etape(orders[i]) === 'payer') window.markOrderPaid(orders[i].id).then(dessiner); else window.setOrderStatus(i, v); } });
  // Corriger nom, téléphone, e-mail, adresse ou point relais, pour toutes les commandes du colis
  function coordonnees(g) {
    var o = g[0], d = document.createElement('div');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'bo-co-t');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:20px;overflow:auto';
    var champs = [['client_nom', 'Prénom et nom', o.name, 'text'], ['telephone', 'Téléphone', o.phone, 'tel'], ['email', 'E-mail', o.mail, 'email'], ['adresse', 'Adresse complète, avec le pays entre parenthèses', o.addr, 'text']];
    if (o.relais) champs.push(['point_relais', 'Point relais', o.relais, 'text']);
    d.innerHTML = '<form class="bo-carte" novalidate style="max-width:440px;width:100%;margin:auto"><h3 id="bo-co-t" style="margin-bottom:10px">Modifier les coordonnées</h3>' +
      (g.length > 1 ? '<p class="bo-petit" style="margin-bottom:10px">Pour les ' + g.length + ' commandes de ce colis.</p>' : '') +
      champs.map(function (x) { return '<label class="bo-lab">' + x[1] + '<input class="inp" style="width:100%;font-size:16px" type="' + x[3] + '" data-k="' + x[0] + '" value="' + h(x[2]) + '"></label>'; }).join('') +
      (o.imprime ? '<p style="margin-top:10px;padding:8px 11px;border-radius:8px;background:#fff4d6;color:#7a5200;font-size:13px;font-weight:600">La fiche est déjà imprimée : réimprimez-la après la correction.</p>' : '') +
      '<p data-err role="alert" style="color:#c62828;font-size:14px;margin:8px 0"></p><button type="submit" class="bo-go">Enregistrer</button><button type="button" class="bo-sec" style="width:100%;margin-top:8px" onclick="dlFermerModale()">Fermer</button></form>';
    document.body.appendChild(d); dlModale(d, function () { d.remove(); });
    var er = d.querySelector('[data-err]'), ok = d.querySelector('[type=submit]');
    d.querySelector('form').addEventListener('submit', async function (ev) {
      ev.preventDefault(); if (ok.disabled) return; er.textContent = '';
      var n = {}; champs.forEach(function (x) { var v = d.querySelector('[data-k=' + x[0] + ']').value.trim(); if (v !== String(x[2] || '').trim()) n[x[0]] = v; });
      if (!Object.keys(n).length) return dlFermerModale();
      if ('client_nom' in n && n.client_nom.length < 3) return er.textContent = 'Vérifiez le nom.';
      if ('telephone' in n && n.telephone.replace(/\D/g, '').length < 8) return er.textContent = 'Le numéro est incomplet.';
      if ('email' in n && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(n.email)) return er.textContent = 'L\'adresse e-mail n\'est pas bonne.';
      if ('adresse' in n && ((n.adresse.match(/\(([^()]*)\)\s*$/) || [])[1] || '') !== ((String(o.addr).match(/\(([^()]*)\)\s*$/) || [])[1] || '')) return er.textContent = 'Gardez le même pays à la fin, entre parenthèses : le prix de la livraison en dépend.';
      if ('point_relais' in n && !n.point_relais) return er.textContent = 'Indiquez le point relais.';
      ok.disabled = true;
      try {
        for (var q = 0; q < g.length; q++) {
          var c = Object.assign({}, n), y = g[q], e = etape(y);
          if (c.email) { c.email = c.email.toLowerCase(); if (e === 'payer') c.confirmation_envoyee = false; else if (y.facture) c.facture_envoyee = false; } // l'e-mail repart à la bonne adresse
          if (!await majCommande(y, c)) { dlFermerModale(); return; }
        }
      } finally { ok.disabled = false; }
      dlFermerModale(); toast(n.email ? 'Corrigé. L\'e-mail de commande repart à la bonne adresse.' : 'Coordonnées corrigées'); await syncFromSupabase(); refreshAdmin();
    });
  }
  var occupe = false;
  liste.addEventListener('click', async function (ev) {
    if (ev.target.closest('[data-plus]')) { montrees += 40; return dessiner(); }
    var b = ev.target.closest('[data-a]'); if (!b || occupe) return;
    var c = b.closest('[data-i]'), ids = c.dataset.ids.split(',').map(Number), g = orders.filter(function (y) { return ids.indexOf(y.db_id) >= 0; }), o = g[0], i = orders.indexOf(o); if (!o) return;
    occupe = true;
    try {
      switch (b.dataset.a) {
        case 'relancer': window.sendCardWhatsApp(b, 'remind', i); break;
        case 'suivi': window.sendCardWhatsApp(b, 'track', i); break;
        case 'bon': g.forEach(function (y) { window.printOrderSlip(orders.indexOf(y)); }); break;
        case 'refaire': for (var r = 0; r < g.length; r++) { if (!await majCommande(g[r], { picking_imprime_le: null })) return; g[r].imprime = null; } toast('Le Mac va réimprimer la fiche'); dessiner(); break;
        case 'coord': coordonnees(g); break;
        case 'payee': await window.markOrderPaid(o.id); break;
        case 'annuler': if (g.length > 1) { toast('Ce colis contient ' + g.length + ' commandes : cherchez celle à annuler par son numéro'); break; } await window.cancelAndRestockOrder(o.id); refreshAdmin(); break;
        case 'preparer': await avancer(g, 'En preparation'); break;
        case 'expedier':
          var s = c.querySelector('.bo-suivi'), v = s.value.trim();
          if (!v) { s.focus(); toast('Tapez d\'abord le numéro de suivi'); break; }
          s.blur();
for (var t = 0; t < g.length; t++) { var z = orders.findIndex(function (y) { return y.db_id === g[t].db_id; }); if (z < 0) continue; if (v === (orders[z].tracking || '')) await window.setOrderStatus(z, 'Expediee'); else if (await window.setTracking(z, v) === false) break; }
      }
    } finally { occupe = false; }
  });

  /* ---------- Chiffre d'affaires : uniquement l'argent encaissé ---------- */
  // Mêmes lignes et mêmes règles que l'export de la comptable (fonction export_comptable) : une seule source, un seul total.
  var ventes = null, luLe = 0, lecture = false, rappel = 0, periode = '7j', choisi = -1;
  async function parPages(requete) { // la base donne 1 000 lignes à la fois
    var tout = [];
    for (var p = 0; p < 60; p++) { var r = await requete().range(p * 1000, p * 1000 + 999); if (r.error) throw r.error; tout = tout.concat(r.data || []); if ((r.data || []).length < 1000) break; }
    return tout;
  }
  // force : tout relire (ouverture de l'onglet). Sinon : seulement les 3 derniers jours, bien plus rapide.
  async function chargerVentes(force) {
    if (typeof sb === 'undefined' || !sb) return;
    // au plus une lecture toutes les 0,7 s, sans jamais oublier la dernière
    if (lecture || (!force && Date.now() - luLe < 700)) { clearTimeout(rappel); rappel = setTimeout(function () { if (ouvert()) chargerVentes(force); }, 700); return; }
    lecture = true;
    try {
      var n = new Date(), y = n.getFullYear() - 1, partiel = !force && ventes, d0 = partiel ? jour(n, -3) : new Date(y, 0, 1);
      var debut = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
      var lus = await Promise.all([
        parPages(function () { return sb.rpc('export_comptable', { p_debut: debut, p_fin: (y + 1) + '-12-31' }).order('date_commande').order('commande'); }),
        parPages(function () { return sb.from('commandes').select('id,numero_commande,statut,created_at,articles').gte('created_at', d0.toISOString()).order('id'); })
      ]);
      var par = {}; lus[1].forEach(function (o) { par[o.numero_commande] = o; });
      var garde = partiel ? ventes.filter(function (v) { return v.x.date_commande < debut; }) : [];
      ventes = garde.concat(lus[0].map(function (x) {
        var o = par[x.commande] || {}, s = norme(x.statut), payee = !!x.date_encaissement;
        return { x: x, articles: Array.isArray(o.articles) ? o.articles : [], payee: payee, attente: !payee && /attente/.test(s), rembourser: payee && /annul/.test(s), le: o.created_at ? new Date(o.created_at) : new Date(x.date_commande + 'T12:00'), ttc: Number(x.total_ttc) || 0 };
      }));
      luLe = Date.now(); peindreVentes(); accueilMaj();
    } catch (e) { if (!ventes) vueCA.innerHTML = '<div class="bo-carte plein">Les chiffres n\'ont pas pu être lus. Vérifiez la connexion, puis appuyez à nouveau sur « Chiffres ».</div>'; }
    lecture = false;
  }
  function jour(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (n || 0)); }
  // début, fin, puis la même durée juste avant pour comparer
  function bornes(k) {
    var n = new Date(), a = jour(n), m = n.getMonth(), y = n.getFullYear();
    function moisAvant(d) { var x = new Date(d.getFullYear(), d.getMonth() - 1, 1), max = new Date(d.getFullYear(), d.getMonth(), 0).getDate(); return new Date(x.getFullYear(), x.getMonth(), Math.min(d.getDate(), max), d.getHours(), d.getMinutes()); }
    if (k === 'jour') return [a, n, jour(n, -7), new Date(n - 7 * 864e5), n.toLocaleDateString('fr-FR', { weekday: 'long' }) + ' dernier à la même heure'];
    if (k === '7j') return [jour(n, -6), n, jour(n, -13), new Date(n - 7 * 864e5), 'les 7 jours d\'avant'];
    if (k === 'mois') return [new Date(y, m, 1), n, new Date(y, m - 1, 1), moisAvant(n), 'le mois dernier à la même date'];
    if (k === 'avant') return [new Date(y, m - 1, 1), new Date(y, m, 1), new Date(y, m - 2, 1), new Date(y, m - 1, 1), 'le mois d\'avant'];
    return [new Date(y, 0, 1), n, new Date(y - 1, 0, 1), new Date(y - 1, m, n.getDate(), n.getHours()), 'l\'année dernière à la même date'];
  }
  function entre(a, b, f) { return (ventes || []).filter(function (v) { return v[f || 'payee'] && v.le >= a && v.le < b; }); }
  function somme(l, f) { return l.reduce(function (s, v) { return s + (Number(f(v)) || 0); }, 0); }
  function ttc(v) { return v.ttc; }
  function encaisse(k) { var b = bornes(k); return somme(entre(b[0], new Date(+b[1] + 1000)), ttc); }
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function barres(k, l, b) {
    var B = [], i, d;
    if (k === 'jour') for (i = 0; i < 24; i++) B.push([i + ' h', 0, 0]);
    else if (k === 'an') for (i = 0; i <= b[1].getMonth(); i++) B.push([MOIS[i], 0, 0]);
    else for (d = b[0]; d < b[1]; d = jour(d, 1)) B.push([d.toLocaleDateString('fr-FR', { weekday: k === '7j' ? 'short' : undefined, day: 'numeric', month: 'short' }), 0, 0]);
    l.forEach(function (v) { var x = k === 'jour' ? v.le.getHours() : k === 'an' ? v.le.getMonth() : Math.round((jour(v.le) - b[0]) / 864e5); if (B[x]) { B[x][1] += v.ttc; B[x][2]++; } });
    return B;
  }
  function peindreVentes() {
    if (!ventes) return;
    var b = bornes(periode), l = entre(b[0], b[1]), ca = somme(l, ttc), av = somme(entre(b[2], b[3]), ttc), B = barres(periode, l, b), max = Math.max.apply(null, B.map(function (x) { return x[1]; }).concat([1]));
    var evo = av > 0 ? Math.round((ca / av - 1) * 100) : null, pieces = 0, top = {};
    l.forEach(function (v) { v.articles.forEach(function (a) { var q = Number(a.qty || 1), n = a.nom || a.prod || 'Article'; pieces += q; top[n] = top[n] || [0, 0]; top[n][0] += q; top[n][1] += q * (Number(a.prix) || 0); }); });
    var att = (ventes || []).filter(function (v) { return v.attente; }), remb = entre(b[0], b[1], 'rembourser');
    var port = somme(l, function (v) { return v.x.port_ttc; }), ht = somme(l, function (v) { return v.x.total_ht; }), tva = somme(l, function (v) { return v.x.tva_20; }), avecFrais = l.filter(function (v) { return v.x.frais_paiement != null; }), frais = somme(avecFrais, function (v) { return v.x.frais_paiement; });
    var s = choisi >= 0 && B[choisi] ? B[choisi] : null, pas = periode === 'jour' ? 'heure' : periode === 'an' ? 'mois' : 'jour';
    var T = Object.keys(top).sort(function (x, y) { return top[y][0] - top[x][0] || top[y][1] - top[x][1]; }).slice(0, 5);
    var der = l.slice().sort(function (x, y) { return y.le - x.le; }).slice(0, 6);
    vueCA.innerHTML = '<div class="bo-filtres plein" role="group" aria-label="Période" style="margin-bottom:0">' + [['jour', 'Aujourd\'hui'], ['7j', '7 jours'], ['mois', 'Ce mois'], ['avant', 'Mois dernier'], ['an', 'Année']].map(function (x) { return '<button type="button" data-p="' + x[0] + '" aria-pressed="' + (x[0] === periode) + '">' + x[1] + '</button>'; }).join('') + '</div><div class="bo-esp"></div>' +
      '<div class="bo-carte plein"><div class="bo-petit">Chiffre d\'affaires encaissé, TTC</div><div class="bo-gros">' + euro(ca) + '</div>' +
        (evo === null ? '<span class="bo-petit">Pas encore de période précédente à comparer.</span>' : '<span class="bo-evo" style="' + (evo >= 0 ? 'background:#e3f0e4;color:#24602a' : 'background:#fbe6e4;color:#a3261d') + '">' + (evo > 0 ? '+' : evo < 0 ? '−' : '') + Math.abs(evo) + ' %</span><span class="bo-petit">par rapport à ' + b[4] + ' (' + euro(av) + ')</span>').replace('à le mois', 'au mois').replace('à les 7', 'aux 7') +
        '<div class="bo-graf" role="group" aria-label="Encaissé par ' + pas + '">' + B.map(function (x, i) { return '<button type="button" data-b="' + i + '" aria-pressed="' + (i === choisi) + '" aria-label="' + h(x[0]) + ' : ' + euro(x[1]) + '"><i style="height:' + (x[1] ? Math.max(2, x[1] / max * 100) : 0) + '%"></i></button>'; }).join('') + '</div>' +
        '<div class="bo-axe"><span>' + h(B[0][0]) + '</span><span>' + h(B[Math.floor((B.length - 1) / 2)][0]) + '</span><span>' + h(B[B.length - 1][0]) + '</span></div>' +
        '<div class="bo-lu" aria-live="polite">' + (s ? h(s[0]) + ' : ' + euro(s[1]) + ' · ' + s[2] + (s[2] > 1 ? ' commandes' : ' commande') : '<span class="bo-petit" style="font-weight:400">Appuyez sur une barre pour voir le détail.</span>') + '</div></div>' +
      '<div class="bo-duo plein"><div class="bo-carte"><span class="bo-petit">Commandes payées</span><b>' + l.length + '</b></div><div class="bo-carte"><span class="bo-petit">Panier moyen</span><b>' + euro(l.length ? ca / l.length : 0) + '</b></div><div class="bo-carte"><span class="bo-petit">Pièces vendues</span><b>' + pieces + '</b></div>' +
        '<button type="button" class="bo-carte" data-v="commandes:payer"><span class="bo-petit">Pas encore payé (' + att.length + ')</span><b>' + euro(somme(att, ttc)) + '</b></button></div>' +
      '<div class="bo-carte"><h3 style="margin-bottom:6px">Le détail</h3><table class="bo-tab"><tr><td>Pièces' + (somme(l, function (v) { return v.x.remise_ttc; }) ? '<small>remises déjà déduites</small>' : '') + '</td><td>' + euro(ca - port) + '</td></tr><tr><td>Livraison payée par les clientes</td><td>' + euro(port) + '</td></tr><tr class="tot"><td>Encaissé TTC</td><td>' + euro(ca) + '</td></tr>' +
        '<tr><td>Dont TVA (20 %)</td><td>' + euro(tva) + '</td></tr><tr><td>Chiffre d\'affaires hors taxes</td><td>' + euro(ht) + '</td></tr>' +
        (avecFrais.length ? '<tr><td>Frais de carte bancaire</td><td>− ' + euro(frais) + '</td></tr>' : '') + (remb.length ? '<tr><td>Dont annulées, à rembourser (' + remb.length + ')<small>encore comptées ici et chez la comptable</small></td><td>' + euro(somme(remb, ttc)) + '</td></tr>' : '') + '</table></div>' +
      '<div class="bo-carte"><h3 style="margin-bottom:6px">Meilleures ventes</h3>' + (T.length ? '<table class="bo-tab">' + T.map(function (n) { return '<tr><td>' + h(n) + '<small>' + top[n][0] + (top[n][0] > 1 ? ' vendues' : ' vendue') + '</small></td><td>' + euro(top[n][1]) + '</td></tr>'; }).join('') + '</table>' : '<p class="bo-petit">Aucune vente sur cette période.</p>') + '</div>' +
      '<div class="bo-carte plein"><h3 style="margin-bottom:6px">Derniers paiements</h3>' + (der.length ? '<table class="bo-tab">' + der.map(function (v) { return '<tr><td>' + h(v.x.client) + '<small>' + h(v.x.commande) + ' · ' + v.le.toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</small></td><td><strong>' + euro(v.ttc) + '</strong></td></tr>'; }).join('') + '</table>' : '<p class="bo-petit">Aucun paiement sur cette période.</p>') + '</div>' +
      '<p class="bo-petit plein" style="margin:0 4px 14px">Mêmes chiffres que l\'export pour la comptable : commandes payées, à la date de la commande. Les impayées et les essais ne comptent pas. Les remboursements se font dans Stripe et ne sont pas encore déduits.</p>';
  }
  vueCA.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-p],[data-b],[data-v]'); if (!b) return;
    if (b.dataset.v) return versCommandes(b.dataset.v);
    if (b.dataset.p) { periode = b.dataset.p; choisi = -1; } else choisi = choisi === +b.dataset.b ? -1 : +b.dataset.b;
    var f = vueCA.querySelector('.bo-filtres'), x = f ? f.scrollLeft : 0; peindreVentes(); vueCA.querySelector('.bo-filtres').scrollLeft = x;
  });
  function versCommandes(s) { var v = s.split(':'); if (v[1]) filtre = v[1]; if (rech && v[1]) rech.value = ''; aller(v[0]); dessiner(); }

  /* ---------- Modifier un code du live ---------- */
  window.boModifierCode = function (id) {
    var c = liveCodes.find(function (x) { return x.db_id === id; }); if (!c) return toast('Ce code n\'est plus dans la liste');
    var choix = { ref: c.ref, couleur: c.couleur || '', taille: c.size || 'Unique' }, d = document.createElement('div');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'bo-mc-t');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:20px;overflow:auto';
    d.innerHTML = '<form class="bo-carte" novalidate style="max-width:440px;width:100%;margin:auto"><h3 id="bo-mc-t" style="margin-bottom:4px">Modifier le code ' + h(c.code) + '</h3><p class="bo-aide" style="font-size:13px;color:#6b6460">Le numéro du code ne change pas. Le stock est corrigé tout seul.</p>' +
      '<label class="bo-lab">Pseudo TikTok<input class="inp" data-k="pseudo" autocomplete="off" autocapitalize="none" maxlength="60" style="width:100%;font-size:16px" value="' + h(c.pseudo) + '"></label>' +
      (c.ref ? '<label class="bo-lab">Pièce<select class="inp" data-k="ref" style="width:100%;font-size:16px"></select></label><div class="form-row-2"><label class="bo-lab" data-z="couleur">Couleur<select class="inp" data-k="couleur" style="width:100%;font-size:16px"></select></label><label class="bo-lab">Taille<select class="inp" data-k="taille" style="width:100%;font-size:16px"></select></label></div>' : '<p class="bo-petit" style="margin-top:12px">' + h(c.prod) + '</p>') +
      '<label class="bo-lab">Prix (€)<input class="inp" data-k="prix" inputmode="decimal" autocomplete="off" style="width:100%;font-size:16px" value="' + h(Number(c.price).toFixed(2).replace('.', ',')) + '"></label>' +
      '<p data-err role="alert" style="color:#b3261e;font-size:14px;font-weight:600;margin:10px 0 0"></p><button type="submit" class="bo-go">Enregistrer</button><button type="button" class="bo-sec" style="width:100%;margin-top:8px" onclick="dlFermerModale()">Annuler</button></form>';
    document.body.appendChild(d); dlModale(d, function () { d.remove(); });
    var k = function (n) { return d.querySelector('[data-k=' + n + ']'); }, er = d.querySelector('[data-err]'), ok = d.querySelector('[type=submit]'), perte = '';
    function reste(p, coul, t) { // la pièce déjà réservée par ce code compte comme disponible pour lui
      var col = (p.couleurs || []).find(function (x) { return x.nom === coul; }), n = (p.couleurs || []).length ? (col ? stockTaille(col, t) : 0) : Number(p.stock) || 0;
      return n + (p.id === c.ref && (coul || '') === (c.couleur || '') && t === c.size ? 1 : 0);
    }
    function option(v, txt, sel, non) { return '<option value="' + h(v) + '"' + (sel ? ' selected' : '') + (non && !sel ? ' disabled' : '') + '>' + h(txt) + '</option>'; }
    function listes() {
      if (!c.ref) return; var p = prods.find(function (x) { return x.id === choix.ref; }); if (!p) return;
      var T = (p.tailles || 'Unique').split(',').map(function (t) { return t.trim(); }).filter(Boolean), C = (p.couleurs || []).map(function (x) { return x.nom; });
      if (T.indexOf(choix.taille) < 0 && !(p.id === c.ref && choix.taille === c.size)) choix.taille = ''; if (T.indexOf(c.size) < 0 && p.id === c.ref) T.push(c.size);
      var dispo = function (coul) { return T.some(function (t) { return reste(p, coul, t) > 0; }); };
      if (C.length && C.indexOf(choix.couleur) < 0) choix.couleur = C.find(dispo) || C[0]; if (!C.length) choix.couleur = '';
      if (!choix.taille || reste(p, choix.couleur, choix.taille) < 1) choix.taille = T.find(function (t) { return reste(p, choix.couleur, t) > 0; }) || T[0];
      k('ref').innerHTML = prods.map(function (x) { return option(x.id, x.nom, x.id === choix.ref, totalStock(x) < 1 && x.id !== c.ref); }).join('');
      d.querySelector('[data-z=couleur]').style.display = C.length ? '' : 'none';
      k('couleur').innerHTML = C.map(function (x) { return option(x, x + (dispo(x) ? '' : ' (épuisée)'), x === choix.couleur, !dispo(x)); }).join('');
      k('taille').innerHTML = T.map(function (t) { var n = reste(p, choix.couleur, t); return option(t, t + (n > 0 ? '' : ' (épuisée)'), t === choix.taille, n < 1); }).join('');
    }
    listes();
    d.addEventListener('change', function (ev) {
      var n = ev.target.dataset.k; if (['ref', 'couleur', 'taille'].indexOf(n) < 0) return; choix[n] = ev.target.value; er.textContent = '';
      if (n === 'ref') { var p = prods.find(function (x) { return x.id === choix.ref; }); if (p) k('prix').value = (p.id === c.ref ? Number(c.price) : Number(p.prix)).toFixed(2).replace('.', ','); }
      listes();
    });
    d.querySelector('form').addEventListener('submit', async function (ev) {
      ev.preventDefault(); if (ok.disabled) return; er.textContent = '';
      var pseudo = k('pseudo').value.trim(), prix = Number(k('prix').value.replace(/[\s€]/g, '').replace(',', '.'));
      if (pseudo.replace(/[@\s]/g, '').length < 2) { k('pseudo').focus(); return er.textContent = 'Écrivez le pseudo TikTok.'; }
      if (!(prix > 0 && prix <= 10000)) { k('prix').focus(); return er.textContent = 'Vérifiez le prix.'; }
      var m = c.ref && window.dlMarge ? window.dlMarge(choix.ref, prix) : null, cle = choix.ref + '|' + prix;
      if (m && m.niveau === 'perte' && perte !== cle) { perte = cle; return er.textContent = 'À ce prix, vous vendez à perte. Appuyez encore sur Enregistrer pour confirmer.'; }
      ok.disabled = true; ok.textContent = 'Enregistrement…'; var r;
      try { r = await sb.rpc('modifier_code_live', { p_id: id, p_ref: choix.ref || null, p_couleur: choix.couleur || null, p_taille: choix.taille, p_pseudo: pseudo, p_prix: prix }); } catch (x) { r = { error: { message: '' } }; }
      ok.disabled = false; ok.textContent = 'Enregistrer';
      if (r.error) return er.textContent = r.error.code === 'P0001' ? r.error.message : 'Connexion interrompue. Regardez la liste avant de recommencer.';
      await syncFromSupabase(true); var neuf = liveCodes.find(function (x) { return x.db_id === id; });
      d.querySelector('form').innerHTML = '<h3 id="bo-mc-t" style="margin-bottom:8px">Code ' + h(c.code) + ' modifié</h3><p class="bo-art" style="margin:0 0 4px"><strong>' + h(r.data[0].pseudo) + '</strong><br>' + h(r.data[0].description) + ' (' + h(r.data[0].taille) + ') · ' + euro(r.data[0].montant) + '</p><p class="bo-petit">L\'ancienne étiquette n\'est plus bonne : jetez-la.</p><button type="button" class="bo-go" data-etq>Imprimer la nouvelle étiquette</button><button type="button" class="bo-sec" style="width:100%;margin-top:8px" onclick="dlFermerModale()">Fermer</button>';
      d.querySelector('[data-etq]').onclick = function () { if (neuf) imprimerEtiquetteLive(neuf); }; d.querySelector('[data-etq]').focus();
    });
  };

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
    var L = [[a, pl(a, 'colis à préparer', 'colis à préparer'), 'Payés par la cliente', 'commandes:preparer'], [b, pl(b, 'colis à expédier', 'colis à expédier'), 'Prêts, à déposer', 'commandes:expedier'],
      [c, pl(c, 'commande pas encore payée', 'commandes pas encore payées'), 'À relancer si besoin', 'commandes:payer'], [autres.retours, pl(autres.retours, 'retour à traiter', 'retours à traiter'), '', 'clientes'],
      [autres.avis, 'avis à valider', '', 'clientes'], [bas.length, pl(bas.length, 'pièce à réassortir', 'pièces à réassortir'), bas.slice(0, 3).map(function (p) { var s = totalStock(p); return p.nom + (s > 0 ? ' (reste ' + s + ')' : ' (épuisée)'); }).join(', ') + (bas.length > 3 ? '…' : ''), 'produits']];
    $('bo-faire').innerHTML = L.map(function (x) { return '<button type="button" data-v="' + x[3] + '"' + (x[0] ? '' : ' class="zero"') + '><span class="n">' + (x[0] === null ? '–' : x[0] || '✓') + '</span><span class="t">' + (x[0] === 0 ? (/^commande/.test(x[1]) ? 'Aucune commande en attente de paiement' : 'Aucun' + (/^pièce/.test(x[1]) ? 'e ' : ' ') + x[1]) : x[1]) + (x[2] && x[0] ? '<small>' + h(x[2]) + '</small>' : '') + '</span>' + svg('<path d="M9 5l7 7-7 7"/>') + '</button>'; }).join('');
    if (ventes) $('bo-ca').innerHTML = [['jour', 'Encaissé aujourd\'hui'], ['mois', 'Encaissé ce mois']].map(function (x) { return '<button type="button" class="bo-carte" data-p="' + x[0] + '"><span class="bo-petit">' + x[1] + '</span><b>' + euro(encaisse(x[0])) + '</b></button>'; }).join('');
    var so = $('bo-sommaire'); if (so) [['dl-retours', 'Retours', autres.retours], ['dl-admin-mkt', 'Avis', autres.avis]].forEach(function (x) { so.querySelector('[data-v=' + x[0] + ']').textContent = x[1] + (x[2] ? ' (' + x[2] + ')' : ''); });
    [['commandes', a + b], ['clientes', (autres.retours || 0) + (autres.avis || 0)]].forEach(function (x) {
      var t = tete.querySelector('[data-o=' + x[0] + ']'), e = t.querySelector('em'); if (e) e.remove();
      if (x[1]) t.insertAdjacentHTML('beforeend', '<em aria-label="' + x[1] + ' à traiter">' + x[1] + '</em>');
    });
  }
  $('bo-faire').addEventListener('click', function (ev) { var b = ev.target.closest('[data-v]'); if (b) versCommandes(b.dataset.v); });

  $('bo-ca').addEventListener('click', function (ev) { var b = ev.target.closest('[data-p]'); if (b) { periode = b.dataset.p; choisi = -1; aller('chiffres'); peindreVentes(); } });

  /* ---------- Branchement sur l'existant ---------- */
  var refreshOrig = window.refreshAdmin;
  window.refreshAdmin = function () {
    var r = refreshOrig.apply(this, arguments);
    $('a-prods').querySelectorAll(':scope>.row').forEach(function (row, i) { if (prods[i] && !row.querySelector('.bo-ph')) { var im = new Image(); im.className = 'bo-ph'; im.alt = ''; im.loading = 'lazy'; im.src = prods[i].image; row.insertBefore(im, row.firstChild); } });
    dessiner(); accueilMaj(); if (ouvert()) chargerVentes(); return r;
  };
  var etait = false;
  function etat() {
    var o = ouvert(); document.body.classList.toggle('bo-on', !!o);
    if (o && !etait) { aller(actif, false); dessiner(); accueilMaj(); compter(); window.scrollTo(0, 0); }
    etait = o;
    var d = $('bo-direct'), on = !!window.dlEnDirect; if (d.classList.contains('on') !== on) { d.classList.toggle('on', on); d.lastElementChild.textContent = on ? 'En direct' : 'Live éteint'; }
  }
  var mo = new MutationObserver(etat); mo.observe(page, { attributes: true, attributeFilter: ['class'] }); mo.observe(dash, { attributes: true, attributeFilter: ['style'] });
  setInterval(function () { etat(); if (ouvert()) compter(); }, 1000);
  aller(actif, false); etat();
})();

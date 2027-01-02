const SUPABASE_URL = 'https://' + 'gkubrzlkurovvrhjsbwt' + '.supabase.co';
const SUPABASE_KEY = 'sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG';
const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const HERO_DEF = '';
const PROD_DEF = '/img/photo-a-venir.svg';
// Une photo qui ne se charge pas est remplacée, jamais d'image cassée
document.addEventListener('error', function(e) { // secours : si Cloudflare ne répond pas, on reprend le fichier à la source
  const el = e.target, u = el && /^(IMG|VIDEO)$/.test(el.tagName || '') ? el.getAttribute('src') || '' : '';
  if (u.indexOf('/medias/') === 0) {
    e.stopImmediatePropagation(); el.src = SUPABASE_URL + '/storage/v1/object/public/' + u.slice(8);
    if (el.tagName === 'VIDEO') { const l = el.play(); if (l && l.catch) l.catch(function() {}); }
  }
}, true);
document.addEventListener('error', function(ev) {
  const im = ev.target; if (!im || im.tagName !== 'IMG' || im.dataset.secours || !im.closest('.card, .prod-detail, .dl-vignettes')) return;
  im.dataset.secours = '1'; im.src = PROD_DEF;
}, true);

const DEFAULT_PRODS = [];

function getDB(k, def) { // mémoire du téléphone : une valeur abîmée est remplacée par la valeur de départ
  try {
    const v = JSON.parse(localStorage.getItem(k));
    if (v === null || v === undefined) return def;
    if (Array.isArray(def)) return Array.isArray(v) ? v.filter(function(x) { return x !== null && x !== undefined; }) : def;
    if (def && typeof def === 'object' && (typeof v !== 'object' || Array.isArray(v))) return def;
    return v;
  } catch (e) { return def; }
}
function setDB(k, val) { try { localStorage.setItem(k, JSON.stringify(val)); } catch (e) { toast('Mémoire pleine'); } }

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
function parseColors(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string' && v.trim()) { try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  return [];
}
function totalStock(p) {
  const c = p && p.couleurs ? p.couleurs : [];
  return c.length ? c.reduce(function(s, x) { return s + (Number(x.stock) || 0); }, 0) : Number(p && p.stock) || 0;
}
function itemLabel(it) {
  return (it.nom || it.name || it.prod || 'Article') + ' (' + (it.size || it.taille || 'Unique') + (it.color ? ' / ' + it.color : '') + ')';
}

let prods = getDB('dl_prods', DEFAULT_PRODS);
let orders = getDB('dl_orders', []);
let liveCodes = getDB('dl_codes', []);
let promos = getDB('dl_promos', { LIVE10: 10 });
let cart = getDB('dl_cart', []);
let activePromo = null;
let selectedSize = '';
let editProdIndex = -1;
let editProdRef = null; // produit en cours de modification : { db_id, stock lu à l'ouverture }
let pageHistory = ['p-live'];
let tapCount = 0;
let tapTimer = null;

let anciennesCommandes = null; // au-delà des 1 000 dernières
function lireProduit(p) { // une ligne de la base → l'article tel que le site s'en sert
  return { db_id: p.id, id: p.ref_code || 'PRD-' + p.id, nom: p.nom, prix: p.prix, image: p.image_url || PROD_DEF, tailles: p.tailles || 'S,M,L', stock: Number(p.stock) || 0, en_live: !!p.en_vedette, desc: p.description || '', couleurs: parseColors(p.couleurs), cats: (p.categorie_ids || []).map(Number), details: p.details || {}, cree: p.created_at || '' };
}
// Une visiteuse ne lit que les articles, et une seule demande à la fois : un live très suivi ne sature pas la base.
// L'équipe (connectée à l'admin) lit aussi les codes live et les commandes.
let syncEnCours = null, syncLe = 0;
async function estEquipe() {
  const d = document.getElementById('a-dash');
  if (d && d.style.display === 'block') return true;
  try { return !!(await sb.auth.getSession()).data.session; } catch (e) { return false; }
}
async function syncFromSupabase(force) {
  if (!sb) return;
  const equipe = await estEquipe();
  if (equipe) return lireBase(true);
  if (syncEnCours) { if (!force) return syncEnCours; await syncEnCours; }
  if (!force && Date.now() - syncLe < 3000) return;
  syncEnCours = lireBase(false).finally(function() { syncEnCours = null; syncLe = Date.now(); });
  return syncEnCours;
}
async function lireBase(equipe) {
  const rien = { data: [] };
  try {
    const [resP, resC, resO] = await Promise.all([
      sb.from('produits').select('*').order('created_at', { ascending: false }),
      !equipe ? rien : sb.from('codes_live').select('*').eq('utilise', false).order('created_at', { ascending: false }),
      !equipe ? rien : sb.from('commandes').select('*').order('created_at', { ascending: false })
    ]);
    if (resP.data) catalogueCharge = true;
    if (resP.data && resP.data.length > 0) {
      prods = resP.data.map(lireProduit);
      if (editProdIndex >= 0 && editProdRef) editProdIndex = prods.findIndex(function(p) { return p.db_id === editProdRef.db_id; });
      setDB('dl_prods', prods);
      actualiserPrixPanier();
    }
    if (resC.data) {
      liveCodes = resC.data.map(function(c) {
        return { db_id: c.id, code: c.code, pseudo: c.pseudo_tiktok, prod: c.description, couleur: c.couleur || '', ref: c.produit_ref || '', cree: c.created_at, size: c.taille || 'Unique', price: c.montant };
      });
      setDB('dl_codes', liveCodes);
    }
    if (resO.data) {
      const lire = function(o) {
        return { db_id: o.id, id: o.numero_commande, date: new Date(o.created_at).toLocaleDateString('fr-FR'), name: o.client_nom || o.pseudo_tiktok, pseudo: o.pseudo_tiktok, mail: o.email || '', phone: o.telephone || '', addr: o.adresse || '', shipping: (o.livraison_mode || '') + (o.point_relais ? ' (' + o.point_relais + ')' : ''), items: o.articles || [], total: o.total, status: o.statut, tracking: o.tracking || '', cree: o.created_at, imprime: o.picking_imprime_le || null, colis: o.colis_ref || '', relais: o.point_relais || '', facture: o.facture_num || '', modif: o.modif_client || null };
      };
      // La base donne les 1 000 dernières : les plus anciennes sont lues une fois, puis gardées
      const recentes = resO.data.map(lire), limite = recentes.length ? recentes[recentes.length - 1].db_id : 0;
      if (recentes.length < 1000) anciennesCommandes = null;
      else if (!anciennesCommandes) {
        const vieilles = [];
        for (let p = 1; p < 60; p++) {
          const r = await sb.from('commandes').select('*').order('created_at', { ascending: false }).range(p * 1000, p * 1000 + 999);
          if (r.error) break;
          (r.data || []).forEach(function(o) { vieilles.push(lire(o)); });
          if ((r.data || []).length < 1000) { anciennesCommandes = vieilles; break; }
        }
      } else {
        const connues = new Set(anciennesCommandes.map(function(o) { return o.db_id; }));
        anciennesCommandes = orders.filter(function(o) { return o.db_id < limite && !connues.has(o.db_id); }).concat(anciennesCommandes);
      }
      const vues = new Set(recentes.map(function(o) { return o.db_id; }));
      orders = recentes.concat((anciennesCommandes || []).filter(function(o) { return !vues.has(o.db_id); }));
      setDB('dl_orders', orders.slice(0, 200));
    }
    renderAll();
    if (document.getElementById('a-dash') && document.getElementById('a-dash').style.display === 'block') refreshAdmin();
  } catch (err) { console.error('Erreur sync:', err); }
}

function zoneMessages() { // créée dès le départ : sinon les lecteurs d'écran n'annoncent pas le premier message
  const el = document.createElement('div'); el.className = 'toast-notif'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); return el;
}
zoneMessages();
const modales = []; // fenêtres ouvertes : Échap et « retour » ferment la dernière, Tab reste dedans
function dlModale(d, fermer) {
  const avant = document.activeElement; const m = { d: d, fermer: function() { fermer(); if (avant && avant.isConnected) avant.focus({ preventScroll: true }); } };
  modales.push(m); const b = d.querySelector('button'); if (b) b.focus();
}
function derniereModale() { while (modales.length && (!modales[modales.length - 1].d.isConnected || modales[modales.length - 1].d.style.display === 'none')) modales.pop(); return modales[modales.length - 1]; }
function dlFermerModale() { const m = derniereModale(); if (!m) return false; modales.pop(); m.fermer(); return true; }
window.addEventListener('keydown', function(ev) {
  const m = (ev.key === 'Escape' || ev.key === 'Tab') && derniereModale(); if (!m) return;
  ev.stopImmediatePropagation();
  if (ev.key === 'Escape') { ev.preventDefault(); return dlFermerModale(); }
  const l = Array.from(m.d.querySelectorAll('button:not([disabled]),a[href],input,select')); if (!l.length) return;
  const i = l.indexOf(document.activeElement); ev.preventDefault(); l[(i + (ev.shiftKey ? -1 : 1) + l.length) % l.length].focus();
}, true);
function viserTitre(zone) { // le lecteur d'écran repart du titre de la page affichée
  const t = zone && zone.querySelector('h1,h2,h3'); if (!t || zone.contains(document.activeElement)) return;
  if (!t.hasAttribute('tabindex')) { t.tabIndex = -1; t.style.outline = 'none'; }
  t.focus({ preventScroll: true });
}
function toast(msg) {
  let el = document.querySelector('.toast-notif');
  if (!el) el = zoneMessages();
  el.textContent = msg; el.classList.add('show');
  clearTimeout(el._fin); // un nouveau message n'est plus caché par la fin du précédent
  el._fin = setTimeout(function() { el.classList.remove('show'); }, Math.max(2800, String(msg).length * 60)); // le temps de lire
}

const hauteurs = {}; // position de défilement de chaque page, pour le bouton « retour »
// après la fin du chargement : fait plus tôt, la barre bleue de Safari (iPhone) peut rester bloquée
function declarerPageDepart() {
  setTimeout(function() {
    try { if (pageHistory.length === 1 && (!history.state || !history.state.dlPage)) history.replaceState({ dlPage: pageHistory[0] }, ''); } catch (e) {}
  }, 300);
}
if (document.readyState === 'complete') declarerPageDepart(); else window.addEventListener('load', declarerPageDepart);
function showPage(id) {
  hauteurs[pageHistory[pageHistory.length - 1]] = window.scrollY;
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
  const target = document.getElementById(id);
  if (target) {
    target.classList.add('active');
    if (pageHistory[pageHistory.length - 1] !== id) {
      pageHistory.push(id);
      try {
        const url = location.pathname + location.search; // sans l'ancre (#panier…), sinon le retour rouvrirait la même page
        if (location.hash || !history.state || !history.state.dlPage) history.replaceState({ dlPage: pageHistory[pageHistory.length - 2] || 'p-live' }, '', url);
        history.pushState({ dlPage: id }, '', url);
      } catch (e) {}
    }
  }
  window.scrollTo(0, 0);
  if (target && document.readyState === 'complete') viserTitre(target);
}

function goBack() {
  if (pageHistory.length > 1) {
    if (history.state && history.state.dlPage) { history.back(); return; } // la suite se passe dans « popstate »
    pageHistory.pop(); afficherPageSeule(pageHistory[pageHistory.length - 1]);
  } else { showPage('p-live'); }
}
function afficherPageSeule(id) {
  const cible = document.getElementById(id) || document.getElementById('p-live'); if (!cible) return;
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
  cible.classList.add('active');
}
/* Bouton « retour » du téléphone ou du navigateur : page précédente du site, à la même hauteur */
window.addEventListener('popstate', function(ev) {
  const id = ev.state && ev.state.dlPage; if (!id) return;
  if (dlFermerModale() || (window.dlFermerZoom && dlFermerZoom()) || (window.dlFermerVite && dlFermerVite()) || (window.dlFermerTaille && dlFermerTaille())) { // photo en grand ou conseil de taille : on ferme, sans changer de page
    history.pushState({ dlPage: pageHistory[pageHistory.length - 1] }, ''); return;
  }
  const guide = document.getElementById('dl-guide');
  if (guide && guide.style.display !== 'none') { // le guide des tailles est ouvert : on le ferme, sans changer de page
    guide.style.display = 'none';
    const ici = pageHistory[pageHistory.length - 1]; history.pushState({ dlPage: ici }, ''); return;
  }
  if (pageHistory.length > 1 && pageHistory[pageHistory.length - 2] === id) pageHistory.pop();
  else if (pageHistory[pageHistory.length - 1] !== id) pageHistory.push(id);
  afficherPageSeule(id);
  const h = hauteurs[id] || 0; window.scrollTo(0, h); setTimeout(function() { window.scrollTo(0, h); }, 30);
});

function handleLogoTap() {
  tapCount++; clearTimeout(tapTimer);
  if (tapCount >= 5) { tapCount = 0; showPage('p-admin'); toast('Accès Back-Office'); }
  else { tapTimer = setTimeout(function() { tapCount = 0; showPage('p-live'); }, 800); }
}

// Photos et vidéos servies par Cloudflare (allumé à la mise en ligne par cloudflare/copier-medias.mjs)
const MEDIAS_CLOUDFLARE = false;
const MEDIAS_SOURCE = SUPABASE_URL + '/storage/v1/object/public/';
function mediaSite(u) { return MEDIAS_CLOUDFLARE && typeof u === 'string' && u.indexOf(MEDIAS_SOURCE) === 0 ? '/medias/' + u.slice(MEDIAS_SOURCE.length) : u; }
function validImg(url, fallback) { if (!url || url.indexOf('unsplash.com') >= 0 || url.length < 15) return fallback; return mediaSite(url); }

function prixFR(n) { return (Number(n) || 0).toFixed(2).replace('.', ',') + ' €'; }

let catalogueCharge = false; // vrai dès que la base a répondu
function renderAll() {
  const cfg = getDB('dl_cfg', { banner: 'NOS LIVES SUR TIKTOK', heroTitle: "L'élégance à petits prix, en direct", heroImg: HERO_DEF });
  const hTitle = document.getElementById('hero-title-display'); const hb = document.getElementById('hero-banner');
  if (hTitle) hTitle.textContent = cfg.heroTitle;
  if (hb) {
    const bgUrl = validImg(cfg.heroImg, '');
    if (bgUrl) hb.style.backgroundImage = 'linear-gradient(rgba(22,22,22,0.35), rgba(22,22,22,0.65)), url("' + bgUrl + '")';
    else hb.style.backgroundImage = 'linear-gradient(135deg, #2c221e 0%, #5c3a3e 50%, #161616 100%)';
  }
  const liveGrid = document.getElementById('live-list'); const shopGrid = document.getElementById('shop-grid');
  const attente = prods.length ? '' : '<p style="grid-column:1/-1;color:#666;font-size:14px">' + (catalogueCharge ? 'Les prochaines pièces arrivent bientôt.' : 'Chargement des pièces…') + '</p>';
  if (liveGrid) { if (attente) liveGrid.innerHTML = attente; else poserGrille(liveGrid, prods.filter(function(p) { return p.en_live; }).map(function(p) { return cardHTML(p); })); }
  if (shopGrid && (attente || !window.dlCollection)) { if (attente) shopGrid.innerHTML = attente; else poserGrille(shopGrid, prods.map(function(p) { return cardHTML(p); })); } // ensuite, collection.js s'en charge (filtres)
  updateCartUI();
}

// Met à jour une grille sans clignotement : les cartes inchangées restent en place, les photos déjà chargées sont gardées
function poserGrille(grille, codes) {
  const avant = {}, photos = {};
  Array.from(grille.children).forEach(function(n) {
    if (n._code && !n.dataset.dlPart && codes.indexOf(n._code) >= 0) (avant[n._code] = avant[n._code] || []).push(n);
    else { n.querySelectorAll('.card-img img, .photo-panier img').forEach(function(im) { if (im.complete && im.naturalWidth) { const u = im.getAttribute('src'); (photos[u] = photos[u] || []).push(im); } }); }
  });
  const apres = codes.map(function(code) {
    if (avant[code] && avant[code].length) return avant[code].shift();
    const t = document.createElement('template'); t.innerHTML = code; const n = t.content.firstElementChild; n._code = code;
    n.querySelectorAll('.card-img img, .photo-panier img').forEach(function(im) { const l = photos[im.getAttribute('src')]; if (l && l.length) { const g = l.shift(); g.alt = im.alt; im.replaceWith(g); } });
    return n;
  });
  if (apres.length !== grille.childNodes.length || apres.some(function(n, i) { return grille.childNodes[i] !== n; })) grille.replaceChildren.apply(grille, apres);
}
// Petite photo d'une couleur (la même partout : cartes, fiche, barre du bas, ajout rapide) ; '' s'il n'y a pas de photo
function miniCouleur(p, c) {
  const ph = validImg(c.mini || c.image || ((p.couleurs || []).length === 1 ? p.image : ''), '');
  return ph ? '<img class="' + (c.mini ? 'seule' : 'serre ' + esc((window.dlGenre ? dlGenre(p) : '') || 'robe')) + '" src="' + esc(ph) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
}
function avecMinis(p) { return (p.couleurs || []).some(function(c) { return miniCouleur(p, c); }); } // une miniature par couleur dès qu'une photo existe
function cardHTML(p) {
  const cols = p.couleurs || [];
  const imgUrl = validImg(p.image || (cols[0] && cols[0].image), PROD_DEF);
  const enPhoto = avecMinis(p);
  const sw = cols.length ? '<div class="card-swatches">' + cols.map(function(c) { return '<i title="' + esc(c.nom) + '" class="' + (enPhoto ? 'dl-mini ' : '') + (Number(c.stock) <= 0 ? 'soldout' : '') + '" style="background:' + esc(c.hex || '#ccc') + '">' + miniCouleur(p, c) + '</i>'; }).join('') + '</div>' : '';
  return '<div class="card" onclick="openDetail(\'' + p.id + '\')">' + (p.en_live ? '<span class="badge-live">' + (window.dlEnDirect ? 'EN LIVE' : 'VU EN LIVE') + '</span>' : '') +
    '<div class="card-img"><img src="' + imgUrl + '" alt="' + esc(p.nom) + '" loading="lazy" decoding="async"></div>' +
    '<div style="padding:12px 12px 0"><h3 style="font-size:16px;margin-bottom:4px">' + esc(p.nom) + '</h3>' +
    '<p style="font-weight:700;color:var(--rose)">' + prixFR(p.prix) + '</p>' + sw +
    '<button class="btn" style="width:100%;margin-top:10px" aria-label="Voir l\'article : ' + esc(p.nom) + '">Voir l\'article</button></div></div>';
}

let currentProd = null;
let selectedColorIdx = 0;

const ORDRE_TAILLES = ['XXS', 'XS', 'S', 'S/M', 'M', 'M/L', 'L', 'L/XL', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL'];
function trierTailles(liste) { // S, M, L… ou 36, 38, 40…, quel que soit l'ordre de saisie
  const rang = function(t) { const i = ORDRE_TAILLES.indexOf(String(t).toUpperCase()); return i >= 0 ? i : (/^\d+/.test(t) ? 100 + parseInt(t, 10) : 9999); };
  return liste.map(function(t, i) { return [t, i]; }).sort(function(a, b) { return rang(a[0]) - rang(b[0]) || a[1] - b[1]; }).map(function(x) { return x[0]; });
}
function openDetail(id) {
  const p = prods.find(function(x) { return x.id === id; }); if (!p) return;
  if (!document.getElementById('prod-detail-box')) { location.href = '/?produit=' + encodeURIComponent(id); return; } // depuis la page des lives
  currentProd = p;
  const cols = p.couleurs || [];
  const firstAvail = cols.findIndex(function(c) { return Number(c.stock) > 0; });
  selectedColorIdx = cols.length ? (firstAvail >= 0 ? firstAvail : 0) : 0;
  const imgUrl = validImg(cols.length && cols[selectedColorIdx].image ? cols[selectedColorIdx].image : (p.image || ''), PROD_DEF);
  const sizeArr = trierTailles((p.tailles || 'Unique').split(',').map(function(s) { return s.trim(); }).filter(Boolean));
  selectedSize = sizeArr[0] || 'Unique';
  const sizeBtns = sizeArr.map(function(s, idx) { return '<button type="button" class="size-btn ' + (idx === 0 ? 'active' : '') + '" onclick="selectSize(this, \'' + s + '\')">' + s + '</button>'; }).join('');
  const avecPhotos = avecMinis(p);
  const colorBlock = cols.length
    ? '<p style="font-size:13px;font-weight:700;margin-top:10px">Couleur : <span id="color-name"></span></p><div class="color-group">' +
      cols.map(function(c, i) { return '<button type="button" class="color-btn' + (avecPhotos ? ' photo' : '') + '" data-i="' + i + '" title="' + esc(c.nom) + '" aria-label="' + esc(c.nom) + '" style="background:' + esc(c.hex || '#ccc') + '" onclick="selectColor(' + i + ')">' + miniCouleur(p, c) + '</button>'; }).join('') +
      '</div><p id="color-stock" class="color-stock"></p>'
    : '';
  document.getElementById('prod-detail-box').innerHTML = '<div class="prod-detail"><img id="detail-img" src="' + imgUrl + '" alt="' + esc(p.nom) + '"><div><span class="tag">' + p.id + '</span><h2 style="margin-top:10px">' + esc(p.nom) + '</h2><h3 style="color:var(--rose);margin:8px 0">' + prixFR(p.prix) + '</h3><p style="color:#555;margin-bottom:14px">' + esc(p.desc || 'Pièce exclusive sélectionnée pour nos lives.') + '</p>' + colorBlock + '<p style="font-size:13px;font-weight:700">Choisir la taille :</p><div class="size-group">' + sizeBtns + '</div><button id="btn-add-cart" class="btn" style="width:100%" onclick="addToCart(\'' + p.id + '\')">Ajouter au panier</button></div></div>';
  if (cols.length) updateColorUI();
  else if (Number(p.stock) <= 0) { const b = document.getElementById('btn-add-cart'); if (b) { b.disabled = true; b.textContent = 'Épuisé'; } }
  showPage('p-detail');
}

function selectColor(i) { selectedColorIdx = i; if (currentProd) currentProd._couleurVue = true; updateColorUI(); if (currentProd) delete currentProd._couleurVue; }

function updateColorUI() {
  const p = currentProd; if (!p) return;
  const cols = p.couleurs || []; const c = cols[selectedColorIdx]; if (!c) return;
  document.querySelectorAll('#prod-detail-box .color-btn').forEach(function(b) {
    const i = Number(b.getAttribute('data-i'));
    b.classList.toggle('active', i === selectedColorIdx);
    b.classList.toggle('soldout', Number(cols[i].stock) <= 0);
  });
  const nameEl = document.getElementById('color-name'); if (nameEl) nameEl.textContent = c.nom;
  const img = document.getElementById('detail-img');
  const u = validImg(c.image || p.image || '', PROD_DEF); if (img && u) img.src = u;
  if (c.tailles) {
    let premiere = null, choixOk = false;
    document.querySelectorAll('#prod-detail-box .size-btn').forEach(function(b) {
      const s = b.textContent.trim(); const q = stockTaille(c, s);
      b.disabled = q <= 0; b.classList.toggle('soldout', q <= 0); b.title = q <= 0 ? 'Épuisé' : '';
      if (q > 0 && premiere === null) premiere = b;
      if (s === selectedSize && q > 0) choixOk = true;
    });
    if (!choixOk && premiere) { const perdue = selectedSize; selectedSize = premiere.textContent.trim(); if (p._couleurVue) toast('Taille ' + perdue + ' épuisée en ' + c.nom + ' : taille ' + selectedSize + ' choisie, vérifiez-la'); document.querySelectorAll('#prod-detail-box .size-btn').forEach(function(b) { b.classList.toggle('active', b === premiere); }); }
  }
  const st = c.tailles ? stockTaille(c, selectedSize) : (Number(c.stock) || 0);
  const stEl = document.getElementById('color-stock');
  if (stEl) { stEl.textContent = st <= 0 ? (c.tailles && Number(c.stock) > 0 ? 'Épuisé dans cette taille' : 'Épuisé dans cette couleur') : (st <= 3 ? 'Dernières pièces' : 'En stock'); stEl.classList.toggle('low', st <= 3); }
  const btn = document.getElementById('btn-add-cart');
  if (btn) { btn.disabled = st <= 0; btn.style.opacity = st <= 0 ? '.5' : ''; }
}

function selectSize(btn, s) { if (btn.disabled) return; selectedSize = s; document.querySelectorAll('.size-btn').forEach(function(b) { b.classList.remove('active'); }); btn.classList.add('active'); if (currentProd && (currentProd.couleurs || []).length) updateColorUI(); }
function stockTaille(col, size) {
  if (col && col.tailles && Object.prototype.hasOwnProperty.call(col.tailles, size)) return Number(col.tailles[size]) || 0;
  return col ? (Number(col.stock) || 0) : 0;
}
function addToCart(id) {
  const p = prods.find(function(x) { return x.id === id; }); if (!p) return;
  const cols = p.couleurs || [];
  const item = { id: p.id, nom: p.nom, prix: Number(p.prix), size: selectedSize || 'Unique', qty: 1 };
  if (cols.length) {
    const col = cols[selectedColorIdx];
    if (!col || Number(col.stock) <= 0) return toast('Cette couleur est épuisée');
    const dispo = stockTaille(col, item.size);
    if (dispo <= 0) return toast('Cette taille est épuisée dans cette couleur');
    const already = cart.filter(function(x) { return x.id === p.id && x.color === col.nom && (!col.tailles || x.size === item.size); }).length;
    if (already >= dispo) return toast('Stock insuffisant pour cette taille');
    item.color = col.nom;
  } else if (cart.filter(function(x) { return x.id === p.id; }).length >= Number(p.stock)) return toast(Number(p.stock) > 0 ? 'Stock insuffisant pour cet article' : 'Cet article est épuisé');
  cart.push(item); setDB('dl_cart', cart); updateCartUI(); toast('Ajouté au panier !');
}
function actualiserPrixPanier() { // le panier gardé sur le téléphone suit les prix du moment
  let change = false;
  cart.forEach(function(it) {
    const p = prods.find(function(x) { return x.id === it.id; });
    if (p && Number(p.prix) !== Number(it.prix)) { it.prix = Number(p.prix); change = true; }
  });
  if (change) { setDB('dl_cart', cart); toast('Le prix d\'un article de votre panier a été mis à jour'); }
}
function ligneEpuisee(idx) { // pièce du panier vendue, retirée du site ou dont la taille n'existe plus
  const it = cart[idx]; if (!it || !catalogueCharge || it.expire || /^\d{1,3}$/.test(it.id)) return false;
  const p = prods.find(function(x) { return x.id === it.id; }); if (!p) return true;
  const cols = p.couleurs || [], col = cols.find(function(c) { return c.nom === it.color; });
  if (cols.length && !col) return true;
  const tailles = String(p.tailles || '').split(',').map(function(t) { return t.trim(); }).filter(Boolean);
  if (tailles.length && it.size !== 'Unique' && tailles.indexOf(it.size) < 0) return true;
  const memes = cart.slice(0, idx + 1).filter(function(x) { return x.id === it.id && (!cols.length || (x.color === it.color && (!col.tailles || x.size === it.size))); }).length;
  return memes > (cols.length ? stockTaille(col, it.size) : (Number(p.stock) || 0));
}
function removeFromCart(idx) { cart.splice(idx, 1); setDB('dl_cart', cart); updateCartUI(); }
function addExpressItem() { const ref = document.getElementById('exp-ref').value.trim().toLowerCase(); const pos = liveCodes.findIndex(item => item.code.toLowerCase() === ref); if (pos === -1) return toast('Code Live introuvable ou déjà utilisé'); recoverLiveItem(pos); }
function remisePromo(sub) { return activePromo ? Math.round((sub - Math.round(sub * (100 - activePromo.pct) + 1e-6) / 100) * 100) / 100 : 0; } // même arrondi que le serveur
// panier modifié dans un autre onglet : on repart du plus récent
function relirePanier() { const l = getDB('dl_cart', []); if (Array.isArray(l) && JSON.stringify(l) !== JSON.stringify(cart)) { cart = l; updateCartUI(); } }
window.addEventListener('storage', function(ev) { if (ev.key === 'dl_cart') relirePanier(); });
document.addEventListener('visibilitychange', function() { if (!document.hidden) relirePanier(); });
async function applyPromo() {
  const code = document.getElementById('promo-inp').value.trim().toUpperCase(); if (!code || !sb) return;
  const mailEl = document.getElementById('o-mail');
  const r = await sb.rpc('verifier_promo', { p_code: code, p_email: mailEl ? mailEl.value.trim() : null });
  if (r.error) { if (activePromo && activePromo.code !== code) { document.getElementById('promo-inp').value = activePromo.code; return toast(r.error.message + '. Le code ' + activePromo.code + ' reste appliqué.'); } activePromo = null; updateCartUI(); return toast(r.error.message); }
  activePromo = { code: code, pct: Number(r.data) }; updateCartUI(); toast('Code promo appliqué : -' + Number(r.data) + '%');
}

function photoPanier(it) { // la photo de la pièce du panier, dans la couleur choisie
  let p = prods.find(function(x) { return x.id === it.id; }), couleur = it.color;
  if (!p) { // pièce du live : son nom est « Pièce – Couleur (042) »
    const nom = String(it.nom || '').replace(/ \([^()]*\)$/, '').trim(), memes = [];
    prods.forEach(function(x) {
      if (x.nom === nom) memes.push([x, '']);
      (x.couleurs || []).forEach(function(c) { if (x.nom + ' – ' + c.nom === nom) memes.push([x, c.nom]); });
    });
    if (memes.length !== 1) return catalogueCharge ? PROD_DEF : '';
    p = memes[0][0]; couleur = memes[0][1];
  }
  const cols = p.couleurs || [], col = cols.find(function(c) { return c.nom === couleur; });
  return validImg((col && col.image) || p.image || (cols[0] && cols[0].image), PROD_DEF);
}
function lignePanierHTML(it, idx) {
  const photo = photoPanier(it);
  return '<div class="row"><span class="photo-panier">' + (photo ? '<img src="' + esc(photo) + '" alt="" decoding="sync">' : '') + '</span>' +
    '<span style="flex:1;min-width:0"><strong>' + esc(it.nom) + '</strong> (' + esc(it.size) + (it.color ? ' / ' + esc(it.color) : '') + ') — ' + prixFR(it.prix) + (ligneEpuisee(idx) ? '<br><strong style="color:var(--rose);font-size:12px">Plus disponible : retirez-la pour commander</strong>' : '') + '</span>' +
    '<button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" aria-label="Retirer du panier" onclick="removeFromCart(' + idx + ')">✕</button></div>';
}
function updateCartUI() {
  const cnt = document.getElementById('c-cnt'); if (cnt) cnt.textContent = cart.length;
  const box = document.getElementById('cart-items'); if (!box) return;
  if (cart.length) document.getElementById('p-cart').classList.remove('dl-confirmee'); // nouvelle pièce : le formulaire revient
  if (cart.length) poserGrille(box, cart.map(lignePanierHTML)); // les photos déjà affichées restent en place
  else box.innerHTML = '<p style="color:#666;font-size:13px">Votre panier est vide.</p>';
  const sub = cart.reduce(function(s, it) { return s + Number(it.prix); }, 0);
  const disc = remisePromo(sub);
  const shipSel = document.getElementById('ship-mode');
  let ship = shipSel ? Number(shipSel.value) : 4.90;
  if (sub - disc >= 100) ship = Math.max(0, ship - 4.90); // le point relais est offert ; un autre mode : la différence
  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  const discRow = document.getElementById('cart-disc-row');
  if (disc > 0) { discRow.style.display = 'block'; document.getElementById('cart-disc').textContent = disc.toFixed(2); } else { discRow.style.display = 'none'; }
  if (!cart.length) ship = 0; // rien à livrer
  document.getElementById('cart-ship').textContent = ship.toFixed(2);
  document.getElementById('cart-tot').textContent = Math.max(0, sub - disc + ship).toFixed(2);
}

function remonter() { window.scrollTo({ top: 0, behavior: 'instant' }); }
// La confirmation remplace le formulaire : le numéro de commande est tout de suite sous les yeux, sur tous les téléphones
function afficherCommande(d) {
  const box = document.getElementById('pay-box'); if (!box) return;
  document.getElementById('pay-id').textContent = d.numero;
  document.getElementById('pay-amt').textContent = prixFR(d.total);
  document.getElementById('pay-mail').textContent = d.email;
  box.style.display = 'block'; document.getElementById('p-cart').classList.add('dl-confirmee');
  remonter(); viserTitre(box);
}
let commandeEnCours = false;
let commandeIncertaine = null; // envoyée juste avant une coupure de réseau : on vérifie avant de la renvoyer
async function commandeRecue(numero) { // true = reçue, false = non reçue, null = pas de réseau
  try { const r = await sb.rpc('get_order_tracking', { p_query: numero }); return r.error ? null : !!(r.data && r.data.length); } catch (e) { return null; }
}
async function checkout() {
  if (commandeEnCours) return; // double appui sur le bouton
  if (!cart.length) return toast('Votre panier est vide');
  if (!sb) return toast('Connexion impossible : rechargez la page. Votre panier est gardé.');
  if (cart.some(function(x, i) { return ligneEpuisee(i); })) { document.getElementById('cart-items').scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Une pièce de votre panier n\'est plus disponible : retirez-la pour commander'); }
  if (!document.getElementById('o-cgv').checked) return toast('Veuillez accepter les CGV');
  const fname = document.getElementById('o-fname').value.trim(); const lname = document.getElementById('o-lname').value.trim();
  const pseudo = document.getElementById('o-pseudo').value.trim(); const phone = document.getElementById('o-phone').value.trim();
  const mail = document.getElementById('o-mail').value.trim(); const addr = document.getElementById('o-addr').value.trim();
  const zip = document.getElementById('o-zip').value.trim(); const city = document.getElementById('o-city').value.trim();
  const country = document.getElementById('o-country').value;
  const duLive = cart.some(function(x) { return x.expire || /^\d{1,3}$/.test(String(x.id)); }); // le pseudo ne sert que pour une pièce du live
  if (duLive && !pseudo) { document.getElementById('o-pseudo').focus(); return toast('Indiquez votre pseudo TikTok : il est lié à votre code live'); }
  const premierVide = ['o-fname', 'o-lname', 'o-phone', 'o-mail', 'o-addr', 'o-zip', 'o-city'].map(function(i) { return document.getElementById(i); }).find(function(el) { return !el.value.trim(); });
  if (premierVide) { premierVide.focus(); return toast('Remplissez tous les champs obligatoires (*)'); }
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(mail)) { document.getElementById('o-mail').focus(); return toast('Vérifiez votre adresse e-mail'); }
  const faute = fauteEmail(mail);
  if (faute) { document.getElementById('o-mail').focus(); return toast('Vérifiez votre e-mail : vouliez-vous écrire ' + faute + ' ?'); }
  if (country === 'France' && !/^\d{5}$/.test(zip)) { document.getElementById('o-zip').focus(); return toast('Le code postal doit avoir 5 chiffres'); }
  if (phone.replace(/\D/g, '').length < (country === 'France' ? 10 : 8)) { document.getElementById('o-phone').focus(); return toast('Vérifiez votre numéro de téléphone'); }
  const shipSel = document.getElementById('ship-mode');
  const shipLabel = shipSel.options[shipSel.selectedIndex].getAttribute('data-label') || 'Livraison';
  // Point relais : obligatoire avec Mondial Relay, jamais envoyé avec un autre transporteur
  const mondial = /Mondial Relay/i.test(shipLabel), pickup = /Chronopost.*Relais/i.test(shipLabel);
  const relay = mondial ? document.getElementById('o-relay').value.trim() : (pickup ? ((document.getElementById('o-pickup') || {}).value || '').trim().slice(0, 120) : '');
  if (mondial && !relay) { document.getElementById('relay-helper').scrollIntoView({ behavior: 'smooth' }); return toast('Choisissez votre point relais sur la carte'); }
  const totEl = document.getElementById('cart-tot');
  const total = Number(totEl.dataset.v || String(totEl.textContent).replace(',', '.'));
  if (duLive && cart.some(function(x) { return x.expire && !x.jeton; })) { // pièce récupérée avant la mise à jour : on redemande son ticket
    commandeEnCours = true;
    try { for (const x of cart) if (x.expire && !x.jeton) { const t = await sb.rpc('recuperer_code_live', { p_code: String(x.id), p_pseudo: pseudo }); if (t.data && t.data[0]) x.jeton = t.data[0].jeton; } setDB('dl_cart', cart); } catch (e) {}
    commandeEnCours = false;
  }
  let cmdId = (typeof window.dlNumeroPret === 'function' && window.dlNumeroPret()) || 'TIK-' + Math.floor(100000 + Math.random() * 900000);
  const fullAddr = addr + ', ' + zip + ' ' + city + ' (' + country + ')';
  const newOrder = { id: cmdId, date: new Date().toLocaleDateString('fr-FR'), name: fname + ' ' + lname, pseudo: pseudo, mail: mail, phone: phone, addr: fullAddr, shipping: shipLabel + (relay ? ' - Relais: ' + relay : ''), items: cart.slice(), total: total, status: 'En attente de paiement', tracking: '' };
  if (sb) {
    let error = null;
    commandeEnCours = true;
    const bouton = document.querySelector('#p-cart button[onclick="checkout()"]'), texteBouton = bouton ? bouton.textContent : '';
    if (bouton) { bouton.textContent = 'Un instant, commande en cours…'; bouton.setAttribute('aria-busy', 'true'); }
    const empreinte = JSON.stringify([newOrder.items, mail, fullAddr, shipLabel, relay]);
    const reseau = function(e) { return !!e && (!e.code || /fetch|network|load failed|abort|timed? ?out/i.test(e.message || '')); }; // une vraie réponse de la base a toujours un code
    let dejaRecue = false;
    try {
      if (commandeIncertaine && commandeIncertaine.empreinte === empreinte) {
        cmdId = newOrder.id = commandeIncertaine.id;
        dejaRecue = await commandeRecue(cmdId);
        if (dejaRecue === null) error = { message: 'reseau' };
      }
      for (let essai = 0; !dejaRecue && !error && essai < 4; essai++) {
        if (typeof window.dlPasseCommande === 'function') await window.dlPasseCommande(cmdId);
        ({ error } = await sb.from('commandes').insert([{ numero_commande: cmdId, client_nom: newOrder.name, pseudo_tiktok: pseudo, telephone: phone, email: mail, articles: newOrder.items, livraison_mode: shipLabel, point_relais: relay, adresse: fullAddr, total: total, statut: 'En attente de paiement', code_promo: activePromo ? activePromo.code : null }]));
        if (!error || error.code !== '23505') break; // numéro déjà pris : on en tire un autre
        error = null; cmdId = 'TIK-' + Math.floor(100000 + Math.random() * 900000); newOrder.id = cmdId;
        if (essai === 3) error = { code: '23505' };
      }
    } catch (e) { error = { message: 'reseau' }; }
    if (reseau(error)) { // coupure : la commande est peut-être bien arrivée
      commandeIncertaine = { id: cmdId, empreinte: empreinte };
      for (let k = 0; k < 2 && error; k++) {
        await new Promise(function(ok) { setTimeout(ok, 1200); });
        if (await commandeRecue(cmdId) === true) error = null;
      }
      if (error) error = { code: 'P0001', message: 'Connexion interrompue. Votre panier est gardé : vérifiez votre réseau et réessayez.' };
    }
    if (!error) commandeIncertaine = null;
    else if (error.code !== 'P0001') error = { message: 'La commande n\'a pas pu être enregistrée. Réessayez, ou écrivez-nous à commandes@discount-live.fr.' };
    commandeEnCours = false;
    if (bouton) { bouton.textContent = texteBouton; bouton.removeAttribute('aria-busy'); }
    if (!error && typeof window.dlPasseUtilise === 'function') window.dlPasseUtilise();
    if (error) { toast('⚠️ ' + error.message); return; }
  }
  orders.unshift(newOrder); setDB('dl_orders', orders.slice(0, 200));
  cart = []; activePromo = null; document.getElementById('promo-inp').value = ''; setDB('dl_cart', cart); updateCartUI();
  window._dlPaiement = { numero: cmdId, email: mail, total: total, fin: Date.now() + 2 * 3600e3 };
  setDB('dl_paiement', window._dlPaiement); // gardé 2 h sur ce téléphone, pour reprendre un paiement abandonné
  if (typeof window.dlSeSouvenir === 'function') window.dlSeSouvenir();
  if (document.activeElement) document.activeElement.blur(); // ferme le clavier
  afficherCommande(window._dlPaiement);
  setTimeout(remonter, 400); // une fois le clavier fermé
  toast('Commande enregistrée : redirection vers le paiement…');
  if (typeof window.dlPayer === 'function') window.dlPayer();
}

function searchCode() { const q = document.getElementById('q-code').value.trim().toLowerCase(); const box = document.getElementById('search-result-box'); box.style.display = 'block'; runSearch(q, box); }
function searchCodeFromPage() { const q = document.getElementById('q-code-page').value.trim().toLowerCase(); let box = document.getElementById('page-search-res'); if (!box) { box = document.createElement('div'); box.id = 'page-search-res'; box.style.marginTop = '14px'; document.querySelector('#p-code-live .box').appendChild(box); } runSearch(q, box); }
function runSearch(q, container) {
  if (!q) { container.innerHTML = '<p>Veuillez saisir un pseudo ou un code.</p>'; return; }
  const codeIdx = liveCodes.findIndex(function(c) { return c.code.toLowerCase() === q || c.pseudo.toLowerCase() === q; });
  if (codeIdx >= 0) { const fc = liveCodes[codeIdx]; container.innerHTML = '<div class="box" style="margin-top:10px"><p><strong>' + fc.code + ' (' + fc.pseudo + ') :</strong> ' + fc.prod + ' (Taille ' + fc.size + ') — <strong>' + fc.price + ' €</strong></p><button class="btn" style="margin-top:10px" onclick="recoverLiveItem(' + codeIdx + ')">Récupérer dans mon panier</button></div>'; return; }
  const fo = orders.find(function(o) { return o.id.toLowerCase() === q || o.name.toLowerCase().indexOf(q) >= 0 || (o.tracking && o.tracking.toLowerCase() === q); });
  if (fo) { container.innerHTML = '<div class="box" style="margin-top:10px"><p><strong>Commande ' + fo.id + '</strong> — Statut : <span class="tag">' + fo.status + '</span></p>' + (fo.tracking ? '<p style="margin-top:6px">Suivi colis : <strong>' + fo.tracking + '</strong></p>' : '') + '</div>'; return; }
  container.innerHTML = '<p style="color:#666">Aucun panier Live ou commande trouvé pour cette recherche.</p>';
}
async function recoverLiveItem(idx) {
  const fc = liveCodes[idx]; if (!fc) return;
  cart.push({ id: fc.code, nom: fc.prod + ' (' + fc.code + ')', prix: Number(fc.price), size: fc.size || 'Unique', qty: 1 });
  setDB('dl_cart', cart);
  if (!document.getElementById('o-pseudo').value) document.getElementById('o-pseudo').value = fc.pseudo;
  if (sb && fc.db_id) { await sb.from('codes_live').update({ utilise: true }).eq('id', fc.db_id); }
  liveCodes.splice(idx, 1); setDB('dl_codes', liveCodes); updateCartUI(); showPage('p-cart'); toast('Article Live récupéré dans votre panier !');
}
function loginClient() {
  const mail = document.getElementById('c-mail').value.trim().toLowerCase(); if (!mail) return toast('Entrez votre e-mail');
  const myOrders = orders.filter(function(o) { return o.mail.toLowerCase() === mail; });
  document.getElementById('c-login').style.display = 'none'; document.getElementById('c-dash').style.display = 'block';
  document.getElementById('c-user-mail').textContent = mail;
  document.getElementById('c-orders').innerHTML = myOrders.length ? myOrders.map(function(o) { return '<div class="box" style="margin-bottom:10px"><strong>' + o.id + '</strong> (' + o.date + ') — ' + o.total + ' € — Statut : <span class="tag">' + o.status + '</span>' + (o.tracking ? '<p style="margin-top:6px">N° Suivi : <strong>' + o.tracking + '</strong></p>' : '') + '</div>'; }).join('') : '<p style="color:#666">Aucune commande associée à cet e-mail.</p>';
}
function logoutClient() { window._dlCorrige = null; document.getElementById('c-login').style.display = 'block'; document.getElementById('c-dash').style.display = 'none'; ['c-mail', 'c-num'].forEach(function(i) { var el = document.getElementById(i); if (el) el.value = ''; }); var o = document.getElementById('c-orders'); if (o) o.innerHTML = ''; var u = document.getElementById('c-user-mail'); if (u) u.textContent = ''; try { localStorage.removeItem('dl_paiement'); } catch (e) {} window._dlPaiement = null; }

function switchTab(id, btn) {
  document.querySelectorAll('.adm-pane').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.adm-tab').forEach(function(b) { b.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
  if (typeof syncFromSupabase === 'function') syncFromSupabase(true);
  if (id === 't-stats' && typeof window.renderHourlyStats === 'function') window.renderHourlyStats();
}

function getNextSequentialCode() { const seq = Number(localStorage.getItem('dl_seq') || 0) + 1; return 'LIVE-' + String(seq).padStart(3, '0'); }
// Ce que lit la cliente (la base garde « En preparation » et « Expediee » sans accents)
function statutClair(st) {
  return { 'En preparation': 'En préparation', 'Expediee': 'Expédiée' }[st] || st || 'En cours';
}
function fauteEmail(m) { // fautes de frappe les plus courantes ; rend l'adresse corrigée, ou ''
  const d = String(m || '').trim().toLowerCase().split('@')[1] || '';
  const bon = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.fr': 'gmail.com', 'gmail.co': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.fe': 'outlook.fr', 'orange.fe': 'orange.fr', 'oragne.fr': 'orange.fr', 'yaho.fr': 'yahoo.fr', 'yahooo.fr': 'yahoo.fr' }[d.replace(/\.con$/, '.com')] || d.replace(/\.(con|cmo|vom)$/, '.com').replace(/\.ft$/, '.fr');
  return bon && bon !== d ? String(m).trim().split('@')[0] + '@' + bon : '';
}
function numCommande(n) { // « tik 123456 » ou « 123456 » → TIK-123456
  const c = String(n || '').replace(/\D/g, ''); return c.length === 6 ? 'TIK-' + c : String(n || '').trim().toUpperCase();
}
function commandeEncaissee(st) {
  const s = String(st || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /pay|prepar|exped|livr/.test(s) && !/attente|annul/.test(s);
}
function refreshAdmin() {
  const encaissees = orders.filter(function(o) { return commandeEncaissee(o.status); }); // ni annulées, ni en attente, ni essais
  const ca = encaissees.reduce(function(s, o) { return s + Number(o.total); }, 0);
  document.getElementById('k-ca').textContent = ca.toFixed(2) + ' €';
  document.getElementById('k-ord').textContent = encaissees.length;
  document.getElementById('k-cod').textContent = liveCodes.length;
  document.getElementById('k-cli').textContent = new Set(encaissees.map(function(o) { return o.mail; })).size;

  const nextPreview = document.getElementById('next-code-preview');
  if (nextPreview) nextPreview.textContent = getNextSequentialCode();

  const cfg = getDB('dl_cfg', { banner: 'NOS LIVES SUR TIKTOK', heroTitle: "L'élégance à petits prix, en direct", heroImg: HERO_DEF });
  // une saisie pas encore enregistrée n'est jamais effacée par la mise à jour automatique
  const remplir = function(id, v) { const el = document.getElementById(id); if (!el.dataset.modifie && document.activeElement !== el) el.value = v; };
  const bandeau = document.querySelector('.banner');
  remplir('adm-banner-txt', window.dlBandeauLu || (bandeau ? bandeau.textContent.trim() : ''));
  remplir('adm-hero-title', cfg.heroTitle);
  remplir('adm-hero-img', cfg.heroImg.indexOf('data:') === 0 ? '' : cfg.heroImg);
  if (window.dlApercuBandeau) window.dlApercuBandeau();

  const codesList = document.getElementById('a-codes-list');
  if (codesList) {
    const groupes = []; // une carte par code : toutes les pièces de la cliente ensemble
    liveCodes.forEach(function(c) { const g = groupes.find(function(x) { return x[0].code === c.code && pseudoSimple(x[0].pseudo) === pseudoSimple(c.pseudo); }); if (g) g.push(c); else groupes.push([c]); });
    codesList.innerHTML = groupes.length ? groupes.map(function(g) {
      g.sort(function(a, b) { return a.db_id - b.db_id; });
      const c = g[0], n = g.length, seul = n === 1, id = Number(c.db_id);
      const bouton = function(x) { return '<button type="button" class="bo-sec" onclick="boModifierCode(' + Number(x.db_id) + ')">Modifier</button>'; };
      const retirer = function(x, mot) { return '<button type="button" class="bo-sec rouge" aria-label="Supprimer ' + esc(x.prod) + ' du code ' + esc(x.code) + ', la pièce revient en stock" onclick="boRetirerPiece(' + Number(x.db_id) + ')">' + mot + '</button>'; };
      return '<div class="row bo-code"><span class="num">' + esc(c.code) + '</span><span class="txt"><strong>' + esc(c.pseudo) + '</strong><br>' +
        (seul ? esc(c.prod) + ' (' + esc(c.size) + ') · ' + prixFR(c.price).replace(' ', '\u00a0') : n + ' pièces · ' + prixFR(g.reduce(function(s, x) { return s + Number(x.price); }, 0)).replace(' ', '\u00a0')) + '</span>' +
        (seul ? '' : '<div class="pieces">' + g.map(function(x) { return '<div class="piece"><span>' + esc(x.prod) + ' (' + esc(x.size) + ')<br>' + prixFR(x.price).replace(' ', '\u00a0') + '</span>' + bouton(x) + retirer(x, 'Retirer') + '</div>'; }).join('') + '</div>') +
        '<span class="act">' + (seul ? bouton(c) : '') + '<button type="button" class="bo-sec" onclick="boEtiquettes(' + id + ')">' + (seul ? 'Réimprimer' : 'Réimprimer l\'étiquette') + '</button>' + (seul ? retirer(c, 'Supprimer') : '') + '</span>' +
        '<button type="button" class="bo-sec ajout" onclick="dlAjouterAuCode(' + id + ')">+ Ajouter une pièce à ce code</button></div>';
    }).join('') : '<p style="font-size:13px;color:#666">Aucun code en cours.</p>';
  }

  document.getElementById('a-prods').innerHTML = prods.map(function(p, i) {
    const st = totalStock(p), nc = (p.couleurs || []).length;
    return '<div class="row"><span style="flex:1"><strong>' + esc(p.nom) + '</strong><br>' + prixFR(p.prix) + (nc ? ' · ' + nc + (nc > 1 ? ' couleurs' : ' couleur') : '') + '<br><em class="bo-stock ' + (st <= 0 ? 'vide' : st <= 2 ? 'bas' : 'ok') + '">' + (st <= 0 ? 'Épuisée' : st <= 2 ? 'Reste ' + st : st + ' en stock') + '</em></span><div class="bo-act"><button type="button" class="bo-sec" onclick="editProd(' + i + ')">Modifier</button><button type="button" class="bo-sec rouge" aria-label="Supprimer ' + esc(p.nom) + '" onclick="deleteProd(' + i + ')">Supprimer</button></div></div>';
  }).join('');

  const searchInp = document.getElementById('adm-order-search');
  const qSearch = (searchInp ? searchInp.value : '').trim().toLowerCase();
  const filteredOrders = orders.filter(function(o) {
    if (!qSearch) return true;
    return o.id.toLowerCase().indexOf(qSearch) >= 0
      || o.name.toLowerCase().indexOf(qSearch) >= 0
      || o.mail.toLowerCase().indexOf(qSearch) >= 0
      || (o.shipping || '').toLowerCase().indexOf(qSearch) >= 0
      || (o.addr || '').toLowerCase().indexOf(qSearch) >= 0
      || (o.pseudo || '').toLowerCase().indexOf(qSearch) >= 0;
  });

  document.getElementById('a-orders').innerHTML = filteredOrders.length ? filteredOrders.slice(0, 200).map(function(o) {
    const realIdx = orders.indexOf(o);
    const itemsTxt = esc((o.items || []).map(itemLabel).join(', '));
    const statutNorm = (o.status || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const isPaid = statutNorm.indexOf('pay') !== -1;
    return '<div class="box" style="margin-bottom:10px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><strong>' + esc(o.id) + ' — ' + esc(o.name) + '</strong><strong style="color:var(--rose)">' + esc(o.total) + ' €</strong></div>' +
      '<p style="font-size:12px;color:#555;margin:4px 0">Articles : ' + itemsTxt + '</p>' +
      '<p style="font-size:12px;color:#555">Livraison : ' + esc(o.shipping || 'Standard') + ' | ' + esc(o.addr) + ' | Tel: ' + esc(o.phone) + '</p>' +
      '<div class="form-row-2" style="margin-top:6px">' +
        '<select class="inp" style="margin:0" onchange="setOrderStatus(' + realIdx + ', this.value)">' +
          '<option value="En attente de paiement" ' + (o.status === 'En attente de paiement' ? 'selected' : '') + '>En attente paiement</option>' +
          '<option value="Payée" ' + (isPaid ? 'selected' : '') + '>Payée</option>' +
          '<option value="En preparation" ' + (o.status === 'En preparation' ? 'selected' : '') + '>En preparation</option>' +
          '<option value="Expediee" ' + (o.status === 'Expediee' ? 'selected' : '') + '>Expediee</option>' +
          '<option value="Annulée" ' + (o.status === 'Annulée' ? 'selected' : '') + '>Annulée</option>' +
        '</select>' +
        '<input type="text" class="inp" style="margin:0" placeholder="N° Suivi colis" value="' + esc(o.tracking || '') + '" onblur="setTracking(' + realIdx + ', this.value)">' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn" style="background:#2e7d32;color:#fff;padding:6px 10px;font-size:11px;flex:1" onclick="markOrderPaid(\'' + o.id + '\')">✅ Marquer Payée</button><button class="btn" style="background:#c62828;color:#fff;padding:6px 10px;font-size:11px;flex:1" onclick="cancelAndRestockOrder(\'' + o.id + '\')">❌ Annuler & Stock</button></div>' +
      '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn" style="padding:5px 8px;font-size:11px;background:#111;color:#fff;flex:1" onclick="printOrderSlip(' + realIdx + ')">🖨️ Bon Colis</button><button class="btn" style="padding:5px 8px;font-size:11px;background:#25D366;color:#fff;flex:1" onclick="sendCardWhatsApp(this, \'track\', ' + realIdx + ')">📲 Suivi WA</button><button class="btn" style="padding:5px 8px;font-size:11px;background:#f59e0b;color:#fff;flex:1" onclick="sendCardWhatsApp(this, \'remind\', ' + realIdx + ')">⏰ Relance WA</button></div>' +
    '</div>';
  }).join('') : '<p style="color:#666">Aucune commande trouvee.</p>';
}

function printOrderSlip(i) {
  const cmd = orders[i]; if (!cmd) return;
  const popup = window.open('', '_blank', 'width=420,height=560');
  if (!popup) return toast('Autorisez les pop-up pour imprimer');
  const liste = (cmd.items || []).map(x => '<li>' + (x.qty || 1) + 'x ' + esc(itemLabel(x)) + '</li>').join('');
  popup.document.write('<div style="font-family:sans-serif;padding:16px;border:2px solid #111"><h2>' + esc(cmd.id) + '</h2><p><strong>' + esc(cmd.name) + '</strong> (' + esc(cmd.pseudo) + ')<br>Tél : ' + esc(cmd.phone) + '</p><p>' + esc(cmd.shipping || cmd.addr) + '</p><ul>' + liste + '</ul><h3>Total : ' + Number(cmd.total || 0).toFixed(2) + ' €</h3></div><script>window.print();<\/script>');
  popup.document.close();
}

function etatProduit(p) { return JSON.stringify([Number(p.stock) || 0, Number(p.prix), p.nom, p.desc || '', p.tailles || '', p.image || '', !!p.en_live, p.cats || [], p.details || {}, p.couleurs || []]); } // pour voir si une autre personne l'a changé entre-temps
let refEssai = ''; // référence automatique gardée si l'enregistrement est coupé : le réessai ne crée pas de doublon
function editProd(i) {
  const p = prods[i]; if (!p) return;
  editProdIndex = i; editProdRef = { db_id: p.db_id, stock: Number(p.stock) || 0, vu: etatProduit(p) };
  document.getElementById('np-id').value = p.id || '';
  document.getElementById('np-name').value = p.nom || '';
  if (document.getElementById('np-desc')) document.getElementById('np-desc').value = p.desc || '';
  document.getElementById('np-price').value = p.prix || '';
  document.getElementById('np-img').value = p.image.indexOf('data:') === 0 ? '' : p.image;
  document.getElementById('np-sizes').value = p.tailles || 'S,M,L';
  document.getElementById('np-stock').value = Number(p.stock) || 0;
  document.getElementById('np-live').checked = !!p.en_live;
  document.getElementById('np-colors').innerHTML = '';
  (p.couleurs || []).forEach(function(c) { addColorRow(c); });
  syncStockField();
  document.getElementById('t-prods').scrollIntoView({ behavior: 'smooth' });
  toast('Modifiez les champs puis cliquez sur Enregistrer');
}

async function generateLiveCode() {
  const pseudo = document.getElementById('lc-pseudo').value.trim();
  const prod = document.getElementById('lc-prod').value.trim();
  const size = document.getElementById('lc-size').value.trim() || 'Unique';
  const price = Number(document.getElementById('lc-price').value.trim());
  if (!pseudo || !prod || !price) return toast('Remplissez pseudo, article et prix');

  const today = new Date().toISOString().slice(0, 10);
  const saved = JSON.parse(localStorage.getItem('dl_daily_seq') || '{}');
  const num = (saved.date === today && saved.num < 999) ? saved.num + 1 : 1;
  localStorage.setItem('dl_daily_seq', JSON.stringify({ date: today, num: num }));
  const code = String(num).padStart(3, '0');

  const newCodeObj = { code: code, pseudo: pseudo, prod: prod, size: size, price: price };
  if (sb) {
    const { data, error } = await sb.from('codes_live').insert([{
      code: code, pseudo_tiktok: pseudo, montant: price, description: prod, taille: size, utilise: false
    }]).select();
    if (!error && data && data[0]) newCodeObj.db_id = data[0].id;
  }

  liveCodes.unshift(newCodeObj); setDB('dl_codes', liveCodes);
  document.getElementById('lc-result').textContent = code;
  ['lc-pseudo', 'lc-prod', 'lc-size', 'lc-price'].forEach(function(id) { document.getElementById(id).value = ''; });
  refreshAdmin(); toast('Code enregistre en ligne : ' + code);
}

async function saveProduct() {
  const nom = document.getElementById('np-name').value.trim();
  const prix = Number(document.getElementById('np-price').value);
  if (!nom || !(prix > 0)) { toast('Nom et prix obligatoires'); return false; }
  if (/['"<>\\`]/.test(document.getElementById('np-id').value)) { toast('Référence : lettres, chiffres et tirets seulement'); return false; }
  normaliserTailles();
  if (/^\d{1,3}$/.test(document.getElementById('np-id').value.trim())) { toast('Référence : 4 caractères minimum (3 chiffres = code live)'); return false; }

  const colors = readColorRows();
  if (colors.some(function(c) { return !c.nom; })) { toast('Donnez un nom à chaque couleur'); return false; }
  if (new Set(colors.map(function(c) { return c.nom.toLowerCase(); })).size !== colors.length) { toast('Deux couleurs ont le même nom'); return false; }
  const stockSaisi = document.getElementById('np-stock').value.trim();
  if (!colors.length && stockSaisi === '') { toast('Indiquez le stock (0 si épuisé)'); return false; }
  if (editProdRef && editProdIndex < 0) { alert('Cette pièce a été supprimée par quelqu\'un d\'autre : elle n\'a pas été enregistrée.\n\nPour la remettre en vente, fermez la fiche puis appuyez sur « Ajouter une pièce ».'); return false; }
  if (!refEssai) refEssai = 'PRD-' + Date.now();
  const existingImg = editProdIndex >= 0 ? prods[editProdIndex].image : PROD_DEF;
  const existingDbId = editProdIndex >= 0 ? prods[editProdIndex].db_id : null;
  const prodObj = { db_id: existingDbId, id: document.getElementById('np-id').value.trim() || refEssai, nom: nom, prix: prix, image: document.getElementById('np-img').value.trim() || (colors[0] && colors[0].image) || existingImg, tailles: document.getElementById('np-sizes').value.trim() || 'S,M,L', stock: colors.length ? colors.reduce(function(s, c) { return s + c.stock; }, 0) : Math.max(0, parseInt(stockSaisi, 10) || 0), couleurs: colors, en_live: document.getElementById('np-live').checked, desc: (document.getElementById('np-desc') ? document.getElementById('np-desc').value.trim() : (editProdIndex >= 0 ? (prods[editProdIndex].desc || '') : '')), cats: typeof window.dlCatsChoisies === 'function' ? window.dlCatsChoisies() : (editProdIndex >= 0 ? (prods[editProdIndex].cats || []) : []), details: typeof window.dlDetailsChoisis === 'function' ? window.dlDetailsChoisis() : (editProdIndex >= 0 ? (prods[editProdIndex].details || {}) : {}) };

  if (sb) {
    const payload = { ref_code: prodObj.id, nom: prodObj.nom, prix: prodObj.prix, image_url: prodObj.image, tailles: prodObj.tailles, stock: prodObj.stock, en_vedette: prodObj.en_live, description: prodObj.desc, couleurs: JSON.stringify(prodObj.couleurs), categorie_ids: prodObj.cats, details: prodObj.details };
    if (existingDbId && editProdRef && editProdRef.vu) {
      const v = await sb.from('produits').select('*').eq('id', existingDbId);
      if (v.error) { toast('Connexion coupée : rien n\'a été enregistré, réessayez'); return false; }
      const a = (v.data || [])[0];
      if (!a || etatProduit(lireProduit(a)) !== editProdRef.vu) {
        await syncFromSupabase();
        alert(a ? 'Produit non enregistré : il a changé pendant que vous le modifiiez (une vente, un code live ou une autre personne).\n\nAppuyez sur « Modifier » à nouveau pour repartir de la bonne fiche.' : 'Cette pièce a été supprimée par quelqu\'un d\'autre : rien n\'a été enregistré.'); return false; }
    }
    if (existingDbId) { // si une vente a eu lieu pendant la modification, on n'écrase pas le stock
      const { data, error } = await sb.from('produits').update(payload).eq('id', existingDbId).eq('stock', editProdRef ? editProdRef.stock : prodObj.stock).select('id');
      if (error) { toast('Produit non enregistré : ' + error.message); return false; }
      if (!data || !data.length) { await syncFromSupabase(); alert('Produit non enregistré : le stock a changé pendant que vous le modifiiez (une vente ou un code live).\n\nAppuyez sur « Modifier » à nouveau pour repartir du bon stock.'); return false; } }
    else { const { data, error } = await sb.from('produits').insert([payload]).select(); if (error && error.code === '23505' && prodObj.id === refEssai) { await syncFromSupabase(); const la = prods.find(function(p) { return p.id === refEssai; }); refEssai = ''; if (!la || la.nom !== nom) { toast('Touchez encore « Enregistrer »'); return false; } toast('Cette pièce était déjà enregistrée : vérifiez-la dans la liste'); if (window.boViderPiece) window.boViderPiece(true); return false; }
      if (error) { toast(error.code === '23505' ? 'Cette référence existe déjà : choisissez-en une autre' : error.code ? 'Produit non enregistré : ' + error.message : 'Connexion coupée : appuyez encore sur « Enregistrer », la pièce ne sera pas créée deux fois'); return false; } if (data && data.length > 0) prodObj.db_id = data[0].id; }
  }

  refEssai = ''; editProdRef = null;
  if (editProdIndex >= 0) { prods[editProdIndex] = prodObj; editProdIndex = -1; toast('Produit mis à jour en ligne'); }
  else { prods.unshift(prodObj); toast('Produit enregistré en ligne'); }

  ['np-id', 'np-name', 'np-price', 'np-desc', 'np-img', 'np-sizes', 'np-stock'].forEach(function(id) { document.getElementById(id).value = ''; });
  document.getElementById('np-live').checked = false;
  document.getElementById('np-colors').innerHTML = '';
  syncStockField();

  setDB('dl_prods', prods); renderAll(); refreshAdmin();
}

let colorRowSeq = 0;
function addColorRow(c) {
  c = c || {};
  const row = document.createElement('div');
  row.className = 'color-row';
  row.dataset.img = c.image && c.image.indexOf('data:') === 0 ? c.image : '';
  const urlVal = c.image && c.image.indexOf('data:') !== 0 ? c.image : '';
  row.innerHTML =
    '<div class="color-row-top">' +
      '<input type="color" class="cr-hex" value="' + esc(c.hex || '#000000') + '" title="Couleur">' +
      '<input type="text" class="inp cr-name" placeholder="Nom (ex: Noir) *" value="' + esc(c.nom || '') + '">' +
      '<input type="number" min="0" class="inp cr-stock" placeholder="Stock" value="' + (c.stock != null ? Number(c.stock) : '') + '" oninput="syncStockField()">' +
      '<button type="button" class="btn cr-del" onclick="removeColorRow(this)" aria-label="Supprimer la couleur">✕</button>' +
    '</div>' +
    '<div class="cr-sizes"></div>' +
    '<div class="color-row-photo">' +
      '<img class="cr-prev" alt="" src="' + esc(c.image || '') + '" style="' + (c.image ? '' : 'display:none') + '">' +
      '<input type="file" accept="image/*" class="inp" onchange="compressColorPhoto(this)">' +
      '<input type="text" class="inp cr-img" placeholder="ou lien URL photo" value="' + esc(urlVal) + '">' +
    '</div>' +
    '<div class="color-row-photo cr-mini"><span class="cr-mini-cadre"><img alt="" src="' + esc(c.mini || '') + '" style="' + (c.mini ? '' : 'display:none') + '"></span>' +
      '<label>Petite photo : la pièce seule, à plat sur un fond blanc<input type="file" accept="image/*" class="inp" onchange="dlMiniPhoto(this)"></label>' +
      '<button type="button" class="btn" style="' + (c.mini ? '' : 'display:none') + '" onclick="dlMiniPhoto(this,1)" aria-label="Retirer la petite photo">✕</button>' +
    '</div>';
  row.dataset.mini = c.mini || '';
  document.getElementById('np-colors').appendChild(row);
  renderColorSizes(row, c.tailles || {});
  syncStockField();
}
function adminSizes() {
  const v = (document.getElementById('np-sizes') || {}).value || '';
  return couperTailles(v);
}
function couperTailles(v) { // « S M L », « S;M;L » ou « S/M/L » comptent aussi ; « S/M » reste une seule taille
  v = String(v || '').trim();
  const connue = function(t) { return ORDRE_TAILLES.indexOf(t.toUpperCase()) >= 0 || /^\d{2}$/.test(t); };
  let l = v.split(/[,;\n]+/);
  if (l.length === 1) {
    const esp = v.split(/\s+/), bar = v.split('/').map(function(t) { return t.trim(); });
    if (esp.length > 1 && esp.every(connue)) l = esp; else if (bar.length > 2 && bar.every(connue)) l = bar;
  }
  return l.map(function(s) { return s.trim(); }).filter(Boolean);
}
function normaliserTailles() { const c = document.getElementById('np-sizes'); if (c && c.value.trim()) c.value = couperTailles(c.value).join(','); }
function renderColorSizes(row, tailles) {
  const box = row.querySelector('.cr-sizes'); if (!box) return;
  const sizes = adminSizes();
  if (!sizes.length) { box.innerHTML = ''; row.querySelector('.cr-stock').readOnly = false; return; }
  box.innerHTML = '<span class="cr-sizes-hint">Quantité par taille :</span>' + sizes.map(function(s) {
    const v = tailles && tailles[s] != null ? Number(tailles[s]) : '';
    return '<label class="cr-sz">' + esc(s) + ' <input type="number" min="0" class="inp cr-sz-q" data-size="' + esc(s) + '" value="' + v + '" placeholder="0" oninput="syncStockField()"></label>';
  }).join('');
  row.querySelector('.cr-stock').title = 'Total des tailles';
}
function refreshColorSizes() {
  document.querySelectorAll('#np-colors .color-row').forEach(function(r) {
    const cur = r._quantites = r._quantites || {}; // retaper la liste des tailles ne perd pas les quantités déjà saisies
    r.querySelectorAll('.cr-sz-q').forEach(function(i) { if (i.value !== '') cur[i.dataset.size] = Number(i.value); else delete cur[i.dataset.size]; });
    renderColorSizes(r, cur);
  });
  syncStockField();
}
function removeColorRow(btn) { btn.closest('.color-row').remove(); syncStockField(); }
function readColorRows() {
  const out = [];
  document.querySelectorAll('#np-colors .color-row').forEach(function(r) {
    const tailles = {};
    r.querySelectorAll('.cr-sz-q').forEach(function(i) { tailles[i.dataset.size] = Math.max(0, parseInt(i.value, 10) || 0); if (i.value !== '') r.dataset.parTaille = '1'; });
    // aucune quantité par taille remplie : on garde le stock total de la couleur (sinon « Modifier » puis « Enregistrer » le mettait à 0)
    const aTailles = Object.keys(tailles).length > 0 && r.dataset.parTaille === '1';
    r.querySelector('.cr-stock').readOnly = aTailles;
    const stock = aTailles ? Object.keys(tailles).reduce(function(s, k) { return s + tailles[k]; }, 0) : Math.max(0, parseInt(r.querySelector('.cr-stock').value, 10) || 0);
    if (aTailles) r.querySelector('.cr-stock').value = stock;
    const col = { nom: r.querySelector('.cr-name').value.trim(), hex: r.querySelector('.cr-hex').value, image: r.querySelector('.cr-img').value.trim() || r.dataset.img || '', stock: stock };
    if (aTailles) col.tailles = tailles;
    if (r.dataset.mini) col.mini = r.dataset.mini;
    out.push(col);
  });
  return out;
}
function syncStockField() {
  const inp = document.getElementById('np-stock'); if (!inp) return;
  const rows = readColorRows();
  if (rows.length) { inp.value = rows.reduce(function(s, c) { return s + c.stock; }, 0); inp.readOnly = true; inp.title = 'Calculé automatiquement à partir des couleurs'; }
  else { inp.readOnly = false; inp.title = ''; }
}
function compressColorPhoto(inp) {
  const f = inp.files[0]; if (!f) return;
  const row = inp.closest('.color-row');
  const r = new FileReader();
  r.onload = function(e) { const im = new Image(); im.onload = function() {
    const cv = document.createElement('canvas'), sc = 600 / im.width;
    cv.width = 600; cv.height = im.height * sc; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    const url = cv.toDataURL('image/jpeg', 0.7);
    row.dataset.img = url; row.querySelector('.cr-img').value = '';
    const prev = row.querySelector('.cr-prev'); prev.src = url; prev.style.display = '';
    toast('Photo prête');
  }; im.src = e.target.result; }; r.readAsDataURL(f);
}

async function deleteProd(i) {
  const target = prods[i];
  if (!target || !confirm('Supprimer définitivement « ' + target.nom + ' » ?')) return;
  if (sb && target && target.db_id) { const { data, error } = await sb.from('produits').delete().eq('id', target.db_id).select('id'); if (error || !(data || []).length) { await syncFromSupabase(); return toast(error ? 'Produit non supprimé : ' + (error.code ? error.message : 'connexion coupée') : 'Rien n\'a été supprimé : reconnectez-vous puis recommencez'); } }
  const j = prods.indexOf(target) >= 0 ? prods.indexOf(target) : prods.findIndex(function(p) { return p.db_id === target.db_id; });
  if (j >= 0) prods.splice(j, 1);
  if (editProdRef && editProdIndex >= 0) { // une autre pièce est peut-être en cours de modification : on la garde
    if (editProdRef.db_id === target.db_id) { if (window.boViderPiece) window.boViderPiece(); else editProdIndex = -1; }
    else editProdIndex = prods.findIndex(function(p) { return p.db_id === editProdRef.db_id; });
  } setDB('dl_prods', prods);
  renderAll(); refreshAdmin(); toast('Produit supprimé');
}

// Enregistre un changement de commande ; en cas d'échec rien n'est affiché comme fait
async function majCommande(o, champs) {
  if (!sb || !o.db_id) { toast('Connexion impossible : rien n\'a été enregistré'); return false; }
  let r;
  // seulement si l'étape n'a pas changé : une commande annulée ailleurs ne repart pas en préparation
  try { r = await sb.from('commandes').update(champs).eq('id', o.db_id).eq('statut', o.status).select('id'); }
  catch (e) { r = { error: { message: 'connexion interrompue' } }; }
  if (r.error || !(r.data || []).length) {
    toast(!r.error ? 'Cette commande vient de changer : la liste est mise à jour, regardez-la avant de continuer' : r.error.code ? 'Non enregistré : ' + r.error.message : 'Connexion coupée : je vérifie la commande…');
    await syncFromSupabase(); refreshAdmin(); return false; }
  return true;
}
async function setOrderStatus(i, val) {
  const o = orders[i]; if (!o || o.status === val) return;
  if (val === 'Annulée') { await cancelAndRestockOrder(o.id); refreshAdmin(); return; } // le stock est rendu en même temps
  if (!await majCommande(o, { statut: val })) return;
  o.status = val;
  setDB('dl_orders', orders.slice(0, 200)); refreshAdmin(); toast('Statut mis à jour en ligne');
}

async function setTracking(i, val) {
  const trk = val.replace(/\s+/g, ''), o = orders[i];
  if (!o || trk === (o.tracking || '')) return false; // champ touché sans rien changer
  if (/^annul/i.test(o.status || '')) { toast('Commande annulée : numéro de suivi non enregistré'); refreshAdmin(); return false; }
  const autre = trk && orders.find(function(x) { return x.tracking === trk && String(x.mail).toLowerCase() !== String(o.mail).toLowerCase(); });
  if (autre && !confirm('Ce numéro de suivi est déjà sur la commande ' + autre.id + ' (' + autre.name + ').\nLe garder quand même ?')) return false;
  const statut = trk ? 'Expediee' : o.status;
  if (!await majCommande(o, { tracking: trk, statut: statut })) return false;
  o.tracking = trk; o.status = statut;
  setDB('dl_orders', orders.slice(0, 200)); refreshAdmin(); toast('Numéro de suivi enregistré');
}

function compressPhoto(inp, outId) {
  const f = inp.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = e => { const im = new Image(); im.onload = () => {
    const cv = document.createElement('canvas'), sc = 650 / im.width;
    cv.width = 650; cv.height = im.height * sc; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    document.getElementById(outId).value = cv.toDataURL('image/jpeg', 0.7); toast('Photo prête');
  }; im.src = e.target.result; }; r.readAsDataURL(f);
}

async function addPromoCode() {
  const k = document.getElementById('pr-code').value.trim().toUpperCase(), v = Number(document.getElementById('pr-pct').value);
  if (!k || !v) return toast('Code et remise obligatoires');
  if (!/^[A-Z0-9_-]{3,20}$/.test(k)) return toast('Code : 3 à 20 lettres sans accent ou chiffres, sans espace');
  if (!(v >= 1 && v <= 90)) return toast('La remise doit être entre 1 et 90 %');
  const deja = await sb.from('codes_promo').select('code,pct').eq('code', k);
  if (deja.data && deja.data.length && !confirm('Le code ' + k + ' existe déjà (−' + deja.data[0].pct + ' %).\nLe remplacer ?')) return;
  const fin = (document.getElementById('pr-fin') || {}).value || null;
  const max = Number((document.getElementById('pr-max') || {}).value) || null;
  const { error } = await sb.from('codes_promo').upsert({ code: k, pct: v, expire_le: fin ? new Date(fin + 'T23:59:59').toISOString() : null, usages_max: max, actif: true });
  if (error) return toast('Erreur : ' + error.message);
  ['pr-code', 'pr-pct', 'pr-fin', 'pr-max'].forEach(function(id) { const el = document.getElementById(id); if (el) el.value = ''; });
  toast('Code promo ' + k + ' enregistré');
  if (typeof window.dlListePromos === 'function') window.dlListePromos();
}


async function saveAppearance() {
  const b = document.getElementById('adm-banner-txt').value.replace(/\s+/g, ' ').trim();
  if (!b) { document.getElementById('adm-banner-txt').focus(); return toast('Écrivez le texte du bandeau noir'); }
  const t = document.getElementById('adm-hero-title').value.trim() || "L'élégance à petits prix, en direct";
  const im = document.getElementById('adm-hero-img').value.trim() || getDB('dl_cfg', {}).heroImg || HERO_DEF;
  const p = document.getElementById('adm-new-pin').value.trim();
  if (p) localStorage.setItem('dl_pin', p);
  if (sb) { const u = { bandeau: b, hero_title: t, hero_img: im }; if (p) u.admin_pin = p; const { error } = await sb.from('parametres').update(u).eq('id', 1); if (error) return alert('Erreur : ' + error.message); }
  setDB('dl_cfg', { banner: b, heroTitle: t, heroImg: im });
  window.dlBandeauLu = b; if (window.dlBandeau) window.dlBandeau(b);
  ['adm-banner-txt', 'adm-hero-title', 'adm-hero-img'].forEach(function(id) { delete document.getElementById(id).dataset.modifie; });
  renderAll(); toast('Réglages enregistrés en ligne');
}

/* Textes légaux : une seule source, la page /legal.html (lisible aussi depuis la page d'attente) */
const LEGAL = { mentions: 'mentions-legales', cgv: 'cgv', rgpd: 'confidentialite', retours: 'livraison-retours' };
async function openLegal(type) {
  const ancre = LEGAL[type], zone = document.getElementById('legal-content'); if (!ancre) return;
  if (!zone) { location.href = '/legal.html#' + ancre; return; }
  zone.innerHTML = '<p>Chargement…</p>'; showPage('p-legal');
  try {
    const r = await fetch('/legal.html?v=1'); if (!r.ok) throw new Error(r.status);
    const sec = new DOMParser().parseFromString(await r.text(), 'text/html').getElementById(ancre);
    zone.innerHTML = sec.innerHTML;
  } catch (e) { location.href = '/legal.html#' + ancre; }
}

function loadScriptAsync(url) { return new Promise((resolve) => { const s = document.createElement('script'); s.src = url; s.onload = resolve; s.onerror = resolve; document.head.appendChild(s); }); }

// La carte des relais ne se charge que lorsque la cliente arrive devant, dans le panier (et une seule fois)
function preparerCarteRelais() {
  const zone = document.getElementById('mr-widget-zone'); if (!zone) return;
  if (!('IntersectionObserver' in window)) return initMondialRelayWidget();
  const guet = new IntersectionObserver(function (vus) {
    if (!vus.some(v => v.isIntersecting)) return;
    guet.disconnect(); initMondialRelayWidget();
  }, { rootMargin: '600px 0px' });
  guet.observe(zone);
}

async function initMondialRelayWidget() {
  if (typeof window.jQuery === 'undefined') await loadScriptAsync('https://' + 'code.' + 'jquery.com' + '/jquery-3.7.1.min.js');
  if (window.jQuery && !window.jQuery.fn.MR_ParcelShopPicker) await loadScriptAsync('https://' + 'widget.' + 'mondialrelay.com' + '/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js');
  if (!window.jQuery || !window.jQuery.fn.MR_ParcelShopPicker) { // carte indisponible : la cliente écrit son relais
    const champ = document.getElementById('o-relay');
    if (champ) { champ.readOnly = false; champ.placeholder = 'Nom et adresse de votre point relais Mondial Relay'; champ.maxLength = 160; }
    const zone = document.getElementById('mr-widget-zone'); if (zone) zone.style.display = 'none';
    return;
  }
  const cpDefaut = { Belgique: '1000', Luxembourg: '1611', Allemagne: '10115', Espagne: '28001' };
  const zipVal = (document.getElementById('o-zip')?.value || '').trim() || cpDefaut[document.getElementById('o-country')?.value] || '75001';
  const countryMap = { France: 'FR', Belgique: 'BE', Luxembourg: 'LU', Allemagne: 'DE', Espagne: 'ES', Suisse: 'CH' };
  const countryVal = countryMap[document.getElementById('o-country')?.value] || 'FR';
  window.jQuery('#mr-widget-zone').MR_ParcelShopPicker({
    Target: '#o-relay', Brand: 'BDTEST  ', Country: countryVal, AllowedCountries: 'FR,BE,LU,DE,ES', PostCode: zipVal, ColLivMod: '24R', NbResults: '7', Responsive: true, ShowResultsOnMap: true,
    OnParcelShopSelected: function(data) { document.getElementById('o-relay').value = data.ID + ' - ' + data.Nom + ' (' + data.Adresse1 + ', ' + data.CP + ' ' + data.Ville + ')'; toast('Relais sélectionné : ' + data.Nom); }
  });
}

async function checkSameLiveFreeShipping() {
  const pseudo = (document.getElementById('o-pseudo')?.value || '').trim().toLowerCase();
  const mail = (document.getElementById('o-mail')?.value || '').trim().toLowerCase();
  if (!pseudo && !mail) return;
  const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  let found = false;
  if (sb) {
    let q = sb.from('commandes').select('id').gte('created_at', sixHoursAgo);
    if (pseudo && mail) q = q.or(`pseudo_tiktok.ilike.${pseudo},email.ilike.${mail}`);
    else if (pseudo) q = q.ilike('pseudo_tiktok', pseudo);
    else q = q.ilike('email', mail);
    const { data } = await q.limit(1);
    if (data && data.length > 0) found = true;
  }
  const badge = document.getElementById('same-live-badge');
  const shipSel = document.getElementById('ship-mode');
  if (found) { if (badge) badge.style.display = 'block'; if (shipSel) shipSel.value = '0'; toast('Port offert : commande regroupée avec votre achat du Live !'); }
  else if (badge) { badge.style.display = 'none'; }
  updateCartUI();
}
async function markOrderPaid(orderId) {
  if (!confirm('Les paiements par carte sont validés automatiquement par Stripe.\nNe marquez « Payée » à la main que si l\'argent est réellement encaissé : la facture partira tout de suite. Continuer ?')) return;
  const o = orders.find(x => String(x.id) === String(orderId) || String(x.db_id) === String(orderId));
  if (!o) return;
  if (!await majCommande(o, { statut: 'Payée' })) return;
  o.status = 'Payée';
  setDB('dl_orders', orders.slice(0, 200)); refreshAdmin();
  toast('Commande marquée Payée ✅');
}

async function cancelAndRestockOrder(orderId) {
  const ord = orders.find(o => String(o.id) === String(orderId) || String(o.db_id) === String(orderId));
  if (!ord) return;
  if (/^annul/i.test(ord.status || '')) return toast('Commande déjà annulée');
  const payee = commandeEncaissee(ord.status);
  if (!confirm('Annuler cette commande et remettre les articles en stock ?' + (payee ? '\n\nAttention : le remboursement de la cliente se fait à part, dans Stripe.' : ''))) return;
  if (!sb || !ord.db_id) return toast('Connexion impossible : rien n\'a été annulé');
  // Tout est fait par la base en une seule fois : stock, codes du live, code promo et statut
  const { data, error } = await sb.rpc('annuler_commande_admin', { p_id: ord.db_id });
  if (error) { await syncFromSupabase(); refreshAdmin(); return toast(error.code ? 'Annulation impossible : ' + error.message : 'Connexion coupée : regardez l\'étape de la commande avant de recommencer'); }
  anciennesCommandes = null;
  await syncFromSupabase();
  const oublis = (data && data.non_rendus) || [];
  if (oublis.length) alert('Commande annulée. À remettre en stock à la main :\n• ' + oublis.join('\n• '));
  else toast('Commande annulée et stock remis à jour');
}

function exportPaidOrdersCSV() {
  const ok = orders.filter(x => {
    const s = (x.status || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return /pay|prepar/.test(s) && !/attente|annul/.test(s); // payées, et colis prêts à déposer
  });
  if (!ok.length) return toast('Aucune commande payée');
  const lignes = [['Numero', 'Pseudo', 'Client', 'Telephone', 'Email', 'Livraison', 'Adresse', 'Total', 'Articles']];
  ok.forEach(x => {
    const prodTxt = (x.items || []).map(a => (a.qty || 1) + 'x ' + itemLabel(a)).join(' | ');
    lignes.push([x.id, x.pseudo, x.name, x.phone, x.mail, x.shipping, x.addr, x.total, prodTxt]);
  });
  const csv = lignes.map(r => r.map(v => '"' + String(v || '').replace(/^(?=[=+\-@\t])/, "'").replace(/"/g, '""') + '"').join(';')).join('\n');
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
  lien.download = 'colis-payes.csv';
  lien.click();
  toast('Fichier CSV téléchargé !');
}

function openPickingList() {
  const paidOrders = (orders || []).filter(o => {
    const s = (o.status || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s.indexOf('pay') !== -1 || s.indexOf('prepar') !== -1 || s.indexOf('expedi') !== -1;
  });
  if (!paidOrders.length) return alert("Aucune commande payée à préparer.");

  const summary = {};
  let details = "";
  paidOrders.forEach(o => {
    const arts = (o.items || []).map(itemLabel);
    arts.forEach(item => { summary[item] = (summary[item] || 0) + 1; });
    details += '\n- ' + o.id + ' -> ' + arts.join(', ');
  });

  let h = '<h2>LISTE DE PRÉPARATION (' + paidOrders.length + ' colis payés)</h2><ul>';
  Object.keys(summary).forEach(k => { h += '<li><strong>' + summary[k] + 'x</strong> ' + k + '</li>'; });
  h += '</ul><hr><h3>DÉTAIL PAR CLIENTE</h3><pre style="font-family:sans-serif;line-height:1.6">' + details + '</pre>';

  const w = window.open('', '_blank', 'width=600,height=700');
  w.document.write('<html><body style="font-family:sans-serif;padding:24px">' + h + '<script>window.print();<\/script></body></html>');
  w.document.close();
}

function sendCardWhatsApp(btn, type, realIdx) {
  const o = orders[realIdx];
  if (!o) return;
  const phone = (o.phone || '').replace(/\D/g, '').replace(/^0/, '33');
  if (!phone) return alert("Numéro de téléphone introuvable.");
  if (type === "track") {
    if (!o.tracking) return alert("Saisis le numéro de suivi colis dans la case !");
    const msg = "Bonjour, bonne nouvelle ! Votre commande *" + o.id + "* vient d'être expédiée.\nVoici votre numéro de suivi : *" + o.tracking + "*\nMerci pour votre confiance !";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(msg), "_blank");
  } else {
    const msg2 = "Bonjour, sauf erreur de notre part, votre commande *" + o.id + "* est toujours en attente de règlement.\nVos articles sont réservés 2 h après la commande : pensez à finaliser votre paiement pour ne pas les perdre ! Merci.";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(msg2), "_blank");
  }
}

function exportOrdersCSV() {
  const list = getDB('dl_orders', []);
  if (!list.length) return toast('Aucune commande à exporter');
  const esc = v => '"' + String(v || '').replace(/^(?=[=+\-@\t])/, "'").replace(/"/g, '""').replace(/\n/g, ' ') + '"';
  let csv = '\uFEFFDate;N_Commande;Client;Pseudo;Email;Telephone;Mode_Livraison;Adresse_Ou_Relais;Articles;Total_EUR;Statut\n';
  list.forEach(o => {
    const arts = (o.items || []).map(i => (i.qty || 1) + 'x ' + itemLabel(i)).join(' | ');
    csv += [esc(o.date), esc(o.id), esc(o.name), esc(o.pseudo), esc(o.mail), esc(o.phone), esc(o.shipping), esc(o.addr), esc(arts), Number(o.total || 0).toFixed(2).replace('.', ','), esc(o.status)].join(';') + '\n';
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = 'comptabilite-discount-live-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('Export comptable téléchargé ✅');
}

window.boRetirerPiece = function(id) { return window.deleteLiveCode(liveCodes.findIndex(function(c) { return c.db_id === id; })); };
window.boEtiquettes = function(id) { const c = liveCodes.find(function(x) { return x.db_id === id; }); if (c) imprimerEtiquetteLive(piecesDuCode(c)); };
window.deleteLiveCode = async function(idx) {
  var item = liveCodes[idx];
  if (!item) return;
  const nb = piecesDuCode(item).length;
  if (!confirm(nb > 1 ? 'Retirer « ' + item.prod + ' (' + item.size + ') » du code ' + item.code + ' ?\nLa pièce revient en stock. Les ' + (nb > 2 ? nb - 1 + ' autres restent.' : 'autres pièces du code restent.') : 'Supprimer le code ' + item.code + ' ?\nLa pièce revient en stock.')) return;
  if (sb && item.db_id) {
    var r = await sb.from('codes_live').delete().eq('id', item.db_id);
    if (r.error) return alert('Erreur Supabase : ' + r.error.message);
  }
  liveCodes = liveCodes.filter(function(c) { return c !== item && !(item.db_id && c.db_id === item.db_id); }); // la liste a pu bouger pendant l'envoi
  setDB('dl_codes', liveCodes);
  refreshAdmin();
  toast(nb > 1 ? 'Pièce retirée du code ' + item.code : 'Code supprimé');
};

// Étiquette d'un code live (petite étiquette) : code, pseudo, couleur, taille et, en petit, ses autres codes du même live (pour regrouper)
function pseudoSimple(p) { return String(p || '').normalize('NFKC').toLowerCase().replace(/[@\s'"`<>\u00A0\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, ''); }
async function autresCodesDuLive(item) { // ses autres codes du même live (6 h autour), même déjà mis au panier ou commandés ; null = base injoignable
  const p = pseudoSimple(item.pseudo), t = item.cree ? new Date(item.cree).getTime() : Date.now(), h = 6 * 3600 * 1000;
  if (!p || !sb) return p ? null : [];
  const lecture = sb.from('codes_live').select('code,pseudo_tiktok,created_at').gte('created_at', new Date(t - h).toISOString()).lte('created_at', new Date(t + h).toISOString()).order('created_at');
  const rep = await Promise.race([lecture, new Promise(function(fin) { setTimeout(function() { fin({ error: true }); }, 5000); })]).catch(function() { return { error: true }; });
  if (rep.error) return null;
  return rep.data.filter(function(c) { return pseudoSimple(c.pseudo_tiktok) === p && c.code !== item.code; }).map(function(c) { return c.code; }).filter(function(c, i, l) { return l.indexOf(c) === i; });
}
const ETIQUETTE_LIVE = { largeur: 45, hauteur: 30 }; // en mm : seul endroit à changer, tout le reste s'adapte
function piecesDuCode(item) { // toutes les pièces encore en cours du même code, dans l'ordre où elles ont été ajoutées
  return liveCodes.filter(function(c) { return c.code === item.code && pseudoSimple(c.pseudo) === pseudoSimple(item.pseudo); }).sort(function(a, b) { return a.db_id - b.db_id; });
}
function nomEtiquette(nom) { // un nom long rétrécit pour tenir en entier
  return '<div class="art" style="font-size:' + Math.max(1.7, Math.min(2.5, 41 / (nom.length * 0.5))).toFixed(2) + 'em">' + esc(nom) + '</div>';
}
function htmlEtiquetteLive(item, autres) {
  let nom = String(item.prod || ''), couleur = item.couleur || '';
  if (couleur && nom.endsWith(' – ' + couleur)) nom = nom.slice(0, -(couleur.length + 3));
  const pseudo = '@' + String(item.pseudo || '').trim().replace(/^@+/, '');
  const avec = autres.length ? 'Avec : ' + autres.join(', ') : '', taille = item.size || 'Unique';
  const serre = function(t, max, place) { return ' style="font-size:' + Math.min(max, place / (t.length * 0.62)).toFixed(2) + 'em"'; }; // un texte long rétrécit au lieu d'être coupé
  return '<div class="lbl"><div class="haut"><b class="code">' + esc(item.code) + '</b><span class="prix">' + Number(item.price || 0).toFixed(2).replace('.', ',') + ' €</span></div>' +
    '<div class="ps"' + serre(pseudo, 4.4, 41) + '>' + esc(pseudo) + '</div>' +
    '<div class="tc"><b class="t"' + serre(taille, 4.4, 17) + '>' + esc(taille) + '</b>' + (couleur ? '<b class="c"' + serre(couleur, 3.6, 41 - Math.min(17, taille.length * 2.75) - 4) + '>' + esc(couleur) + '</b>' : '') + '</div>' +
    nomEtiquette(nom) +
    (avec ? '<div class="cmd"' + serre(avec, 2.9, 41) + '>' + esc(avec) + '</div>' : '') + '</div>';
}
// Plusieurs pièces sous un même code : tout sur une seule étiquette (une 2e seulement si l'écriture devenait trop petite pour être lue)
function htmlEtiquettesDuCode(lot, autres) {
  if (lot.length === 1) return htmlEtiquetteLive(lot[0], autres);
  const lignes = [], pseudo = '@' + String(lot[0].pseudo || '').trim().replace(/^@+/, ''), avec = autres.length ? 'Avec : ' + autres.join(', ') : '';
  lot.forEach(function(x) {
    const coul = x.couleur || ''; let nom = String(x.prod || ''); if (coul && nom.endsWith(' – ' + coul)) nom = nom.slice(0, -(coul.length + 3));
    const meme = lignes.find(function(l) { return l.nom === nom && l.coul === coul && l.taille === (x.size || 'Unique'); });
    if (meme) meme.n++; else lignes.push({ nom: nom, coul: coul, taille: x.size || 'Unique', n: 1 });
  });
  const seulNom = lignes.every(function(l) { return l.nom === lignes[0].nom; }) ? lignes[0].nom : '';
  const fort = function(l) { return (l.n > 1 ? l.n + ' × ' : '') + l.taille + (l.coul ? ' ' + l.coul : ''); };
  const place = 27 - 7.4 - 4.2 - 1.8 - (seulNom ? 2.9 : 0) - (avec ? 2.7 : 0); // hauteur qui reste pour la liste
  const regler = function(l) { // 1 à 3 colonnes : celle qui permet d'écrire le plus gros
    let mieux = { t: 0 };
    for (let k = 1; k <= 3; k++) {
      const long = Math.max.apply(null, l.map(function(x) { return fort(x).length + (seulNom ? 0 : Math.min(18, x.nom.length + 1)); })), t = Math.min(3.8, place / (Math.ceil(l.length / k) * 1.18), (41 / k) / (long * 0.6 + (k > 1 ? 1 : 0)));
      if (t > mieux.t) mieux = { t: t, k: k };
    }
    return mieux;
  };
  let nb = 1, paquets;
  do { const par = Math.ceil(lignes.length / nb); paquets = []; for (let i = 0; i < lignes.length; i += par) paquets.push(lignes.slice(i, i + par)); nb++; } while (nb <= lignes.length && paquets.some(function(p) { return regler(p).t < 1.75; }));
  const total = lot.reduce(function(s, x) { return s + Number(x.price || 0); }, 0).toFixed(2).replace('.', ',') + ' €';
  return paquets.map(function(p, i) {
    const r = regler(p);
    return '<div class="lbl"><div class="haut"><b class="code" style="font-size:8.2em">' + esc(lot[0].code) + '</b><span style="text-align:right;line-height:1.15"><b style="font-size:3.3em">' + lot.length + ' pièces</b><br><span style="font-size:2.9em">' + total + '</span></span></div>' +
      '<div class="ps" style="font-size:' + Math.min(3.7, 41 / (pseudo.length * 0.62)).toFixed(2) + 'em">' + esc(pseudo) + (paquets.length > 1 ? ' (' + (i + 1) + '/' + paquets.length + ')' : '') + '</div>' +
      '<div class="tc" style="display:block"><div style="font-size:' + r.t.toFixed(2) + 'em;line-height:1.16;columns:' + r.k + ';column-gap:' + (r.k > 1 ? '1em' : '0') + '">' + p.map(function(l) { return '<div style="overflow:hidden;text-overflow:ellipsis;break-inside:avoid"><b>' + esc(fort(l)) + '</b>' + (seulNom ? '' : ' ' + esc(l.nom)) + '</div>'; }).join('') + '</div></div>' +
      (seulNom ? nomEtiquette(seulNom) : '') + (avec ? '<div class="cmd" style="font-size:' + Math.min(2.3, 41 / (avec.length * 0.62)).toFixed(2) + 'em">' + esc(avec) + '</div>' : '') + '</div>';
  }).join('');
}
async function imprimerEtiquetteLive(item) { // une pièce, ou la liste des pièces d'un même code
  const lot = [].concat(item || []); item = lot[0]; if (!item) return;
  const w = window.open('', '_blank', 'width=420,height=400');
  if (!w) return toast('Autorisez les fenetres pop-up pour imprimer');
  w.document.write('<p style="font-family:sans-serif">Préparation de l\'étiquette…</p>'); // fenêtre ouverte tout de suite, sinon le navigateur la bloque
  const autres = await autresCodesDuLive(item);
  if (w.closed) return;
  if (!autres) toast('Connexion coupée : l\'étiquette sort sans les autres codes de la cliente');
  w.document.open();
  const L = ETIQUETTE_LIVE.largeur, H = ETIQUETTE_LIVE.hauteur;
  w.document.write('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Code ' + esc(item.code) + '</title><style>@page{size:' + L + 'mm ' + H + 'mm;margin:0}body{font-family:Arial,sans-serif;margin:0;color:#000}' +
    '.lbl{font-size:' + Math.min(L / 45, H / 30).toFixed(3) + 'mm;width:' + L + 'mm;height:' + (H - 0.3) + 'mm;box-sizing:border-box;padding:1.4em 2em;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;white-space:nowrap}' +
    '.haut,.tc{display:flex;justify-content:space-between;align-items:center}.code{font-size:10em;line-height:.85;font-weight:900}.prix{font-size:3.6em;font-weight:700}' +
    '.ps{font-weight:800;line-height:1.1}.tc{border-top:.3em solid #000;border-bottom:.3em solid #000;padding:.5em 0}.t,.c{line-height:1.1}' +
    '.art,.cmd{overflow:hidden;text-overflow:ellipsis}.art{font-size:2.5em;line-height:1.15}.cmd{line-height:1.15;font-weight:700}.lbl+.lbl{break-before:page}@media screen{body{background:#eee4df;padding:24px 0}.lbl{zoom:2;background:#fff;margin:0 auto 8px;border-radius:2px}}</style></head><body>' + htmlEtiquettesDuCode(lot, autres || []) + '<script>window.print();<\/script></body></html>');
  w.document.close();
}

/* === CONNEXION ADMIN SUPABASE AUTH === */
(function() {
  var pinInp = document.getElementById("a-pass");
  if (pinInp && !document.getElementById("a-email")) {
    pinInp.type = "password";
    pinInp.placeholder = "Mot de passe Admin";
    var mailInp = document.createElement("input");
    mailInp.id = "a-email";
    mailInp.type = "email";
    mailInp.className = pinInp.className;
    mailInp.placeholder = "E-mail Admin Supabase";
    pinInp.parentNode.insertBefore(mailInp, pinInp);
  }

  window.loginAdmin = async function() {
    var email = (document.getElementById("a-email") ? document.getElementById("a-email").value : "").trim();
    var pass = document.getElementById("a-pass").value.trim();
    if (!email || !pass) return toast("Saisissez votre e-mail et votre mot de passe");
    if (!sb) return toast("Erreur de connexion serveur");

    const { data, error } = await sb.auth.signInWithPassword({ email: email, password: pass });
    if (error || !data.user) return toast("❌ Identifiants incorrects");

    document.getElementById("a-login").style.display = "none";
    document.getElementById("a-dash").style.display = "block";
    await syncFromSupabase();
    refreshAdmin();
    if (typeof window.updateKPIs === 'function') window.updateKPIs();
    toast("Connexion sécurisée réussie 🔒");
  };
})();

/* === RECHERCHE SUIVI COLIS SECURISEE === */
(function() {
  var origRunSearch = window.runSearch;
  window.runSearch = async function(q, container) {
    if (!q) {
      container.innerHTML = "<p>Veuillez saisir un pseudo ou un code.</p>";
      return;
    }
    var codeIdx = liveCodes.findIndex(function(c) {
      return c.code.toLowerCase() === q || c.pseudo.toLowerCase() === q;
    });
    if (codeIdx >= 0) return origRunSearch(q, container);

    if (sb) {
      const { data, error } = await sb.rpc("get_order_tracking", { p_query: q });
      if (error) { container.innerHTML = '<p style="color:#c62828">' + esc(error.code === 'P0001' ? error.message : 'Recherche impossible pour le moment, réessayez.') + '</p>'; return; }
      if (data && data.length > 0) {
        var fo = data[0];
        container.innerHTML = '<div class="box" style="margin-top:10px">' +
          '<p><strong>Commande ' + fo.numero_commande + '</strong> — Statut : <span class="tag">' + esc(statutClair(fo.statut)) + '</span></p>' +
          (fo.tracking ? '<p style="margin-top:6px">Suivi colis : <strong>' + fo.tracking + '</strong></p>' : '') +
          '</div>';
        return;
      }
    }
    container.innerHTML = '<p style="color:#666">Aucun panier Live ou commande trouvé pour cette recherche.</p>';
  };
})();
/* === CARTES VENTES DU JOUR / PANIER MOYEN + STATS === */
window.initProUI = function() {
  var dash = document.getElementById('a-dash');
  if (!dash) return;

  var bottom = document.getElementById('dl-bottom-bar');
  if (bottom) bottom.remove();

  if (!document.getElementById('dl-hero-cards')) {
    var h = document.createElement('div');
    h.id = 'dl-hero-cards';
    h.className = 'dl-hero-cards';
    h.innerHTML =
      '<div class="dl-hero-card rose"><span>Ventes du jour</span><strong id="dl-today-ca">0.00 €</strong></div>' +
      '<div class="dl-hero-card dark"><span>Panier moyen</span><strong id="dl-avg-cart">0.00 €</strong></div>';
    dash.insertBefore(h, dash.firstChild);
  }
};

window.renderHourlyStats = async function() {
  var box = document.getElementById('dl-hours-chart');
  var sum = document.getElementById('dl-peak-summary');
  if (!box || typeof sb === 'undefined' || !sb) return;

  var [resO, resC] = await Promise.all([
    sb.from('commandes').select('created_at, total, statut, articles'),
    sb.from('codes_live').select('utilise')
  ]);

  var list = (resO.data || []).filter(function(o) { return commandeEncaissee(o.statut); });
  if (!list.length) { sum.textContent = 'Aucune vente enregistrée pour le moment.'; return; }

  var totalCodes = (resC.data || []).length;
  var usedCodes = (resC.data || []).filter(function(c) { return c.utilise; }).length;
  var convRate = totalCodes > 0 ? Math.round((usedCodes / totalCodes) * 100) : 100;

  var itemsMap = {};
  list.forEach(function(o) {
    (o.articles || []).forEach(function(a) {
      var name = a.nom || a.prod || 'Article';
      var qty = Number(a.qty || a.qte || 1);
      itemsMap[name] = (itemsMap[name] || 0) + qty;
    });
  });
  var topItems = Object.keys(itemsMap).sort(function(a, b) { return itemsMap[b] - itemsMap[a]; }).slice(0, 3);

  var slots = { '🌅 Matin (6h–12h)': { c: 0, ca: 0 }, '☀️ Après-midi (12h–19h)': { c: 0, ca: 0 }, '🌙 Soirée Live (19h–6h)': { c: 0, ca: 0 } };
  var days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  var daysMap = {};

  list.forEach(function(o) {
    var d = new Date(o.created_at);
    var h = d.getHours();
    var amt = Number(o.total || 0);
    var key = (h >= 6 && h < 12) ? '🌅 Matin (6h–12h)' : (h >= 12 && h < 19) ? '☀️ Après-midi (12h–19h)' : '🌙 Soirée Live (19h–6h)';
    slots[key].c++; slots[key].ca += amt;
    var dayName = days[d.getDay()];
    if (!daysMap[dayName]) daysMap[dayName] = { c: 0, ca: 0 };
    daysMap[dayName].c++; daysMap[dayName].ca += amt;
  });

  var bestDay = Object.keys(daysMap).sort(function(a, b) { return daysMap[b].ca - daysMap[a].ca; })[0] || '-';
  sum.innerHTML = '🏆 Meilleur jour : <b>' + bestDay + '</b> • Taux codes payés : <b>' + convRate + '%</b>';

  var html = '<div style="background:#FAF8F5;border:1px solid #EAE3DA;border-radius:14px;padding:12px;margin-bottom:12px">' +
    '<div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:#78716C;margin-bottom:8px">🔥 Top 3 meilleures ventes</div>' +
    (topItems.length ? topItems.map(function(n, idx) {
      return '<div style="display:flex;justify-content:space-between;font-size:0.84rem;padding:4px 0"><span>' + (idx + 1) + '. ' + esc(n) + '</span><strong>' + itemsMap[n] + ' vendu(s)</strong></div>';
    }).join('') : '<div style="font-size:0.82rem;color:#78716C">Pas encore d’articles détaillés</div>') + '</div>';

  html += '<div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:#78716C;margin:10px 0 8px">⏰ Répartition par créneau</div>';
  var maxSlot = Math.max(1, slots['🌅 Matin (6h–12h)'].c, slots['☀️ Après-midi (12h–19h)'].c, slots['🌙 Soirée Live (19h–6h)'].c);
  Object.keys(slots).forEach(function(k) {
    var pct = Math.round((slots[k].c / maxSlot) * 100);
    html += '<div class="dl-bar-row"><div class="dl-bar-head"><span>' + k + '</span><span>' + slots[k].c + ' cmd (' + slots[k].ca.toFixed(0) + ' €)</span></div><div class="dl-bar-track"><div class="dl-bar-fill" style="width:' + pct + '%"></div></div></div>';
  });

  html += '<div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:#78716C;margin:14px 0 8px">📅 Ventes par jour</div>';
  var maxDay = Math.max.apply(null, Object.keys(daysMap).map(function(d) { return daysMap[d].ca; }).concat([1]));
  Object.keys(daysMap).sort(function(a, b) { return daysMap[b].ca - daysMap[a].ca; }).forEach(function(d) {
    var pct = Math.round((daysMap[d].ca / maxDay) * 100);
    html += '<div class="dl-bar-row"><div class="dl-bar-head"><span>' + d + '</span><span>' + daysMap[d].c + ' cmd (' + daysMap[d].ca.toFixed(2) + ' €)</span></div><div class="dl-bar-track"><div class="dl-bar-fill" style="width:' + pct + '%"></div></div></div>';
  });

  box.innerHTML = html;
};

window.updateKPIs = function() {
  if (typeof window.initProUI === 'function') window.initProUI();
  var today = new Date().toLocaleDateString('fr-FR'), tCA = 0, vOrd = 0, totCA = 0;
  (orders || []).forEach(function(o) {
    var st = (o.status || '').toLowerCase(), a = Number(o.total || 0);
    if (commandeEncaissee(st)) { vOrd++; totCA += a; if (o.date === today) tCA += a; }
  });
  var set = function(id, v) { var e = document.getElementById(id); if (e) e.textContent = v; };
  set('dl-today-ca', tCA.toFixed(2) + ' €');
  set('dl-avg-cart', (vOrd > 0 ? totCA / vOrd : 0).toFixed(2) + ' €');
};

setInterval(window.updateKPIs, 1000);

/* === INITIALISATION === */
(async () => {
  if (sb) {
    const { data: cfg } = await sb.from('parametres').select('id,banner_txt,hero_title,hero_img,en_direct,en_direct_le').eq('id', 1).single();
    if (cfg) {
      setDB('dl_cfg', { banner: cfg.banner_txt, heroTitle: cfg.hero_title, heroImg: cfg.hero_img || HERO_DEF });
      window.dlEnDirect = !!cfg.en_direct && cfg.en_direct_le && (Date.now() - new Date(cfg.en_direct_le).getTime() < 5 * 3600e3);
      if (typeof window.dlMajBoutonLive === 'function') window.dlMajBoutonLive();
    }
  }
  renderAll();
  syncFromSupabase();
  preparerCarteRelais();
  setTimeout(function() { if (window.lucide) lucide.createIcons(); }, 400);
})();
/* === FONCTIONS SECONDAIRES === */
function formatPrice(v) {
  const n = Number(String(v || 0).replace(',', '.'));
  return isNaN(n) ? '0.00 €' : n.toFixed(2) + ' €';
}

function isPaidStatus(st) {
  const s = String(st || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return s.indexOf('pay') !== -1 || s.indexOf('exp') !== -1 || s.indexOf('livr') !== -1;
}

function isPendingStatus(st) {
  const s = String(st || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return s.indexOf('attente') !== -1 || s.indexOf('pending') !== -1;
}

function getOrderTotal(o) {
  return Number(String(o && o.total || 0).replace(',', '.')) || 0;
}

function getOrderPseudo(o) {
  return (o && (o.pseudo || o.pseudo_tiktok || '') || '').replace(/^@/, '');
}

function getOrderItemsList(o) {
  const items = o && o.items ? o.items : (o && o.articles ? o.articles : []);
  if (typeof items === 'string') {
    try { return JSON.parse(items); } catch (e) { return []; }
  }
  return Array.isArray(items) ? items : [];
}

function getOrderItemsText(o) {
  return getOrderItemsList(o).map(function(it) {
    const qty = it.qty || it.quantite || 1;
    return qty + 'x ' + itemLabel(it);
  }).join(', ');
}

window.copyLiveCode = function() {
  const el = document.getElementById('lc-result');
  const code = el ? el.textContent.trim() : '';
  if (!code || code === '—') return toast('Aucun code à copier');
  if (navigator.clipboard) navigator.clipboard.writeText(code).then(function() { toast('Code copié : ' + code); });
  else toast('Copie impossible');
};

window.printLiveLabel = function() {
  if (!liveCodes.length) return toast('Aucun code à imprimer');
  imprimerEtiquetteLive(liveCodes[0]);
};

window.printLiveLabels = function() {
  if (!liveCodes.length) return toast('Aucun code actif à imprimer');
  const win = window.open('', '_blank');
  let html = '<html><body style="font-family:sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:12px">';
  liveCodes.forEach(function(c) {
    html += '<div style="border:2px dashed #111;padding:10px;text-align:center;border-radius:8px"><b style="font-size:18px">' + esc(c.code) + '</b><br>' + esc(c.pseudo) + '<br><small>' + esc(c.prod) + ' (' + esc(c.size) + ')</small><br><b>' + esc(c.price) + ' €</b></div>';
  });
  win.document.write(html + '</body></html>');
  win.document.close();
  win.print();
};

window.toggleAdminPanel = function() {
  const dash = document.getElementById('a-dash');
  if (!dash) return;
  dash.style.display = dash.style.display === 'none' ? 'block' : 'none';
};

window.refreshAll = function() {
  syncFromSupabase().then(function() {
    renderAll();
    if (document.getElementById('a-dash') && document.getElementById('a-dash').style.display === 'block') refreshAdmin();
    if (typeof window.updateKPIs === 'function') window.updateKPIs();
  });
};

window.addEventListener('keydown', function(e) {
  if (e.key !== 'Escape') return;
  const guide = document.getElementById('dl-guide');
  if (guide && guide.style.display !== 'none') { guide.style.display = 'none'; return; }
  if (pageHistory.length > 1) goBack();
});

window.addEventListener('online', function() { toast('Connexion rétablie'); });
window.addEventListener('offline', function() { toast('Mode hors-ligne'); });
/* === FIN DU FICHIER === */
(function() { const a = document.getElementById('dl-annee'); if (a) a.textContent = new Date().getFullYear(); })();
(function() {
  function boot() {
    if (typeof window.initProUI === 'function') window.initProUI();
    if (typeof window.updateKPIs === 'function') window.updateKPIs();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  setInterval(boot, 2000);
})();

window.addEventListener('error', function(e) {
  console.error('Erreur JS:', e.message || e);
});

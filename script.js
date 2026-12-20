const SUPABASE_URL = 'https://' + 'gkubrzlkurovvrhjsbwt' + '.supabase.co';
const SUPABASE_KEY = 'sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG';
const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const PAYPAL_URL = 'https://' + 'paypal.me';
const STRIPE_URL = 'https://' + 'stripe.com';
const HERO_DEF = '';
const PROD_DEF = 'https://' + 'placehold.co' + '/600x600/e8d5cf/9e4758?text=DISCOUNT+LIVE';

const DEFAULT_PRODS = [
  { id: 'LIVE-101', nom: 'Robe de Soiree Satinee', prix: 89, image: PROD_DEF, tailles: 'S,M,L', stock: 12, en_live: true, desc: 'Coupe fluide en satin de soie.' },
  { id: 'LIVE-102', nom: 'Tailleur Emeraude Couture', prix: 129, image: PROD_DEF, tailles: 'S,M,L', stock: 2, en_live: true, desc: 'Ensemble veste cintree et pantalon.' },
  { id: 'COL-201', nom: 'Blouse Dentelle Doree', prix: 65, image: PROD_DEF, tailles: 'S,M,L,XL', stock: 15, en_live: false, desc: 'Finitions brodees main.' }
];

function getDB(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
function setDB(k, val) { try { localStorage.setItem(k, JSON.stringify(val)); } catch (e) { toast('Memoire pleine'); } }

let prods = getDB('dl_prods', DEFAULT_PRODS);
let orders = getDB('dl_orders', []);
let liveCodes = getDB('dl_codes', []);
let promos = getDB('dl_promos', { LIVE10: 10 });
let cart = getDB('dl_cart', []);
let activePromo = null;
let selectedSize = '';
let editProdIndex = -1;
let pageHistory = ['p-live'];
let tapCount = 0;
let tapTimer = null;

async function syncFromSupabase() {
  if (!sb) return;
  try {
    const [resP, resC, resO] = await Promise.all([
      sb.from('produits').select('*').order('created_at', { ascending: false }),
      sb.from('codes_live').select('*').eq('utilise', false).order('created_at', { ascending: false }),
      sb.from('commandes').select('*').order('created_at', { ascending: false })
    ]);
    if (resP.data && resP.data.length > 0) {
      prods = resP.data.map(function(p) {
        return { db_id: p.id, id: p.ref_code || 'PRD-' + p.id, nom: p.nom, prix: p.prix, image: p.image_url || PROD_DEF, tailles: p.tailles || 'S,M,L', stock: p.stock || 10, en_live: !!p.en_vedette, desc: p.description || '' };
      });
      setDB('dl_prods', prods);
    }
    if (resC.data) {
      liveCodes = resC.data.map(function(c) {
        return { db_id: c.id, code: c.code, pseudo: c.pseudo_tiktok, prod: c.description, size: c.taille || 'Unique', price: c.montant };
      });
      setDB('dl_codes', liveCodes);
    }
    if (resO.data) {
      orders = resO.data.map(function(o) {
        return { db_id: o.id, id: o.numero_commande, date: new Date(o.created_at).toLocaleDateString('fr-FR'), name: o.client_nom || o.pseudo_tiktok, pseudo: o.pseudo_tiktok, mail: o.email || '', phone: o.telephone || '', addr: o.adresse || '', shipping: (o.livraison_mode || '') + (o.point_relais ? ' (' + o.point_relais + ')' : ''), items: o.articles || [], total: o.total, status: o.statut, tracking: o.tracking || '' };
      });
      setDB('dl_orders', orders);
    }
    renderAll();
    if (document.getElementById('a-dash') && document.getElementById('a-dash').style.display === 'block') refreshAdmin();
  } catch (err) { console.error('Erreur sync:', err); }
}

function toast(msg) {
  let el = document.querySelector('.toast-notif');
  if (!el) { el = document.createElement('div'); el.className = 'toast-notif'; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('show');
  setTimeout(function() { el.classList.remove('show'); }, 2800);
}

function showPage(id) {
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
  const target = document.getElementById(id);
  if (target) { target.classList.add('active'); if (pageHistory[pageHistory.length - 1] !== id) pageHistory.push(id); }
  window.scrollTo(0, 0);
}

function goBack() {
  if (pageHistory.length > 1) {
    pageHistory.pop(); const prev = pageHistory[pageHistory.length - 1];
    document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
    document.getElementById(prev).classList.add('active');
  } else { showPage('p-live'); }
}

function handleLogoTap() {
  tapCount++; clearTimeout(tapTimer);
  if (tapCount >= 5) { tapCount = 0; showPage('p-admin'); toast('Acces Back-Office'); }
  else { tapTimer = setTimeout(function() { tapCount = 0; showPage('p-live'); }, 800); }
}

function validImg(url, fallback) { if (!url || url.indexOf('unsplash.com') >= 0 || url.length < 15) return fallback; return url; }

function renderAll() {
  const cfg = getDB('dl_cfg', { banner: 'Ce soir a 20h30', heroTitle: "L'Elegance en Direct", heroImg: HERO_DEF });
  const bDate = document.getElementById('b-date'); const hTitle = document.getElementById('hero-title-display'); const hb = document.getElementById('hero-banner');
  if (bDate) bDate.textContent = cfg.banner;
  if (hTitle) hTitle.textContent = cfg.heroTitle;
  if (hb) {
    const bgUrl = validImg(cfg.heroImg, '');
    if (bgUrl) hb.style.backgroundImage = 'linear-gradient(rgba(22,22,22,0.35), rgba(22,22,22,0.65)), url("' + bgUrl + '")';
    else hb.style.backgroundImage = 'linear-gradient(135deg, #2c221e 0%, #5c3a3e 50%, #161616 100%)';
  }
  const liveGrid = document.getElementById('live-list'); const shopGrid = document.getElementById('shop-grid');
  if (liveGrid) liveGrid.innerHTML = prods.filter(function(p) { return p.en_live; }).map(cardHTML).join('');
  if (shopGrid) shopGrid.innerHTML = prods.map(cardHTML).join('');
  updateCartUI();
}

function cardHTML(p) {
  const imgUrl = validImg(p.image, PROD_DEF);
  return '<div class="card" onclick="openDetail(\'' + p.id + '\')">' + (p.en_live ? '<span class="badge-live">EN LIVE</span>' : '') +
    '<div class="card-img"><img src="' + imgUrl + '" alt="' + p.nom + '"></div>' +
    '<div style="padding:12px 12px 0"><h3 style="font-size:16px;margin-bottom:4px">' + p.nom + '</h3>' +
    '<p style="font-weight:700;color:var(--rose)">' + Number(p.prix).toFixed(2) + ' €</p>' +
    '<button class="btn" style="width:100%;margin-top:10px">Voir l article</button></div></div>';
}

function openDetail(id) {
  const p = prods.find(function(x) { return x.id === id; }); if (!p) return;
  const imgUrl = validImg(p.image, PROD_DEF);
  const sizeArr = (p.tailles || 'Unique').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  selectedSize = sizeArr[0] || 'Unique';
  const sizeBtns = sizeArr.map(function(s, idx) { return '<button type="button" class="size-btn ' + (idx === 0 ? 'active' : '') + '" onclick="selectSize(this, \'' + s + '\')">' + s + '</button>'; }).join('');
  document.getElementById('prod-detail-box').innerHTML = '<div class="prod-detail"><img src="' + imgUrl + '" alt="' + p.nom + '"><div><span class="tag">' + p.id + '</span><h2 style="margin-top:10px">' + p.nom + '</h2><h3 style="color:var(--rose);margin:8px 0">' + Number(p.prix).toFixed(2) + ' €</h3><p style="color:#555;margin-bottom:14px">' + (p.desc || 'Piece exclusive selectionnee pour nos lives.') + '</p><p style="font-size:13px;font-weight:700">Choisir la taille :</p><div class="size-group">' + sizeBtns + '</div><button class="btn" style="width:100%" onclick="addToCart(\'' + p.id + '\')">Ajouter au panier</button></div></div>';
  showPage('p-detail');
}

function selectSize(btn, s) { selectedSize = s; document.querySelectorAll('.size-btn').forEach(function(b) { b.classList.remove('active'); }); btn.classList.add('active'); }

function addToCart(id) {
  const p = prods.find(function(x) { return x.id === id; }); if (!p) return;
  cart.push({ id: p.id, nom: p.nom, prix: Number(p.prix), size: selectedSize || 'Unique', qty: 1 });
  setDB('dl_cart', cart); updateCartUI(); toast('Ajoute au panier !');
}

function removeFromCart(idx) { cart.splice(idx, 1); setDB('dl_cart', cart); updateCartUI(); }

function addExpressItem() {
  const ref = document.getElementById('exp-ref').value.trim().toLowerCase();
  const pos = liveCodes.findIndex(item => item.code.toLowerCase() === ref);
  if (pos === -1) return toast('Code Live introuvable ou déjà utilisé');
  recoverLiveItem(pos);
}

function applyPromo() {
  const code = document.getElementById('promo-inp').value.trim().toUpperCase();
  if (promos[code]) { activePromo = { code: code, pct: promos[code] }; updateCartUI(); toast('Code promo applique : -' + promos[code] + '%'); }
  else { toast('Code promo invalide'); }
}
function updateCartUI() {
  const cnt = document.getElementById('c-cnt'); if (cnt) cnt.textContent = cart.length;
  const box = document.getElementById('cart-items'); if (!box) return;
  box.innerHTML = cart.length ? cart.map(function(it, idx) {
    return '<div class="row"><span><strong>' + it.nom + '</strong> (' + it.size + ') — ' + Number(it.prix).toFixed(2) + ' €</span><button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" onclick="removeFromCart(' + idx + ')">✕</button></div>';
  }).join('') : '<p style="color:#666;font-size:13px">Votre panier est vide.</p>';

  const sub = cart.reduce(function(s, it) { return s + Number(it.prix); }, 0);
  const disc = activePromo ? (sub * activePromo.pct / 100) : 0;
  const shipSel = document.getElementById('ship-mode');
  let ship = shipSel ? Number(shipSel.value) : 4.90;
  if (sub - disc >= 100 && ship > 0) ship = 0;

  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  const discRow = document.getElementById('cart-disc-row');
  if (disc > 0) { discRow.style.display = 'block'; document.getElementById('cart-disc').textContent = disc.toFixed(2); }
  else { discRow.style.display = 'none'; }
  document.getElementById('cart-ship').textContent = ship.toFixed(2);
  document.getElementById('cart-tot').textContent = Math.max(0, sub - disc + ship).toFixed(2);
}

async function checkout() {
  if (!cart.length) return toast('Votre panier est vide');
  if (!document.getElementById('o-cgv').checked) return toast('Veuillez accepter les CGV');

  const fname = document.getElementById('o-fname').value.trim();
  const lname = document.getElementById('o-lname').value.trim();
  const pseudo = document.getElementById('o-pseudo').value.trim();
  const phone = document.getElementById('o-phone').value.trim();
  const mail = document.getElementById('o-mail').value.trim();
  const addr = document.getElementById('o-addr').value.trim();
  const zip = document.getElementById('o-zip').value.trim();
  const city = document.getElementById('o-city').value.trim();
  const country = document.getElementById('o-country').value;
  const relay = document.getElementById('o-relay').value.trim();

  if (!fname || !lname || !pseudo || !phone || !mail || !addr || !zip || !city) return toast('Remplissez tous les champs obligatoires (*)');

  const shipSel = document.getElementById('ship-mode');
  const shipLabel = shipSel.options[shipSel.selectedIndex].getAttribute('data-label') || 'Livraison';
  const total = Number(document.getElementById('cart-tot').textContent);
  const cmdId = 'TIK-' + Math.floor(100000 + Math.random() * 900000);
  const fullAddr = addr + ', ' + zip + ' ' + city + ' (' + country + ')';

  const newOrder = {
    id: cmdId, date: new Date().toLocaleDateString('fr-FR'), name: fname + ' ' + lname,
    pseudo: pseudo, mail: mail, phone: phone, addr: fullAddr,
    shipping: shipLabel + (relay ? ' - Relais: ' + relay : ''),
    items: cart.slice(), total: total, status: 'En attente de paiement', tracking: ''
  };

  if (sb) {
    const { data, error } = await sb.from('commandes').insert([{
      numero_commande: cmdId, client_nom: newOrder.name, pseudo_tiktok: pseudo,
      telephone: phone, email: mail, articles: newOrder.items,
      livraison_mode: shipLabel, point_relais: relay, adresse: fullAddr,
      total: total, statut: 'En attente de paiement'
    }]).select();
    if (!error && data && data[0]) newOrder.db_id = data[0].id;
  }

  orders.unshift(newOrder);
  setDB('dl_orders', orders);
  cart = []; activePromo = null; setDB('dl_cart', cart);
  updateCartUI();

  document.getElementById('pay-id').textContent = cmdId;
  document.getElementById('pay-amt').textContent = total.toFixed(2) + ' €';
  document.getElementById('btn-pp').href = PAYPAL_URL;
  document.getElementById('btn-cb').href = STRIPE_URL;
  document.getElementById('pay-box').style.display = 'block';
  document.getElementById('pay-box').scrollIntoView({ behavior: 'smooth' });
  toast('Commande enregistree en ligne !');
}

function searchCode() {
  const q = document.getElementById('q-code').value.trim().toLowerCase();
  const box = document.getElementById('search-result-box');
  box.style.display = 'block';
  runSearch(q, box);
}

function searchCodeFromPage() {
  const q = document.getElementById('q-code-page').value.trim().toLowerCase();
  let box = document.getElementById('page-search-res');
  if (!box) { box = document.createElement('div'); box.id = 'page-search-res'; box.style.marginTop = '14px'; document.querySelector('#p-code-live .box').appendChild(box); }
  runSearch(q, box);
}

function runSearch(q, container) {
  if (!q) { container.innerHTML = '<p>Veuillez saisir un pseudo ou un code.</p>'; return; }
  const codeIdx = liveCodes.findIndex(function(c) { return c.code.toLowerCase() === q || c.pseudo.toLowerCase() === q; });
  if (codeIdx >= 0) {
    const fc = liveCodes[codeIdx];
    container.innerHTML = '<div class="box" style="margin-top:10px"><p><strong>' + fc.code + ' (' + fc.pseudo + ') :</strong> ' + fc.prod + ' (Taille ' + fc.size + ') — <strong>' + fc.price + ' €</strong></p><button class="btn" style="margin-top:10px" onclick="recoverLiveItem(' + codeIdx + ')">Recuperer dans mon panier</button></div>';
    return;
  }
  const fo = orders.find(function(o) { return o.id.toLowerCase() === q || o.name.toLowerCase().indexOf(q) >= 0 || (o.tracking && o.tracking.toLowerCase() === q); });
  if (fo) {
    container.innerHTML = '<div class="box" style="margin-top:10px"><p><strong>Commande ' + fo.id + '</strong> — Statut : <span class="tag">' + fo.status + '</span></p>' + (fo.tracking ? '<p style="margin-top:6px">Suivi colis : <strong>' + fo.tracking + '</strong></p>' : '') + '</div>';
    return;
  }
  container.innerHTML = '<p style="color:#666">Aucun panier Live ou commande trouve pour cette recherche.</p>';
}

async function recoverLiveItem(idx) {
  const fc = liveCodes[idx]; if (!fc) return;
  cart.push({ id: fc.code, nom: fc.prod + ' (' + fc.code + ')', prix: Number(fc.price), size: fc.size || 'Unique', qty: 1 });
  setDB('dl_cart', cart);
  if (!document.getElementById('o-pseudo').value) document.getElementById('o-pseudo').value = fc.pseudo;
  if (sb && fc.db_id) { await sb.from('codes_live').update({ utilise: true }).eq('id', fc.db_id); }
  liveCodes.splice(idx, 1); setDB('dl_codes', liveCodes);
  updateCartUI(); showPage('p-cart');
  toast('Article Live recupere dans votre panier !');
}

function loginClient() {
  const mail = document.getElementById('c-mail').value.trim().toLowerCase();
  if (!mail) return toast('Entrez votre e-mail');
  const myOrders = orders.filter(function(o) { return o.mail.toLowerCase() === mail; });
  document.getElementById('c-login').style.display = 'none';
  document.getElementById('c-dash').style.display = 'block';
  document.getElementById('c-user-mail').textContent = mail;
  document.getElementById('c-orders').innerHTML = myOrders.length ? myOrders.map(function(o) {
    return '<div class="box" style="margin-bottom:10px"><strong>' + o.id + '</strong> (' + o.date + ') — ' + o.total + ' € — Statut : <span class="tag">' + o.status + '</span>' + (o.tracking ? '<p style="margin-top:6px">N° Suivi : <strong>' + o.tracking + '</strong></p>' : '') + '</div>';
  }).join('') : '<p style="color:#666">Aucune commande associee a cet e-mail.</p>';
}

function logoutClient() {
  document.getElementById('c-login').style.display = 'block';
  document.getElementById('c-dash').style.display = 'none';
}

function switchTab(id, btn) {
  document.querySelectorAll('.adm-pane').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.adm-tab').forEach(function(b) { b.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
  if (typeof syncFromSupabase === 'function') syncFromSupabase();
  if (id === 't-stats' && typeof renderHourlyStats === 'function') renderHourlyStats();
}

function getNextSequentialCode() {
  const seq = Number(localStorage.getItem('dl_seq') || 0) + 1;
  return 'LIVE-' + String(seq).padStart(3, '0');
}
function updateCartUI() {
  const cnt = document.getElementById('c-cnt'); if (cnt) cnt.textContent = cart.length;
  const box = document.getElementById('cart-items'); if (!box) return;
  box.innerHTML = cart.length ? cart.map(function(it, idx) {
    return '<div class="row"><span><strong>' + it.nom + '</strong> (' + it.size + ') — ' + Number(it.prix).toFixed(2) + ' €</span><button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" onclick="removeFromCart(' + idx + ')">✕</button></div>';
  }).join('') : '<p style="color:#666;font-size:13px">Votre panier est vide.</p>';

  const sub = cart.reduce(function(s, it) { return s + Number(it.prix); }, 0);
  const disc = activePromo ? (sub * activePromo.pct / 100) : 0;
  const shipSel = document.getElementById('ship-mode');
  let ship = shipSel ? Number(shipSel.value) : 4.90;
  if (sub - disc >= 100 && ship > 0) ship = 0;

  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  const discRow = document.getElementById('cart-disc-row');
  if (disc > 0) { discRow.style.display = 'block'; document.getElementById('cart-disc').textContent = disc.toFixed(2); }
  else { discRow.style.display = 'none'; }
  document.getElementById('cart-ship').textContent = ship.toFixed(2);
  document.getElementById('cart-tot').textContent = Math.max(0, sub - disc + ship).toFixed(2);
}

async function checkout() {
  if (!cart.length) return toast('Votre panier est vide');
  if (!document.getElementById('o-cgv').checked) return toast('Veuillez accepter les CGV');

  const fname = document.getElementById('o-fname').value.trim();
  const lname = document.getElementById('o-lname').value.trim();
  const pseudo = document.getElementById('o-pseudo').value.trim();
  const phone = document.getElementById('o-phone').value.trim();
  const mail = document.getElementById('o-mail').value.trim();
  const addr = document.getElementById('o-addr').value.trim();
  const zip = document.getElementById('o-zip').value.trim();
  const city = document.getElementById('o-city').value.trim();
  const country = document.getElementById('o-country').value;
  const relay = document.getElementById('o-relay').value.trim();

  if (!fname || !lname || !pseudo || !phone || !mail || !addr || !zip || !city) return toast('Remplissez tous les champs obligatoires (*)');

  const shipSel = document.getElementById('ship-mode');
  const shipLabel = shipSel.options[shipSel.selectedIndex].getAttribute('data-label') || 'Livraison';
  const total = Number(document.getElementById('cart-tot').textContent);
  const cmdId = 'TIK-' + Math.floor(100000 + Math.random() * 900000);
  const fullAddr = addr + ', ' + zip + ' ' + city + ' (' + country + ')';

  const newOrder = {
    id: cmdId, date: new Date().toLocaleDateString('fr-FR'), name: fname + ' ' + lname,
    pseudo: pseudo, mail: mail, phone: phone, addr: fullAddr,
    shipping: shipLabel + (relay ? ' - Relais: ' + relay : ''),
    items: cart.slice(), total: total, status: 'En attente de paiement', tracking: ''
  };

  if (sb) {
    const { data, error } = await sb.from('commandes').insert([{
      numero_commande: cmdId, client_nom: newOrder.name, pseudo_tiktok: pseudo,
      telephone: phone, email: mail, articles: newOrder.items,
      livraison_mode: shipLabel, point_relais: relay, adresse: fullAddr,
      total: total, statut: 'En attente de paiement'
    }]).select();
    if (!error && data && data[0]) newOrder.db_id = data[0].id;
  }

  orders.unshift(newOrder);
  setDB('dl_orders', orders);
  cart = []; activePromo = null; setDB('dl_cart', cart);
  updateCartUI();

  document.getElementById('pay-id').textContent = cmdId;
  document.getElementById('pay-amt').textContent = total.toFixed(2) + ' €';
  document.getElementById('btn-pp').href = PAYPAL_URL;
  document.getElementById('btn-cb').href = STRIPE_URL;
  document.getElementById('pay-box').style.display = 'block';
  document.getElementById('pay-box').scrollIntoView({ behavior: 'smooth' });
  toast('Commande enregistree en ligne !');
}

function searchCode() {
  const q = document.getElementById('q-code').value.trim().toLowerCase();
  const box = document.getElementById('search-result-box');
  box.style.display = 'block';
  runSearch(q, box);
}

function searchCodeFromPage() {
  const q = document.getElementById('q-code-page').value.trim().toLowerCase();
  let box = document.getElementById('page-search-res');
  if (!box) { box = document.createElement('div'); box.id = 'page-search-res'; box.style.marginTop = '14px'; document.querySelector('#p-code-live .box').appendChild(box); }
  runSearch(q, box);
}

function runSearch(q, container) {
  if (!q) { container.innerHTML = '<p>Veuillez saisir un pseudo ou un code.</p>'; return; }
  const codeIdx = liveCodes.findIndex(function(c) { return c.code.toLowerCase() === q || c.pseudo.toLowerCase() === q; });
  if (codeIdx >= 0) {
    const fc = liveCodes[codeIdx];
    container.innerHTML = '<div class="box" style="margin-top:10px"><p><strong>' + fc.code + ' (' + fc.pseudo + ') :</strong> ' + fc.prod + ' (Taille ' + fc.size + ') — <strong>' + fc.price + ' €</strong></p><button class="btn" style="margin-top:10px" onclick="recoverLiveItem(' + codeIdx + ')">Recuperer dans mon panier</button></div>';
    return;
  }
  const fo = orders.find(function(o) { return o.id.toLowerCase() === q || o.name.toLowerCase().indexOf(q) >= 0 || (o.tracking && o.tracking.toLowerCase() === q); });
  if (fo) {
    container.innerHTML = '<div class="box" style="margin-top:10px"><p><strong>Commande ' + fo.id + '</strong> — Statut : <span class="tag">' + fo.status + '</span></p>' + (fo.tracking ? '<p style="margin-top:6px">Suivi colis : <strong>' + fo.tracking + '</strong></p>' : '') + '</div>';
    return;
  }
  container.innerHTML = '<p style="color:#666">Aucun panier Live ou commande trouve pour cette recherche.</p>';
}

async function recoverLiveItem(idx) {
  const fc = liveCodes[idx]; if (!fc) return;
  cart.push({ id: fc.code, nom: fc.prod + ' (' + fc.code + ')', prix: Number(fc.price), size: fc.size || 'Unique', qty: 1 });
  setDB('dl_cart', cart);
  if (!document.getElementById('o-pseudo').value) document.getElementById('o-pseudo').value = fc.pseudo;
  if (sb && fc.db_id) { await sb.from('codes_live').update({ utilise: true }).eq('id', fc.db_id); }
  liveCodes.splice(idx, 1); setDB('dl_codes', liveCodes);
  updateCartUI(); showPage('p-cart');
  toast('Article Live recupere dans votre panier !');
}

function loginClient() {
  const mail = document.getElementById('c-mail').value.trim().toLowerCase();
  if (!mail) return toast('Entrez votre e-mail');
  const myOrders = orders.filter(function(o) { return o.mail.toLowerCase() === mail; });
  document.getElementById('c-login').style.display = 'none';
  document.getElementById('c-dash').style.display = 'block';
  document.getElementById('c-user-mail').textContent = mail;
  document.getElementById('c-orders').innerHTML = myOrders.length ? myOrders.map(function(o) {
    return '<div class="box" style="margin-bottom:10px"><strong>' + o.id + '</strong> (' + o.date + ') — ' + o.total + ' € — Statut : <span class="tag">' + o.status + '</span>' + (o.tracking ? '<p style="margin-top:6px">N° Suivi : <strong>' + o.tracking + '</strong></p>' : '') + '</div>';
  }).join('') : '<p style="color:#666">Aucune commande associee a cet e-mail.</p>';
}

function logoutClient() {
  document.getElementById('c-login').style.display = 'block';
  document.getElementById('c-dash').style.display = 'none';
}

function switchTab(id, btn) {
  document.querySelectorAll('.adm-pane').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.adm-tab').forEach(function(b) { b.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
  if (typeof syncFromSupabase === 'function') syncFromSupabase();
  if (id === 't-stats' && typeof renderHourlyStats === 'function') renderHourlyStats();
}

function getNextSequentialCode() {
  const seq = Number(localStorage.getItem('dl_seq') || 0) + 1;
  return 'LIVE-' + String(seq).padStart(3, '0');
}
function refreshAdmin() {
  const ca = orders.reduce(function(s, o) { return s + Number(o.total); }, 0);
  document.getElementById('k-ca').textContent = ca.toFixed(2) + ' €';
  document.getElementById('k-ord').textContent = orders.length;
  document.getElementById('k-cod').textContent = liveCodes.length;
  document.getElementById('k-cli').textContent = new Set(orders.map(function(o) { return o.mail; })).size;

  const nextPreview = document.getElementById('next-code-preview');
  if (nextPreview) nextPreview.textContent = getNextSequentialCode();

  const cfg = getDB('dl_cfg', { banner: 'Ce soir a 20h30', heroTitle: "L'Elegance en Direct", heroImg: HERO_DEF });
  document.getElementById('adm-banner-txt').value = cfg.banner;
  document.getElementById('adm-hero-title').value = cfg.heroTitle;
  document.getElementById('adm-hero-img').value = cfg.heroImg.indexOf('data:') === 0 ? '' : cfg.heroImg;

  const codesList = document.getElementById('a-codes-list');
  if (codesList) {
    codesList.innerHTML = liveCodes.length ? liveCodes.map(function(c, idx) {
      return '<div class="row"><span style="font-size:13px"><span class="tag">' + c.code + '</span> <strong>' + c.pseudo + '</strong> — ' + c.prod + ' (' + c.size + ') • ' + c.price + ' €</span><button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" onclick="deleteLiveCode(' + idx + ')">✕</button></div>';
    }).join('') : '<p style="font-size:12px;color:#666">Aucun code Live genere.</p>';
  }

  document.getElementById('a-prods').innerHTML = prods.map(function(p, i) {
    return '<div class="row"><span style="flex:1"><strong>' + p.nom + '</strong> (' + p.prix + ' €)</span><div style="display:flex;gap:6px"><button class="btn" style="padding:6px 10px" onclick="editProd(' + i + ')">Modifier</button><button class="btn" style="padding:6px 10px;background:var(--rose);border-color:var(--rose)" onclick="deleteProd(' + i + ')">Supprimer</button></div></div>';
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

  document.getElementById('a-orders').innerHTML = filteredOrders.length ? filteredOrders.map(function(o) {
    const realIdx = orders.indexOf(o);
    const itemsTxt = (o.items || []).map(function(it) { return it.nom + ' (' + it.size + ')'; }).join(', ');
    const statutNorm = (o.status || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const isPaid = statutNorm.indexOf('pay') !== -1;
    return '<div class="box" style="margin-bottom:10px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><strong>' + o.id + ' — ' + o.name + '</strong><strong style="color:var(--rose)">' + o.total + ' €</strong></div>' +
      '<p style="font-size:12px;color:#555;margin:4px 0">Articles : ' + itemsTxt + '</p>' +
      '<p style="font-size:12px;color:#555">Livraison : ' + (o.shipping || 'Standard') + ' | ' + o.addr + ' | Tel: ' + o.phone + '</p>' +
      '<div class="form-row-2" style="margin-top:6px">' +
        '<select class="inp" style="margin:0" onchange="setOrderStatus(' + realIdx + ', this.value)">' +
          '<option value="En attente de paiement" ' + (o.status === 'En attente de paiement' ? 'selected' : '') + '>En attente paiement</option>' +
          '<option value="Payée" ' + (isPaid ? 'selected' : '') + '>Payée</option>' +
          '<option value="En preparation" ' + (o.status === 'En preparation' ? 'selected' : '') + '>En preparation</option>' +
          '<option value="Expediee" ' + (o.status === 'Expediee' ? 'selected' : '') + '>Expediee</option>' +
          '<option value="Annulée" ' + (o.status === 'Annulée' ? 'selected' : '') + '>Annulée</option>' +
        '</select>' +
        '<input type="text" class="inp" style="margin:0" placeholder="N° Suivi colis" value="' + (o.tracking || '') + '" onblur="setTracking(' + realIdx + ', this.value)">' +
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
  const liste = (cmd.items || []).map(x => '<li>' + (x.qty || 1) + 'x ' + (x.nom || x.name || '') + ' (' + (x.size || 'Unique') + ')</li>').join('');
  popup.document.write('<div style="font-family:sans-serif;padding:16px;border:2px solid #111"><h2>' + cmd.id + '</h2><p><strong>' + (cmd.name || '') + '</strong> (' + (cmd.pseudo || '') + ')<br>Tél : ' + (cmd.phone || '') + '</p><p>' + (cmd.shipping || cmd.addr || '') + '</p><ul>' + liste + '</ul><h3>Total : ' + Number(cmd.total || 0).toFixed(2) + ' €</h3></div><script>window.print();<\/script>');
  popup.document.close();
}

function editProd(i) {
  const p = prods[i]; if (!p) return;
  editProdIndex = i;
  document.getElementById('np-id').value = p.id || '';
  document.getElementById('np-name').value = p.nom || '';
  document.getElementById('np-price').value = p.prix || '';
  document.getElementById('np-img').value = p.image.indexOf('data:') === 0 ? '' : p.image;
  document.getElementById('np-sizes').value = p.tailles || 'S,M,L';
  document.getElementById('np-stock').value = p.stock || 10;
  document.getElementById('np-live').checked = !!p.en_live;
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

  liveCodes.unshift(newCodeObj);
  setDB('dl_codes', liveCodes);
  document.getElementById('lc-result').textContent = code;
  ['lc-pseudo', 'lc-prod', 'lc-size', 'lc-price'].forEach(function(id) { document.getElementById(id).value = ''; });
  refreshAdmin();
  toast('Code enregistre en ligne : ' + code);
}
async function saveProduct() {
  const nom = document.getElementById('np-name').value.trim();
  const prix = Number(document.getElementById('np-price').value);
  if (!nom || !prix) return toast('Nom et prix obligatoires');

  const existingImg = editProdIndex >= 0 ? prods[editProdIndex].image : PROD_DEF;
  const existingDbId = editProdIndex >= 0 ? prods[editProdIndex].db_id : null;
  const prodObj = {
    db_id: existingDbId,
    id: document.getElementById('np-id').value.trim() || 'PRD-' + Date.now(),
    nom: nom,
    prix: prix,
    image: document.getElementById('np-img').value.trim() || existingImg,
    tailles: document.getElementById('np-sizes').value.trim() || 'S,M,L',
    stock: Number(document.getElementById('np-stock').value) || 10,
    en_live: document.getElementById('np-live').checked,
    desc: editProdIndex >= 0 ? (prods[editProdIndex].desc || '') : ''
  };

  if (sb) {
    const payload = {
      ref_code: prodObj.id, nom: prodObj.nom, prix: prodObj.prix,
      image_url: prodObj.image, tailles: prodObj.tailles,
      stock: prodObj.stock, en_vedette: prodObj.en_live, description: prodObj.desc
    };
    if (existingDbId) {
      await sb.from('produits').update(payload).eq('id', existingDbId);
    } else {
      const { data, error } = await sb.from('produits').insert([payload]).select();
      if (!error && data && data.length > 0) prodObj.db_id = data[0].id;
    }
  }

  if (editProdIndex >= 0) {
    prods[editProdIndex] = prodObj;
    editProdIndex = -1;
    toast('Produit mis a jour en ligne');
  } else {
    prods.unshift(prodObj);
    toast('Produit enregistre en ligne');
  }

  ['np-id', 'np-name', 'np-price', 'np-img', 'np-sizes', 'np-stock'].forEach(function(id) {
    document.getElementById(id).value = '';
  });
  document.getElementById('np-live').checked = false;

  setDB('dl_prods', prods);
  renderAll();
  refreshAdmin();
}

async function deleteProd(i) {
  const target = prods[i];
  if (sb && target && target.db_id) {
    await sb.from('produits').delete().eq('id', target.db_id);
  }
  prods.splice(i, 1);
  editProdIndex = -1;
  setDB('dl_prods', prods);
  renderAll();
  refreshAdmin();
  toast('Produit supprime');
}

async function setOrderStatus(i, val) {
  orders[i].status = val;
  if (sb && orders[i].db_id) {
    await sb.from('commandes').update({ statut: val }).eq('id', orders[i].db_id);
  }
  setDB('dl_orders', orders);
  refreshAdmin();
  toast('Statut mis a jour en ligne');
}

async function setTracking(i, val) {
  const trk = val.trim();
  orders[i].tracking = trk;
  if (trk) orders[i].status = 'Expediee';
  if (sb && orders[i].db_id) {
    await sb.from('commandes').update({ tracking: trk, statut: orders[i].status }).eq('id', orders[i].db_id);
  }
  setDB('dl_orders', orders);
  refreshAdmin();
  toast('Numero de suivi enregistre');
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
  if (!k || !v) return toast('Champs requis');
  promos[k] = v; setDB('dl_promos', promos);
  if (sb) await sb.from('parametres').update({ promos }).eq('id', 1);
  toast('Promo enregistrée');
}

async function saveAppearance() {
  const b = document.getElementById('adm-banner-txt').value.trim() || 'Ce soir à 20h30';
  const t = document.getElementById('adm-hero-title').value.trim() || "L'Élégance en Direct";
  const im = document.getElementById('adm-hero-img').value.trim() || getDB('dl_cfg', {}).heroImg || HERO_DEF;
  const p = document.getElementById('adm-new-pin').value.trim();
  setDB('dl_cfg', { banner: b, heroTitle: t, heroImg: im });
  if (p) localStorage.setItem('dl_pin', p);
  if (sb) {
    const u = { banner_txt: b, hero_title: t, hero_img: im };
    if (p) u.admin_pin = p;
    const { error } = await sb.from('parametres').update(u).eq('id', 1);
    if (error) return alert('Erreur : ' + error.message);
  }
  renderAll(); toast('Réglages enregistrés en ligne');
}

function openLegal(type) {
  const map = {
    mentions: '<h3>Mentions Légales</h3><p>DISCOUNT LIVE — Prix TTC, TVA 20 % incluse.</p>',
    cgv: '<h3>CGV</h3><p>Prix TTC hors livraison. Réservation Live 24h.</p>',
    rgpd: '<h3>Confidentialité</h3><p>Données utilisées uniquement pour vos commandes.</p>',
    retours: '<h3>Livraison & Retours</h3><p>Expédition 48h (offerte dès 100 €). Retour 14j.</p>'
  };
  document.getElementById('legal-content').innerHTML = map[type] || '';
  showPage('p-legal');
}

function loadScriptAsync(url) {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = url;
    s.onload = resolve;
    s.onerror = resolve;
    document.head.appendChild(s);
  });
}

async function initMondialRelayWidget() {
  if (typeof window.jQuery === 'undefined') {
    await loadScriptAsync('https://' + 'code.' + 'jquery.com' + '/jquery-3.7.1.min.js');
  }
  if (window.jQuery && !window.jQuery.fn.MR_ParcelShopPicker) {
    await loadScriptAsync('https://' + 'widget.' + 'mondialrelay.com' + '/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js');
  }
  if (!window.jQuery || !window.jQuery.fn.MR_ParcelShopPicker) return;

  const zipVal = (document.getElementById('o-zip')?.value || '').trim() || '75001';
  const countryMap = { France: 'FR', Belgique: 'BE', Luxembourg: 'LU', Suisse: 'CH' };
  const countryVal = countryMap[document.getElementById('o-country')?.value] || 'FR';

  window.jQuery('#mr-widget-zone').MR_ParcelShopPicker({
    Target: '#o-relay',
    Brand: 'BDTEST  ',
    Country: countryVal,
    PostCode: zipVal,
    ColLivMod: '24R',
    NbResults: '7',
    Responsive: true,
    ShowResultsOnMap: true,
    OnParcelShopSelected: function(data) {
      document.getElementById('o-relay').value = data.ID + ' - ' + data.Nom + ' (' + data.Adresse1 + ', ' + data.CP + ' ' + data.Ville + ')';
      toast('Relais sélectionné : ' + data.Nom);
    }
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
  if (found) {
    if (badge) badge.style.display = 'block';
    if (shipSel) shipSel.value = '0';
    toast('Port offert : commande regroupée avec votre achat du Live !');
  } else if (badge) {
    badge.style.display = 'none';
  }
  updateCartUI();
}
async function markOrderPaid(orderId) {
  const liste = getDB('dl_orders', []);
  const cmd = liste.find(x => String(x.id) === String(orderId) || String(x.db_id) === String(orderId));
  if (!cmd) return;
  cmd.status = 'Payée';
  setDB('dl_orders', liste);
  if (typeof orders !== 'undefined') {
    const m = orders.find(x => String(x.id) === String(orderId) || String(x.db_id) === String(orderId));
    if (m) m.status = 'Payée';
  }
  if (sb && cmd.db_id) {
    try {
      await sb.from('commandes').update({ statut: 'Payée' }).eq('id', cmd.db_id);
    } catch (e) {
      toast('Erreur Supabase : ' + e.message);
      return;
    }
  }
  refreshAdmin();
  toast('Commande marquée Payée ✅');
}

async function cancelAndRestockOrder(orderId) {
  if (!confirm('Annuler cette commande et remettre les articles en stock ?')) return;
  const ordList = getDB('dl_orders', []);
  const idx = ordList.findIndex(o => String(o.id) === String(orderId) || String(o.db_id) === String(orderId));
  if (idx === -1) return;
  const ord = ordList[idx];

  const prodList = getDB('dl_prods', []);
  (ord.items || []).forEach(it => {
    const p = prodList.find(x => x.id === it.id || x.name === it.name);
    if (p) {
      p.stock = (Number(p.stock) || 0) + (Number(it.qty) || 1);
      if (sb && p.db_id) sb.from('produits').update({ stock: p.stock }).eq('id', p.db_id);
    }
  });
  setDB('dl_prods', prodList);

  const codes = getDB('dl_codes', []);
  (ord.items || []).forEach(it => {
    const c = codes.find(x => x.code === it.id || x.code === it.ref);
    if (c) {
      c.used = false;
      if (sb && c.db_id) sb.from('codes_live').update({ utilise: false }).eq('id', c.db_id);
    }
  });
  setDB('dl_codes', codes);

  ord.status = 'Annulée';
  setDB('dl_orders', ordList);
  if (sb && ord.db_id) {
    await sb.from('commandes').update({ statut: 'Annulée' }).eq('id', ord.db_id);
  }
  renderAll();
  refreshAdmin();
  toast('Commande annulée & stock remis à jour ❌');
}

function exportPaidOrdersCSV() {
  const ok = orders.filter(x => {
    const s = (x.status || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s.indexOf('pay') !== -1;
  });
  if (!ok.length) return toast('Aucune commande payée');
  const lignes = [['Numero', 'Pseudo', 'Client', 'Telephone', 'Email', 'Livraison', 'Adresse', 'Total', 'Articles']];
  ok.forEach(x => {
    const prodTxt = (x.items || []).map(a => (a.qty || 1) + 'x ' + (a.nom || a.name || '')).join(' | ');
    lignes.push([x.id, x.pseudo, x.name, x.phone, x.mail, x.shipping, x.addr, x.total, prodTxt]);
  });
  const csv = lignes.map(r => r.map(v => '"' + String(v || '').replace(/"/g, '""') + '"').join(';')).join('\n');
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
    const arts = (o.items || []).map(a => (a.nom || a.name || 'Article') + ' (' + (a.size || 'Unique') + ')');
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
    const msg = "Bonjour, bonne nouvelle ! Ta commande *" + o.id + "* vient d être expédiée.\nVoici ton numéro de suivi : *" + o.tracking + "*\nMerci pour ta confiance !";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(msg), "_blank");
  } else {
    const msg2 = "Bonjour, sauf erreur de notre part, ta commande *" + o.id + "* est toujours en attente de règlement.\nPense à finaliser ton paiement afin que tes articles restent réservés ! Merci.";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(msg2), "_blank");
  }
}

function exportOrdersCSV() {
  const list = getDB('dl_orders', []);
  if (!list.length) return toast('Aucune commande à exporter');
  const esc = v => '"' + String(v || '').replace(/"/g, '""').replace(/\n/g, ' ') + '"';
  let csv = '\uFEFFDate;N_Commande;Client;Pseudo;Email;Telephone;Mode_Livraison;Adresse_Ou_Relais;Articles;Total_EUR;Statut\n';
  list.forEach(o => {
    const arts = (o.items || []).map(i => (i.qty || 1) + 'x ' + (i.name || i.nom || '') + (i.size ? ' (' + i.size + ')' : '')).join(' | ');
    csv += [esc(o.date), esc(o.id), esc(o.name), esc(o.pseudo), esc(o.mail), esc(o.phone), esc(o.shipping), esc(o.addr), esc(arts), Number(o.total || 0).toFixed(2).replace('.', ','), esc(o.status)].join(';') + '\n';
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = 'comptabilite-discount-live-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('Export comptable téléchargé ✅');
}
async function markOrderPaid(orderId) {
  const liste = getDB('dl_orders', []);
  const cmd = liste.find(x => String(x.id) === String(orderId) || String(x.db_id) === String(orderId));
  if (!cmd) return;
  cmd.status = 'Payée';
  setDB('dl_orders', liste);
  if (typeof orders !== 'undefined') {
    const m = orders.find(x => String(x.id) === String(orderId) || String(x.db_id) === String(orderId));
    if (m) m.status = 'Payée';
  }
  if (sb && cmd.db_id) {
    try {
      await sb.from('commandes').update({ statut: 'Payée' }).eq('id', cmd.db_id);
    } catch (e) {
      toast('Erreur Supabase : ' + e.message);
      return;
    }
  }
  refreshAdmin();
  toast('Commande marquée Payée ✅');
}

async function cancelAndRestockOrder(orderId) {
  if (!confirm('Annuler cette commande et remettre les articles en stock ?')) return;
  const ordList = getDB('dl_orders', []);
  const idx = ordList.findIndex(o => String(o.id) === String(orderId) || String(o.db_id) === String(orderId));
  if (idx === -1) return;
  const ord = ordList[idx];

  const prodList = getDB('dl_prods', []);
  (ord.items || []).forEach(it => {
    const p = prodList.find(x => x.id === it.id || x.name === it.name);
    if (p) {
      p.stock = (Number(p.stock) || 0) + (Number(it.qty) || 1);
      if (sb && p.db_id) sb.from('produits').update({ stock: p.stock }).eq('id', p.db_id);
    }
  });
  setDB('dl_prods', prodList);

  const codes = getDB('dl_codes', []);
  (ord.items || []).forEach(it => {
    const c = codes.find(x => x.code === it.id || x.code === it.ref);
    if (c) {
      c.used = false;
      if (sb && c.db_id) sb.from('codes_live').update({ utilise: false }).eq('id', c.db_id);
    }
  });
  setDB('dl_codes', codes);

  ord.status = 'Annulée';
  setDB('dl_orders', ordList);
  if (sb && ord.db_id) {
    await sb.from('commandes').update({ statut: 'Annulée' }).eq('id', ord.db_id);
  }
  renderAll();
  refreshAdmin();
  toast('Commande annulée & stock remis à jour ❌');
}

function exportPaidOrdersCSV() {
  const ok = orders.filter(x => {
    const s = (x.status || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s.indexOf('pay') !== -1;
  });
  if (!ok.length) return toast('Aucune commande payée');
  const lignes = [['Numero', 'Pseudo', 'Client', 'Telephone', 'Email', 'Livraison', 'Adresse', 'Total', 'Articles']];
  ok.forEach(x => {
    const prodTxt = (x.items || []).map(a => (a.qty || 1) + 'x ' + (a.nom || a.name || '')).join(' | ');
    lignes.push([x.id, x.pseudo, x.name, x.phone, x.mail, x.shipping, x.addr, x.total, prodTxt]);
  });
  const csv = lignes.map(r => r.map(v => '"' + String(v || '').replace(/"/g, '""') + '"').join(';')).join('\n');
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
    const arts = (o.items || []).map(a => (a.nom || a.name || 'Article') + ' (' + (a.size || 'Unique') + ')');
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
    const msg = "Bonjour, bonne nouvelle ! Ta commande *" + o.id + "* vient d être expédiée.\nVoici ton numéro de suivi : *" + o.tracking + "*\nMerci pour ta confiance !";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(msg), "_blank");
  } else {
    const msg2 = "Bonjour, sauf erreur de notre part, ta commande *" + o.id + "* est toujours en attente de règlement.\nPense à finaliser ton paiement afin que tes articles restent réservés ! Merci.";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(msg2), "_blank");
  }
}

function exportOrdersCSV() {
  const list = getDB('dl_orders', []);
  if (!list.length) return toast('Aucune commande à exporter');
  const esc = v => '"' + String(v || '').replace(/"/g, '""').replace(/\n/g, ' ') + '"';
  let csv = '\uFEFFDate;N_Commande;Client;Pseudo;Email;Telephone;Mode_Livraison;Adresse_Ou_Relais;Articles;Total_EUR;Statut\n';
  list.forEach(o => {
    const arts = (o.items || []).map(i => (i.qty || 1) + 'x ' + (i.name || i.nom || '') + (i.size ? ' (' + i.size + ')' : '')).join(' | ');
    csv += [esc(o.date), esc(o.id), esc(o.name), esc(o.pseudo), esc(o.mail), esc(o.phone), esc(o.shipping), esc(o.addr), esc(arts), Number(o.total || 0).toFixed(2).replace('.', ','), esc(o.status)].join(';') + '\n';
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = 'comptabilite-discount-live-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('Export comptable téléchargé ✅');
}

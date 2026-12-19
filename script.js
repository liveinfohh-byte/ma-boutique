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

function getDB(k, def) {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; }
}
function setDB(k, val) {
  try { localStorage.setItem(k, JSON.stringify(val)); } catch (e) { toast('Memoire pleine'); }
}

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
        return {
          db_id: p.id, id: p.ref_code || 'PRD-' + p.id, nom: p.nom, prix: p.prix,
          image: p.image_url || PROD_DEF, tailles: p.tailles || 'S,M,L',
          stock: p.stock || 10, en_live: !!p.en_vedette, desc: p.description || ''
        };
      });
      setDB('dl_prods', prods);
    }
    if (resC.data) {
      liveCodes = resC.data.map(function(c) {
        return {
          db_id: c.id, code: c.code, pseudo: c.pseudo_tiktok,
          prod: c.description, size: c.taille || 'Unique', price: c.montant
        };
      });
      setDB('dl_codes', liveCodes);
    }
    if (resO.data) {
      orders = resO.data.map(function(o) {
        return {
          db_id: o.id, id: o.numero_commande, date: new Date(o.created_at).toLocaleDateString('fr-FR'),
          name: o.client_nom || o.pseudo_tiktok, pseudo: o.pseudo_tiktok,
          mail: o.email || '', phone: o.telephone || '', addr: o.adresse || '',
          shipping: (o.livraison_mode || '') + (o.point_relais ? ' (' + o.point_relais + ')' : ''),
          items: o.articles || [], total: o.total, status: o.statut, tracking: o.tracking || ''
        };
      });
      setDB('dl_orders', orders);
    }
    renderAll();
    if (document.getElementById('a-dash') && document.getElementById('a-dash').style.display === 'block') refreshAdmin();
  } catch (err) {
    console.error('Erreur sync:', err);
  }
}

function toast(msg) {
  let el = document.querySelector('.toast-notif');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast-notif';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(function() { el.classList.remove('show'); }, 2800);
}
function showPage(id) {
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
  const target = document.getElementById(id);
  if (target) {
    target.classList.add('active');
    if (pageHistory[pageHistory.length - 1] !== id) pageHistory.push(id);
  }
  window.scrollTo(0, 0);
}

function goBack() {
  if (pageHistory.length > 1) {
    pageHistory.pop();
    const prev = pageHistory[pageHistory.length - 1];
    document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
    document.getElementById(prev).classList.add('active');
  } else {
    showPage('p-live');
  }
}

function handleLogoTap() {
  tapCount++;
  clearTimeout(tapTimer);
  if (tapCount >= 5) {
    tapCount = 0;
    showPage('p-admin');
    toast('Acces Back-Office');
  } else {
    tapTimer = setTimeout(function() { tapCount = 0; showPage('p-live'); }, 800);
  }
}

function validImg(url, fallback) {
  if (!url || url.indexOf('unsplash.com') >= 0 || url.length < 15) return fallback;
  return url;
}

function renderAll() {
  const cfg = getDB('dl_cfg', { banner: 'Ce soir a 20h30', heroTitle: "L'Elegance en Direct", heroImg: HERO_DEF });
  const bDate = document.getElementById('b-date');
  const hTitle = document.getElementById('hero-title-display');
  const hb = document.getElementById('hero-banner');
  if (bDate) bDate.textContent = cfg.banner;
  if (hTitle) hTitle.textContent = cfg.heroTitle;
  if (hb) {
    const bgUrl = validImg(cfg.heroImg, '');
    if (bgUrl) {
      hb.style.backgroundImage = 'linear-gradient(rgba(22,22,22,0.35), rgba(22,22,22,0.65)), url("' + bgUrl + '")';
    } else {
      hb.style.backgroundImage = 'linear-gradient(135deg, #2c221e 0%, #5c3a3e 50%, #161616 100%)';
    }
  }
  const liveGrid = document.getElementById('live-list');
  const shopGrid = document.getElementById('shop-grid');
  if (liveGrid) liveGrid.innerHTML = prods.filter(function(p) { return p.en_live; }).map(cardHTML).join('');
  if (shopGrid) shopGrid.innerHTML = prods.map(cardHTML).join('');
  updateCartUI();
}

function cardHTML(p) {
  const imgUrl = validImg(p.image, PROD_DEF);
  return '<div class="card" onclick="openDetail(\'' + p.id + '\')">' +
    (p.en_live ? '<span class="badge-live">EN LIVE</span>' : '') +
    '<div class="card-img"><img src="' + imgUrl + '" alt="' + p.nom + '"></div>' +
    '<div style="padding:12px 12px 0">' +
      '<h3 style="font-size:16px;margin-bottom:4px">' + p.nom + '</h3>' +
      '<p style="font-weight:700;color:var(--rose)">' + Number(p.prix).toFixed(2) + ' €</p>' +
      '<button class="btn" style="width:100%;margin-top:10px">Voir l article</button>' +
    '</div>' +
  '</div>';
}

function openDetail(id) {
  const p = prods.find(function(x) { return x.id === id; });
  if (!p) return;
  const imgUrl = validImg(p.image, PROD_DEF);
  const sizeArr = (p.tailles || 'Unique').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  selectedSize = sizeArr[0] || 'Unique';
  const sizeBtns = sizeArr.map(function(s, idx) {
    return '<button type="button" class="size-btn ' + (idx === 0 ? 'active' : '') + '" onclick="selectSize(this, \'' + s + '\')">' + s + '</button>';
  }).join('');
  document.getElementById('prod-detail-box').innerHTML =
    '<div class="prod-detail">' +
      '<img src="' + imgUrl + '" alt="' + p.nom + '">' +
      '<div>' +
        '<span class="tag">' + p.id + '</span>' +
        '<h2 style="margin-top:10px">' + p.nom + '</h2>' +
        '<h3 style="color:var(--rose);margin:8px 0">' + Number(p.prix).toFixed(2) + ' €</h3>' +
        '<p style="color:#555;margin-bottom:14px">' + (p.desc || 'Piece exclusive selectionnee pour nos lives.') + '</p>' +
        '<p style="font-size:13px;font-weight:700">Choisir la taille :</p>' +
        '<div class="size-group">' + sizeBtns + '</div>' +
        '<button class="btn" style="width:100%" onclick="addToCart(\'' + p.id + '\')">Ajouter au panier</button>' +
      '</div>' +
    '</div>';
  showPage('p-detail');
}

function selectSize(btn, s) {
  selectedSize = s;
  document.querySelectorAll('.size-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
}

function addToCart(id) {
  const p = prods.find(function(x) { return x.id === id; });
  if (!p) return;
    cart.push({ id: p.id, nom: p.nom, prix: Number(p.prix), size: selectedSize || 'Unique', qty: 1 });
  setDB('dl_cart', cart);
  updateCartUI();
  toast('Ajoute au panier !');
}

function removeFromCart(idx) {
  cart.splice(idx, 1);
  setDB('dl_cart', cart);
  updateCartUI();
}

function addExpressItem() {
  const ref = document.getElementById('exp-ref').value.trim().toLowerCase();
  const pos = liveCodes.findIndex(item => item.code.toLowerCase() === ref);
  if (pos === -1) return toast('Code Live introuvable ou déjà utilisé');
  recoverLiveItem(pos);
}

function applyPromo() {
  const code = document.getElementById('promo-inp').value.trim().toUpperCase();
  if (promos[code]) {
    activePromo = { code: code, pct: promos[code] };
    updateCartUI();
    toast('Code promo applique : -' + promos[code] + '%');
  } else {
    toast('Code promo invalide');
  }
}

function updateCartUI() {
  const cnt = document.getElementById('c-cnt');
  if (cnt) cnt.textContent = cart.length;
  const box = document.getElementById('cart-items');
  if (!box) return;
  box.innerHTML = cart.length ? cart.map(function(it, idx) {
    return '<div class="row">' +
      '<span><strong>' + it.nom + '</strong> (' + it.size + ') — ' + Number(it.prix).toFixed(2) + ' €</span>' +
      '<button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" onclick="removeFromCart(' + idx + ')">✕</button>' +
    '</div>';
  }).join('') : '<p style="color:#666;font-size:13px">Votre panier est vide.</p>';

  const sub = cart.reduce(function(s, it) { return s + Number(it.prix); }, 0);
  const disc = activePromo ? (sub * activePromo.pct / 100) : 0;
  const shipSel = document.getElementById('ship-mode');
  let ship = shipSel ? Number(shipSel.value) : 4.90;
  if (sub - disc >= 100 && ship > 0) ship = 0;

  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  const discRow = document.getElementById('cart-disc-row');
  if (disc > 0) {
    discRow.style.display = 'block';
    document.getElementById('cart-disc').textContent = disc.toFixed(2);
  } else {
    discRow.style.display = 'none';
  }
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

  if (!fname || !lname || !pseudo || !phone || !mail || !addr || !zip || !city) {
    return toast('Remplissez tous les champs obligatoires (*)');
  }

  const shipSel = document.getElementById('ship-mode');
  const shipLabel = shipSel.options[shipSel.selectedIndex].getAttribute('data-label') || 'Livraison';
  const total = Number(document.getElementById('cart-tot').textContent);
  const cmdId = 'TIK-' + Math.floor(100000 + Math.random() * 900000);
  const fullAddr = addr + ', ' + zip + ' ' + city + ' (' + country + ')';

  const newOrder = {
    id: cmdId,
    date: new Date().toLocaleDateString('fr-FR'),
    name: fname + ' ' + lname,
    pseudo: pseudo,
    mail: mail,
    phone: phone,
    addr: fullAddr,
    shipping: shipLabel + (relay ? ' - Relais: ' + relay : ''),
    items: cart.slice(),
    total: total,
    status: 'En attente de paiement',
    tracking: ''
  };

  if (sb) {
    const { data, error } = await sb.from('commandes').insert([{
      numero_commande: cmdId,
      client_nom: newOrder.name,
      pseudo_tiktok: pseudo,
      telephone: phone,
      email: mail,
      articles: newOrder.items,
      livraison_mode: shipLabel,
      point_relais: relay,
      adresse: fullAddr,
      total: total,
      statut: 'En attente de paiement'
    }]).select();
    if (!error && data && data[0]) newOrder.db_id = data[0].id;
  }

  orders.unshift(newOrder);
  setDB('dl_orders', orders);
  cart = [];
  activePromo = null;
  setDB('dl_cart', cart);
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
  if (!box) {
    box = document.createElement('div');
    box.id = 'page-search-res';
    box.style.marginTop = '14px';
    document.querySelector('#p-code-live .box').appendChild(box);
  }
  runSearch(q, box);
}

function runSearch(q, container) {
  if (!q) {
    container.innerHTML = '<p>Veuillez saisir un pseudo ou un code.</p>';
    return;
  }
  const codeIdx = liveCodes.findIndex(function(c) { return c.code.toLowerCase() === q || c.pseudo.toLowerCase() === q; });
  if (codeIdx >= 0) {
    const fc = liveCodes[codeIdx];
    container.innerHTML = '<div class="box" style="margin-top:10px">' +
      '<p><strong>' + fc.code + ' (' + fc.pseudo + ') :</strong> ' + fc.prod + ' (Taille ' + fc.size + ') — <strong>' + fc.price + ' €</strong></p>' +
      '<button class="btn" style="margin-top:10px" onclick="recoverLiveItem(' + codeIdx + ')">Recuperer dans mon panier</button>' +
    '</div>';
    return;
  }
  const fo = orders.find(function(o) { return o.id.toLowerCase() === q || o.name.toLowerCase().indexOf(q) >= 0 || (o.tracking && o.tracking.toLowerCase() === q); });
  if (fo) {
    container.innerHTML = '<div class="box" style="margin-top:10px">' +
      '<p><strong>Commande ' + fo.id + '</strong> — Statut : <span class="tag">' + fo.status + '</span></p>' +
      (fo.tracking ? '<p style="margin-top:6px">Suivi colis : <strong>' + fo.tracking + '</strong></p>' : '') +
    '</div>';
    return;
  }
  container.innerHTML = '<p style="color:#666">Aucun panier Live ou commande trouve pour cette recherche.</p>';
}

async function recoverLiveItem(idx) {
  const fc = liveCodes[idx];
  if (!fc) return;
  cart.push({ id: fc.code, nom: fc.prod + ' (' + fc.code + ')', prix: Number(fc.price), size: fc.size || 'Unique', qty: 1 });
  setDB('dl_cart', cart);
  if (!document.getElementById('o-pseudo').value) document.getElementById('o-pseudo').value = fc.pseudo;

  if (sb && fc.db_id) {
    await sb.from('codes_live').update({ utilise: true }).eq('id', fc.db_id);
  }
  liveCodes.splice(idx, 1);
  setDB('dl_codes', liveCodes);
  updateCartUI();
  showPage('p-cart');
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
    return '<div class="box" style="margin-bottom:10px">' +
      '<strong>' + o.id + '</strong> (' + o.date + ') — ' + o.total + ' € — Statut : <span class="tag">' + o.status + '</span>' +
      (o.tracking ? '<p style="margin-top:6px">N° Suivi : <strong>' + o.tracking + '</strong></p>' : '') +
    '</div>';
  }).join('') : '<p style="color:#666">Aucune commande associee a cet e-mail.</p>';
}

function logoutClient() {
  document.getElementById('c-login').style.display = 'block';
  document.getElementById('c-dash').style.display = 'none';
}

function loginAdmin() {
  const pin = document.getElementById('a-pass').value.trim();
  const savedPin = localStorage.getItem('dl_pin') || '1234';
  if (pin !== savedPin) return toast('Code PIN incorrect');
  document.getElementById('a-login').style.display = 'none';
  document.getElementById('a-dash').style.display = 'block';
  syncFromSupabase();
  refreshAdmin();
  toast('Bienvenue Admin');
}

function switchTab(id, btn) {
  document.querySelectorAll('.adm-pane').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.adm-tab').forEach(function(b) { b.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
    if (typeof syncFromSupabase === 'function') syncFromSupabase();
}

function getNextSequentialCode() {
  const seq = Number(localStorage.getItem('dl_seq') || 0) + 1;
  const padded = String(seq).padStart(3, '0');
  return 'LIVE-' + padded;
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
      return '<div class="row">' +
        '<span style="font-size:13px"><span class="tag">' + c.code + '</span> <strong>' + c.pseudo + '</strong> — ' + c.prod + ' (' + c.size + ') • ' + c.price + ' €</span>' +
        '<button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" onclick="deleteLiveCode(' + idx + ')">✕</button>' +
      '</div>';
    }).join('') : '<p style="font-size:12px;color:#666">Aucun code Live genere.</p>';
  }

  document.getElementById('a-prods').innerHTML = prods.map(function(p, i) {
    return '<div class="row">' +
      '<span style="flex:1"><strong>' + p.nom + '</strong> (' + p.prix + ' €)</span>' +
      '<div style="display:flex;gap:6px">' +
        '<button class="btn" style="padding:6px 10px" onclick="editProd(' + i + ')">Modifier</button>' +
        '<button class="btn" style="padding:6px 10px;background:var(--rose);border-color:var(--rose)" onclick="deleteProd(' + i + ')">Supprimer</button>' +
      '</div>' +
    '</div>';
  }).join('');

  const searchInp = document.getElementById('adm-order-search');
  const qSearch = (searchInp ? searchInp.value : '').trim().toLowerCase();
  const filteredOrders = orders.filter(function(o) {
    if (!qSearch) return true;
    return o.id.toLowerCase().indexOf(qSearch) >= 0 || o.name.toLowerCase().indexOf(qSearch) >= 0 || o.mail.toLowerCase().indexOf(qSearch) >= 0;
  });

  document.getElementById('a-orders').innerHTML = filteredOrders.length ? filteredOrders.map(function(o) {
    const realIdx = orders.indexOf(o);
    const itemsTxt = (o.items || []).map(function(it) { return it.nom + ' (' + it.size + ')'; }).join(', ');
    return '<div class="box" style="margin-bottom:10px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<strong>' + o.id + ' — ' + o.name + '</strong>' +
        '<strong style="color:var(--rose)">' + o.total + ' €</strong>' +
      '</div>' +
      '<p style="font-size:12px;color:#555;margin:4px 0">Articles : ' + itemsTxt + '</p>' +
      '<p style="font-size:12px;color:#555">Livraison : ' + (o.shipping || 'Standard') + ' | ' + o.addr + ' | Tel: ' + o.phone + '</p>' +
      '<div class="form-row-2" style="margin-top:6px">' +
        '<select class="inp" style="margin:0" onchange="setOrderStatus(' + realIdx + ', this.value)">' +
          '<option value="En attente de paiement" ' + (o.status === 'En attente de paiement' ? 'selected' : '') + '>En attente paiement</option>' +
          '<option value="Payee" ' + (o.status === 'Payee' ? 'selected' : '') + '>Payee</option>' +
          '<option value="En preparation" ' + (o.status === 'En preparation' ? 'selected' : '') + '>En preparation</option>' +
          '<option value="Expediee" ' + (o.status === 'Expediee' ? 'selected' : '') + '>Expediee</option>' +
        '</select>' +
        '<input type="text" class="inp" style="margin:0" placeholder="N° Suivi colis" value="' + (o.tracking || '') + '" onchange="setTracking(' + realIdx + ', this.value)">' +
      '</div>' +
        '<div style="display:flex;gap:6px;margin-top:8px"><button class="btn" style="background:#2e7d32;color:#fff;padding:6px 10px;font-size:11px" onclick="markOrderPaid(\'' + o.id + '\')">✅ Marquer Payée</button><button class="btn" style="background:#c62828;color:#fff;padding:6px 10px;font-size:11px" onclick="cancelAndRestockOrder(\'' + o.id + '\')">❌ Annuler & Stock</button></div>' +
        '<button class="btn" style="padding:5px 8px;font-size:11px;background:#111;color:#fff" onclick="printOrderSlip(' + realIdx + ')">🖨️ Bon Colis</button>' +
    '</div>';
  }).join('') : '<p style="color:#666">Aucune commande trouvee.</p>';
}

function printOrderSlip(i) {
  const cmd = orders[i];
  if (!cmd) return;
  const popup = window.open('', '_blank', 'width=420,height=560');
  if (!popup) return toast('Autorisez les pop-up pour imprimer');
  const liste = (cmd.items || []).map(x => '<li>' + (x.qty || 1) + 'x ' + (x.nom || x.name || '') + ' (' + (x.size || 'Unique') + ')</li>').join('');
  popup.document.write('<div style="font-family:sans-serif;padding:16px;border:2px solid #111"><h2>' + cmd.id + '</h2><p><strong>' + (cmd.name || '') + '</strong> (' + (cmd.pseudo || '') + ')<br>Tél : ' + (cmd.phone || '') + '</p><p>' + (cmd.shipping || cmd.addr || '') + '</p><ul>' + liste + '</ul><h3>Total : ' + Number(cmd.total || 0).toFixed(2) + ' €</h3></div><script>window.print();<\/script>');
  popup.document.close();
}

function editProd(i) {
  const p = prods[i];
  if (!p) return;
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

  const nextNum = Number(localStorage.getItem('dl_seq') || 0) + 1;
  localStorage.setItem('dl_seq', nextNum);
  const code = 'LIVE-' + String(nextNum).padStart(3, '0');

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
    mentions: '<h3>Mentions Légales</h3><p>DISCOUNT LIVE — TVA non applicable (art. 293 B CGI)</p>',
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
  refreshAdmin();
  if (sb && cmd.db_id) await sb.from('commandes').update({ statut: 'Payée' }).eq('id', cmd.db_id);
  toast('Commande marquée Payée ✅');
}


async function cancelAndRestockOrder(orderId) {
  if (!confirm('Annuler cette commande et remettre les articles en stock ?')) return;
  const orders = getDB('dl_orders', []);
  const idx = orders.findIndex(o => String(o.id) === String(orderId) || String(o.db_id) === String(orderId));
  if (idx === -1) return;
  const ord = orders[idx];

  // Remet en stock les produits catalogue
  const prods = getDB('dl_prods', []);
  (ord.items || []).forEach(it => {
    const p = prods.find(x => x.id === it.id || x.name === it.name);
    if (p) {
      p.stock = (Number(p.stock) || 0) + (Number(it.qty) || 1);
      if (sb && p.db_id) sb.from('produits').update({ stock: p.stock }).eq('id', p.db_id);
    }
  });
  setDB('dl_prods', prods);

  // Remet les codes Live en disponible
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
  setDB('dl_orders', orders);
  if (sb && ord.db_id) {
    await sb.from('commandes').update({ statut: 'Annulée' }).eq('id', ord.db_id);
  }
  renderAll();
  refreshAdmin();
  toast('Commande annulée & stock remis à jour ❌');
}

function exportPaidOrdersCSV() {
  const ok = orders.filter(x => x.status === 'Payee' || x.status === 'Payée');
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

(async () => {

  if (sb) {
    const { data: cfg } = await sb.from('parametres').select('*').eq('id', 1).single();
    if (cfg) {
      setDB('dl_cfg', { banner: cfg.banner_txt, heroTitle: cfg.hero_title, heroImg: cfg.hero_img || HERO_DEF });
      if (cfg.admin_pin) localStorage.setItem('dl_pin', cfg.admin_pin);
      if (cfg.promos) { promos = cfg.promos; setDB('dl_promos', promos); }
    }
  }
  renderAll();
  syncFromSupabase();
  initMondialRelayWidget();

})();
/* === PACK LOGISTIQUE COMPLET & VERIFIE === */
function openPickingList() {
  var cards = document.querySelectorAll("#t-orders > div > div");
  var paidCount = 0;
  var summary = {};
  var details = "";

  cards.forEach(function(card) {
    var text = card.innerText || "";
    if (text.indexOf("Payée") !== -1 || text.indexOf("préparer") !== -1 || text.indexOf("Expédiée") !== -1) {
      paidCount++;
      var title = (card.querySelector("strong, h3, div") || {}).innerText || "Commande";
      var artMatch = text.match(/Articles\s*:\s*([^\n]+)/i);
      var articles = artMatch ? artMatch[1].trim() : "";
      if (articles) {
        articles.split(",").forEach(function(a) {
          var item = a.trim();
          if (item) summary[item] = (summary[item] || 0) + 1;
        });
      }
      details += "\n- " + title.split("\n")[0] + " -> " + articles;
    }
  });

  if (!paidCount) return alert("Aucune commande payée à préparer.");

    let h = `<h2>LISTE DE PRÉPARATION (${paidCount} colis payés)</h2><ul>`;
  Object.keys(summary).forEach(k => { h += `<li><strong>${summary[k]}x</strong> ${k}</li>`; });
  h += `</ul><hr><h3>DÉTAIL PAR CLIENTE</h3><pre style="font-family:sans-serif;line-height:1.6">${details}</pre>`;
  const w = window.open('', '_blank', 'width=600,height=700');
  w.document.write(`<html><body style="font-family:sans-serif;padding:24px">${h}<script>window.print();<\/script></body></html>`);
  w.document.close();
}


function sendCardWhatsApp(btn, type) {
  var card = btn.closest("div[style*='border']") || btn.parentElement.parentElement;
  var text = card.innerText || "";
  var phoneMatch = text.match(/Tel\s*:\s*([0-9+\s]+)/i);
  if (!phoneMatch) return alert("Numéro de téléphone introuvable.");

  var phone = phoneMatch[1].replace(/\D/g, "").replace(/^0/, "33");
  var orderMatch = text.match(/(TIK-[0-9]+)/i);
  var orderNum = orderMatch ? orderMatch[1] : "votre commande";

  if (type === "track") {
    var input = card.querySelector("input");
    var tracking = input ? input.value.trim() : "";
    if (!tracking) return alert("Saisis le numéro de suivi colis dans la case !");
    var msg = "Bonjour, bonne nouvelle ! Ta commande *" + orderNum + "* vient d être expédiée.\nVoici ton numéro de suivi : *" + tracking + "*\nMerci pour ta confiance !";
    window.open("https://wa.me" + "/" +phone + "?text=" + encodeURIComponent(msg), "_blank");
  } else {
    var msg2 = "Bonjour, sauf erreur de notre part, ta commande *" + orderNum + "* est toujours en attente de règlement.\nPense à finaliser ton paiement afin que tes articles restent réservés ! Merci.";
    window.open("https://wa.me" + "/" + phone + "?text=" + encodeURIComponent(msg2), "_blank");
  }
}

document.addEventListener("change", async function(e) {
  if (e.target && e.target.placeholder && e.target.placeholder.indexOf("Suivi") !== -1) {
    var val = e.target.value.trim();
    var card = e.target.closest("div[style*='border']") || e.target.parentElement.parentElement;
    var match = (card.innerText || "").match(/(TIK-[0-9]+)/i);
    if (match && typeof sb !== "undefined" && sb) {
      await sb.from("commandes").update({ suivi: val, tracking: val, statut: val ? "Expédiée" : "Payée" }).ilike("numero", "%" + match[1] + "%");
      e.target.style.borderColor = "#16a34a";
    }
  }
});

setInterval(function() {
  var exportBtn = Array.from(document.querySelectorAll("button")).find(function(b) { return b.textContent.indexOf("Exporter les commandes") !== -1; });
  if (exportBtn && !document.getElementById("btn-picking-list")) {
    var pBtn = document.createElement("button");
    pBtn.id = "btn-picking-list";
    pBtn.className = exportBtn.className;
    pBtn.style.cssText = exportBtn.style.cssText + ";margin-top:8px;background:#1e3a8a;";
    pBtn.innerHTML = "📋 Liste de préparation (Picking)";
    pBtn.onclick = openPickingList;
    exportBtn.parentNode.insertBefore(pBtn, exportBtn.nextSibling);
  }

  document.querySelectorAll("button").forEach(function(b) {
    if (b.textContent.indexOf("Annuler & Stock") !== -1 && !b.parentNode.querySelector(".btn-wa-log")) {
      b.parentNode.style.flexWrap = "wrap";
      var waTrack = document.createElement("button");
      waTrack.className = b.className + " btn-wa-log";
      waTrack.style.cssText = "background:#25D366;color:#fff;margin-top:6px;width:48%;font-size:12px;padding:8px;border-radius:8px;border:none;font-weight:bold;";
      waTrack.innerHTML = "📲 Suivi WA";
      waTrack.onclick = function() { sendCardWhatsApp(waTrack, "track"); };

      var waRemind = document.createElement("button");
      waRemind.className = b.className + " btn-wa-log";
      waRemind.style.cssText = "background:#f59e0b;color:#fff;margin-top:6px;width:48%;font-size:12px;padding:8px;border-radius:8px;border:none;font-weight:bold;margin-left:4%;";
      waRemind.innerHTML = "⏰ Relance WA";
      waRemind.onclick = function() { sendCardWhatsApp(waRemind, "remind"); };

      var del = document.createElement("button");
      del.className = "btn-del-test";
      del.innerHTML = "🗑️ Supprimer";
      del.style.cssText = "background:#6b7280;color:#fff;margin-top:6px;width:100%;font-size:11px;padding:6px;border-radius:8px;border:none;";
      del.onclick = async function() {
        var card = del.closest("div[style*='border']") || del.parentElement.parentElement;
        var match = (card.innerText || "").match(/(TIK-[0-9]+)/i);
        if (match && confirm("Supprimer définitivement " + match[1] + " ?") && typeof sb !== "undefined" && sb) {
          var res = await sb.from("commandes").select("id, numero");
          var target = (res.data || []).find(function(r) { return JSON.stringify(r).indexOf(match[1]) !== -1; });
          if (target) await sb.from("commandes").delete().eq("id", target.id);
          card.remove();
        }
      };

      b.parentNode.appendChild(waTrack);
      b.parentNode.appendChild(waRemind);
      b.parentNode.appendChild(del);
    }
  });
}, 1500);
/* === GESTION AVANCEE DES STOCKS EN DIRECT === */

// 1. Affichage du badge stock restant et blocage si epuise
const origCardHTML = cardHTML;
cardHTML = function(p) {
  let html = origCardHTML(p);
  const st = Number(p.stock);
  if (st <= 0) {
    html = html.replace('Voir l article', '❌ Épuisé');
  } else if (st <= 3) {
    html = html.replace('</h3>', '</h3><p style="font-size:11px;color:#c62828;font-weight:700;margin-bottom:4px">🔥 Plus que ' + st + ' en stock !</p>');
  }
  return html;
};

const origAddToCart = addToCart;
addToCart = function(id) {
  const p = prods.find(function(x) { return x.id === id; });
  if (p) {
    const inCart = cart.filter(function(c) { return c.id === id; }).length;
    if (Number(p.stock) <= 0 || inCart >= Number(p.stock)) {
      return toast('❌ Stock épuisé pour cet article');
    }
  }
  origAddToCart(id);
};

// 2. Verification stricte Supabase + deduction automatique lors de la commande
const origCheckout = checkout;
checkout = async function() {
  if (!cart.length) return toast('Votre panier est vide');

  // Verification en temps reel dans Supabase avant d encaisser
  if (sb) {
    const { data: freshProds } = await sb.from('produits').select('id, ref_code, nom, stock');
    if (freshProds) {
      const counts = {};
      cart.forEach(function(it) { counts[it.id] = (counts[it.id] || 0) + 1; });
      for (const ref in counts) {
        const dbP = freshProds.find(function(fp) { return fp.ref_code === ref || ('PRD-' + fp.id) === ref; });
        if (dbP && Number(dbP.stock) < counts[ref]) {
          await syncFromSupabase();
          return alert('⚠️ Désolé, un article de votre panier vient d être acheté en direct (stock restant : ' + Math.max(0, dbP.stock) + '). Votre panier a été mis à jour.');
        }
      }
    }
  }

  const cartSnapshot = cart.slice();
  await origCheckout();

  // Si le panier a ete vide (commande validee), on deduit les stocks dans Supabase
  if (cart.length === 0 && sb) {
    const counts = {};
    cartSnapshot.forEach(function(it) { counts[it.id] = (counts[it.id] || 0) + 1; });
    for (const ref in counts) {
      const localP = prods.find(function(p) { return p.id === ref; });
      if (localP && localP.db_id) {
        const newStock = Math.max(0, (Number(localP.stock) || 0) - counts[ref]);
        localP.stock = newStock;
        await sb.from('produits').update({ stock: newStock }).eq('id', localP.db_id);
      }
    }
    setDB('dl_prods', prods);
    renderAll();
  }
};
/* === AVIS CLIENTS + SAISIE RAPIDE LIVE === */
(function() {
    var home = document.getElementById("p-live");
  if (home && !document.getElementById("reviews-box")) {
    var box = document.createElement("div");
    box.id = "reviews-box";
    box.className = "box";
    box.style.marginTop = "24px";
    box.innerHTML = '<h3 id="rev-title">Avis de nos clientes (4.9/5 • 2 avis)</h3>' +
      '<div id="rev-list" style="margin:12px 0;font-size:13px"></div>' +
      '<input id="rev-name" class="inp" placeholder="Ton prénom ou @pseudo">' +
      '<input id="rev-txt" class="inp" placeholder="Ton avis sur ta commande...">' +
      '<label style="display:block;font-size:12px;margin-top:8px;color:#555">Ajouter une photo (optionnel) :</label>' +
      '<input id="rev-photo" type="file" accept="image/*" class="inp" style="padding:6px;font-size:12px">' +
      '<button class="btn" style="width:100%;margin-top:10px" onclick="addReview()">Publier mon avis</button>';
    home.appendChild(box);
  }
  window.renderReviews = function() {
      var list = getDB("dl_reviews", []);
    var titleEl = document.getElementById("rev-title");
    if (titleEl) titleEl.textContent = "Avis de nos clientes (4.9/5 • " + list.length + " avis)";
    var el = document.getElementById("rev-list");
    if (el) el.innerHTML = list.map(function(r) {
      var dateStr = r.d ? ' <span style="font-size:11px;color:#777">• ' + r.d + '</span>' : '';
      var imgHtml = r.img ? '<img src="' + r.img + '" style="width:72px;height:72px;object-fit:cover;border-radius:6px;margin-top:6px;display:block">' : '';
      return '<div style="padding:8px 0;border-bottom:1px solid #eee"><strong>' + r.n + '</strong> ★★★★★' + dateStr + '<p style="margin-top:4px">' + r.t + '</p>' + imgHtml + '</div>';
    }).join("");
  };
  window.addReview = function() {
    var n = document.getElementById("rev-name").value.trim();
    var t = document.getElementById("rev-txt").value.trim();
    if (!n || !t) return toast("Remplis ton pseudo et ton avis");
    var today = new Date().toLocaleDateString("fr-FR");
    var fileInp = document.getElementById("rev-photo");
    var save = function(imgData) {
      var list = getDB("dl_reviews", []);
      list.unshift({ n: n, t: t, d: today, img: imgData || "" });
      setDB("dl_reviews", list);
      document.getElementById("rev-name").value = "";
      document.getElementById("rev-txt").value = "";
      if (fileInp) fileInp.value = "";
      renderReviews();
      toast("Merci pour ton avis !");
    };
    if (fileInp && fileInp.files && fileInp.files[0]) {
      var reader = new FileReader();
      reader.onload = function(e) { save(e.target.result); };
      reader.readAsDataURL(fileInp.files[0]);
    } else {
      save("");
    }
  };
  renderReviews();


  // Saisie rapide dans le Back-Office : touche Entree pour generer le code Live
  var pInp = document.getElementById("lc-price");
  if (pInp) {
    pInp.addEventListener("keydown", function(e) {
      if (e.key === "Enter") { e.preventDefault(); generateLiveCode(); }
    });
  }
})();
/* === SAISIE ULTRA-RAPIDE EN LIVE (SELECTEUR + MEMOIRE) === */
(function() {
  var lastProd = "";
  var lastSize = "";
  var lastPrice = "";

  var origGen = window.generateLiveCode;
  window.generateLiveCode = async function() {
    var p = document.getElementById("lc-prod").value.trim();
    var s = document.getElementById("lc-size").value.trim();
    var pr = document.getElementById("lc-price").value.trim();
    if (p && pr) { lastProd = p; lastSize = s; lastPrice = pr; }
    await origGen();
  };

  window.fillLastLiveItem = function() {
    if (!lastProd) return toast("Génère un premier code d'abord");
    document.getElementById("lc-prod").value = lastProd;
    document.getElementById("lc-size").value = lastSize;
    document.getElementById("lc-price").value = lastPrice;
    document.getElementById("lc-pseudo").focus();
    toast("Article rechargé : " + lastProd);
  };

  window.pickCatalogForLive = function(sel) {
    var idx = sel.value;
    if (idx === "") return;
    var item = prods[Number(idx)];
    if (item) {
      document.getElementById("lc-prod").value = item.nom;
      document.getElementById("lc-price").value = item.prix;
      document.getElementById("lc-pseudo").focus();
    }
    sel.value = "";
  };

  setInterval(function() {
    var zone = document.getElementById("t-codes");
    var pseudoInp = document.getElementById("lc-pseudo");
    if (zone && pseudoInp && !document.getElementById("live-fast-tools")) {
      var bar = document.createElement("div");
      bar.id = "live-fast-tools";
      bar.style.cssText = "display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap;";
      var opts = '<option value="">⚡ Remplir depuis le catalogue...</option>' +
        prods.map(function(p, i) { return '<option value="' + i + '">' + p.nom + ' (' + p.prix + ' €)</option>'; }).join("");
      bar.innerHTML = '<select class="inp" style="margin:0;flex:1;min-width:180px;font-size:12px" onchange="pickCatalogForLive(this)">' + opts + '</select>' +
        '<button type="button" class="btn" style="padding:8px 10px;font-size:12px;background:#1e3a8a" onclick="fillLastLiveItem()">🔄 Même article</button>';
      pseudoInp.parentNode.insertBefore(bar, pseudoInp);
    }
  }, 1500);
})();
/* === CONNEXION ADMIN SECURISEE SUPABASE AUTH === */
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
    if (!email || !pass) return toast("Saisis ton e-mail et ton mot de passe");
    if (!sb) return toast("Erreur de connexion serveur");

    const { data, error } = await sb.auth.signInWithPassword({ email: email, password: pass });
    if (error || !data.user) return toast("❌ Identifiants incorrects");

    document.getElementById("a-login").style.display = "none";
    document.getElementById("a-dash").style.display = "block";
    await syncFromSupabase();
    refreshAdmin();
    toast("Connexion sécurisée réussie 🔒");
  };
})();
/* === RECHERCHE SUIVI COLIS SECURISEE (SANS EXPOSER LES DONNEES PRIVEES) === */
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
      const { data } = await sb.rpc("get_order_tracking", { p_query: q });
      if (data && data.length > 0) {
        var fo = data[0];
        container.innerHTML = '<div class="box" style="margin-top:10px">' +
          '<p><strong>Commande ' + fo.numero_commande + '</strong> — Statut : <span class="tag">' + (fo.statut || 'En cours') + '</span></p>' +
          (fo.tracking ? '<p style="margin-top:6px">Suivi colis : <strong>' + fo.tracking + '</strong></p>' : '') +
          '</div>';
        return;
      }
    }
    container.innerHTML = '<p style="color:#666">Aucun panier Live ou commande trouvé pour cette recherche.</p>';
  };
})();
setTimeout(function() { if (window.lucide) lucide.createIcons(); }, 400);
/* === COMPTEUR QUOTIDIEN LIVE-001 A LIVE-999 === */
(function() {
  function nextDailyCode() {
    var today = new Date().toISOString().slice(0, 10);
    var saved = JSON.parse(localStorage.getItem('dl_daily_seq') || '{}');
    var num = (saved.date === today && saved.num < 999) ? saved.num + 1 : 1;
    localStorage.setItem('dl_daily_seq', JSON.stringify({ date: today, num: num }));
    return 'LIVE-' + String(num).padStart(3, '0');
  }
  var origGen = window.generateLiveCode;
  if (typeof origGen === 'function') {
    window.generateLiveCode = async function() {
      var codeInp = document.getElementById('lc-code');
      if (codeInp && !codeInp.value.trim()) codeInp.value = nextDailyCode();
      await origGen();
    };
  }
})();
/* === EXPORT COMPTABLE CSV & FICHE CLIENTE === */
(function() {
    window.exportOrdersCSV = function() {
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
  };


  setInterval(function() {
    var dash = document.getElementById("a-dash");
    if (dash && dash.style.display !== "none" && !document.getElementById("pro-crm-bar")) {
      var bar = document.createElement("div");
      bar.id = "pro-crm-bar";
      bar.style.cssText = "margin:14px 0;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px";
      bar.innerHTML = '<button class="btn" style="width:100%;background:#0f766e" onclick="exportOrdersCSV()">Exporter mes ventes (CSV / Excel)</button>';
      dash.insertBefore(bar, dash.firstChild.nextSibling);
    }
  }, 1500);
})();
/* === TAILLE OBLIGATOIRE & REASSURANCE CLIENT === */
(function() {
  var origAdd = window.addToCart;
  if (typeof origAdd === 'function') {
    window.addToCart = function(id) {
      var sel = document.getElementById('sz-' + id) || document.querySelector('[data-size-for="' + id + '"]');
      if (sel && !sel.value) return toast("Veuillez choisir une taille avant d'ajouter");
      origAdd(id);
    };
  }

  var home = document.getElementById("p-live");
  if (home && !document.getElementById("trust-strip")) {
    var strip = document.createElement("div");
    strip.id = "trust-strip";
    strip.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:18px 0;text-align:center;font-size:11px;background:#faf8f5;padding:12px 6px;border-radius:10px;border:1px solid #eee";
    strip.innerHTML = "<div><strong>Expédition 48h</strong><br>Colis suivi</div><div><strong>Retours 14 jours</strong><br>Satisfait ou remboursé</div><div><strong>Paiement sécurisé</strong><br>Protection acheteur</div>";
    var grid = document.getElementById("live-list");
    if (grid) home.insertBefore(strip, grid);
  }
})();
window.deleteLiveCode = async function(idx) {
  var item = liveCodes[idx];
  if (!item || !confirm('Supprimer le code ' + item.code + ' ?')) return;
  if (sb && item.db_id) {
    var r = await sb.from('codes_live').delete().eq('id', item.db_id);
    if (r.error) return alert('Erreur Supabase : ' + r.error.message);
  }
  liveCodes.splice(idx, 1);
  setDB('dl_codes', liveCodes);
  refreshAdmin();
  toast('Code supprimé');
};

window.printLiveLabels = function() {
  if (!liveCodes.length) return toast('Aucun code actif à imprimer');
  var win = window.open('', '_blank');
  var html = '<html><body style="font-family:sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:12px">';
  liveCodes.forEach(function(c) {
    html += '<div style="border:2px dashed #111;padding:10px;text-align:center;border-radius:8px"><b style="font-size:18px">' + c.code + '</b><br>' + c.pseudo + '<br><small>' + c.prod + ' (' + c.size + ')</small><br><b>' + c.price + ' €</b></div>';
  });
  win.document.write(html + '</body></html>');
  win.document.close();
  win.print();
};

setInterval(function() {
  var box = document.getElementById('a-codes-list');
  if (box && liveCodes.length && !document.getElementById('btn-print-labels')) {
    var b = document.createElement('button');
    b.id = 'btn-print-labels';
    b.className = 'btn';
    b.style.cssText = 'width:100%;margin-top:10px;background:#111;color:#fff';
    b.textContent = 'Imprimer les étiquettes Codes Live';
    b.onclick = window.printLiveLabels;
    box.parentNode.insertBefore(b, box.nextSibling);
  }
  }, 1500);
/* === IMPRESSION ETIQUETTES LIVE (VERSION PROPRE & SECURISEE) === */
function imprimerEtiquetteLive(item) {
  if (!item) return;
  const w = window.open('', '_blank', 'width=360,height=400');
  if (!w) return toast('Autorisez les fenetres pop-up pour imprimer');
  w.document.write(
    '<div style="font-family:sans-serif;text-align:center;padding:16px;border:2px dashed #111">' +
    '<h2 style="margin:0 0 8px">' + (item.code || '') + '</h2>' +
    '<p style="font-size:16px;font-weight:bold;margin:4px 0">' + (item.pseudo || '') + '</p>' +
    '<p style="margin:6px 0">' + (item.prod || '') + ' — Taille : <strong>' + (item.size || 'Unique') + '</strong></p>' +
    '<h3 style="margin:10px 0 0">' + Number(item.price || 0).toFixed(2) + ' €</h3>' +
    '</div><script>window.print();<\/script>'
  );
  w.document.close();
}

// 1. Impression automatique juste apres la creation d'un code Live
const _origGenerateLiveCode = generateLiveCode;
generateLiveCode = async function() {
  await _origGenerateLiveCode();
  if (liveCodes && liveCodes.length > 0) {
    imprimerEtiquetteLive(liveCodes[0]);
  }
};

// 2. Ajout du bouton Imprimer sur chaque code Live et chaque commande (uniquement quand l'admin est ouvert)
setInterval(function() {
  const dash = document.getElementById('a-dash');
  if (!dash || dash.style.display !== 'block') return;

  // Bouton sur chaque code Live genere
  document.querySelectorAll('#a-codes-list .row').forEach(function(row, idx) {
    if (row.querySelector('.btn-print-live')) return;
    const btn = document.createElement('button');
    btn.className = 'btn btn-print-live';
    btn.style.cssText = 'padding:4px 8px;margin-right:6px;background:#111;color:#fff;border:none;border-radius:6px';
    btn.textContent = '🖨';
    btn.onclick = function() {
      if (liveCodes[idx]) imprimerEtiquetteLive(liveCodes[idx]);
    };
    const delBtn = row.querySelector('button');
    if (delBtn) row.insertBefore(btn, delBtn);
    else row.appendChild(btn);
  });
}, 1500);
/* === CODES COURTS (001, 002...) & LIMITATION 3 ESSAIS / 1 MIN === */
(function() {
  var fails = 0;
  var lockUntil = 0;

  function checkRateLimit() {
    var now = Date.now();
    if (now < lockUntil) {
      var sec = Math.ceil((lockUntil - now) / 1000);
      toast('⏳ Trop d’essais. Réessayez dans ' + sec + 's');
      return false;
    }
    return true;
  }

  function registerResult(found) {
    if (found) {
      fails = 0;
    } else {
      fails++;
      if (fails >= 3) {
        lockUntil = Date.now() + 60000;
        fails = 0;
        toast('🔒 3 essais atteints : recherche bloquée 1 minute');
      }
    }
  }

  // 1. Limitation 3 essais / 1 min sur les barres de recherche
  var origRunSearch = window.runSearch;
  if (typeof origRunSearch === 'function') {
    window.runSearch = async function(q, container) {
      if (!checkRateLimit()) return;
      var query = (q || '').trim().toLowerCase();
      if (!query) return origRunSearch(q, container);
      var exists = liveCodes.some(function(c) {
        return c.code.toLowerCase() === query || c.pseudo.toLowerCase() === query;
      });
      await origRunSearch(q, container);
      var hasResult = exists || (container && container.innerHTML.indexOf('Commande ') !== -1);
      registerResult(hasResult);
    };
  }

  // 2. Limitation 3 essais / 1 min sur le paiement express du panier
  var origExpress = window.addExpressItem;
  if (typeof origExpress === 'function') {
    window.addExpressItem = function() {
      if (!checkRateLimit()) return;
      var ref = (document.getElementById('exp-ref').value || '').trim().toLowerCase();
      var exists = liveCodes.some(function(item) { return item.code.toLowerCase() === ref; });
      registerResult(exists);
      if (exists || Date.now() >= lockUntil) origExpress();
    };
  }

  // 3. Codes courts sans "LIVE-" (ex: 001, 002, 003...)
  var origGen = window.generateLiveCode;
  if (typeof origGen === 'function') {
    window.generateLiveCode = async function() {
      await origGen();
      if (liveCodes && liveCodes[0] && liveCodes[0].code && liveCodes[0].code.indexOf('LIVE-') === 0) {
        var shortCode = liveCodes[0].code.replace('LIVE-', '');
        liveCodes[0].code = shortCode;
        setDB('dl_codes', liveCodes);
        var resEl = document.getElementById('lc-result');
        if (resEl) resEl.textContent = shortCode;
        if (typeof sb !== 'undefined' && sb && liveCodes[0].db_id) {
          await sb.from('codes_live').update({ code: shortCode }).eq('id', liveCodes[0].db_id);
        }
        refreshAdmin();
      }
    };
  }

  // Aperçu prochain code sans "LIVE-" dans le Back-Office
  setInterval(function() {
    var prev = document.getElementById('next-code-preview');
    if (prev && prev.textContent.indexOf('LIVE-') === 0) {
      prev.textContent = prev.textContent.replace('LIVE-', '');
    }
  }, 800);
})();
/* === BACK-OFFICE PRO DISCOUNT LIVE (PARTIE 1/2) === */
(function() {
  var fails = 0, lockUntil = 0, currentOrderFilter = 'all';

  function checkRateLimit() {
    var now = Date.now();
    if (now < lockUntil) {
      toast('⏳ Trop d’essais. Réessayez dans ' + Math.ceil((lockUntil - now) / 1000) + 's');
      return false;
    }
    return true;
  }

  function registerResult(found) {
    if (found) { fails = 0; }
    else if (++fails >= 3) {
      lockUntil = Date.now() + 60000;
      fails = 0;
      toast('🔒 3 essais atteints : recherche bloquée 1 minute');
    }
  }

  var origRunSearch = window.runSearch;
  if (typeof origRunSearch === 'function') {
    window.runSearch = async function(q, container) {
      if (!checkRateLimit()) return;
      var query = (q || '').trim().toLowerCase();
      if (!query) return origRunSearch(q, container);
      var exists = liveCodes.some(function(c) { return c.code.toLowerCase() === query || c.pseudo.toLowerCase() === query; });
      await origRunSearch(q, container);
      registerResult(exists || (container && container.innerHTML.indexOf('Commande ') !== -1));
    };
  }

  var origExpress = window.addExpressItem;
  if (typeof origExpress === 'function') {
    window.addExpressItem = function() {
      if (!checkRateLimit()) return;
      var ref = (document.getElementById('exp-ref').value || '').trim().toLowerCase();
      var exists = liveCodes.some(function(i) { return i.code.toLowerCase() === ref; });
      registerResult(exists);
      if (exists || Date.now() >= lockUntil) origExpress();
    };
  }

  var origGen = window.generateLiveCode;
  if (typeof origGen === 'function') {
    window.generateLiveCode = async function() {
      await origGen();
      if (liveCodes && liveCodes[0] && liveCodes[0].code && liveCodes[0].code.indexOf('LIVE-') === 0) {
        var shortCode = liveCodes[0].code.replace('LIVE-', '');
        liveCodes[0].code = shortCode;
        setDB('dl_codes', liveCodes);
        var resEl = document.getElementById('lc-result');
        if (resEl) resEl.textContent = shortCode;
        if (typeof sb !== 'undefined' && sb && liveCodes[0].db_id) {
          await sb.from('codes_live').update({ code: shortCode }).eq('id', liveCodes[0].db_id);
        }
        refreshAdmin();
      }
    };
  }
    function initProUI() {
    var dash = document.getElementById('a-dash'), adminSec = document.getElementById('p-admin');
    if (!dash || !adminSec) return;

    if (!document.getElementById('dl-hero-cards')) {
      var h = document.createElement('div');
      h.id = 'dl-hero-cards'; h.className = 'dl-hero-cards';
      h.innerHTML = '<div class="dl-hero-card rose"><span>Ventes du jour</span><strong id="dl-today-ca">0.00 €</strong></div><div class="dl-hero-card dark"><span>Panier moyen</span><strong id="dl-avg-cart">0.00 €</strong></div>';
      dash.insertBefore(h, dash.firstChild);
    }

    if (!document.getElementById('dl-status-strip')) {
      var s = document.createElement('div');
      s.id = 'dl-status-strip'; s.className = 'dl-status-strip';
      s.innerHTML = '<div class="dl-strip-row"><span>📦 Colis payés à expédier</span><span id="dl-to-ship" class="dl-pill-count" style="background:#E4F2E5;color:#2E7D32">0</span></div><div class="dl-strip-row"><span>⏳ En attente de paiement</span><span id="dl-to-pay" class="dl-pill-count" style="background:#FBF0DA;color:#B7791F">0</span></div><div class="dl-strip-row"><span>⚠️ Alertes stock faible (&lt; 2)</span><span id="dl-low-stock" class="dl-pill-count" style="background:#FBE3E0;color:#C0392B">0</span></div>';
      var tabs = dash.querySelector('.adm-tabs');
      if (tabs) dash.insertBefore(s, tabs);
    }

    var tOrd = document.getElementById('t-orders');
    if (tOrd && !document.getElementById('dl-steps-grid')) {
      var st = document.createElement('div');
      st.id = 'dl-steps-grid'; st.className = 'dl-steps-grid';
      st.innerHTML = '<div class="dl-step-card" id="dl-step-merge"><span class="dl-step-num">1</span><span class="dl-step-title">À fusionner</span><span class="dl-step-sub" id="dl-merge-cnt">0 multi-colis</span></div><div class="dl-step-card" onclick="exportPaidOrdersCSV()"><span class="dl-step-num">2</span><span class="dl-step-title">CSV Colis</span><span class="dl-step-sub">Bordereaux</span></div><div class="dl-step-card" id="dl-step-pick"><span class="dl-step-num">3</span><span class="dl-step-title">Préparer</span><span class="dl-step-sub">Liste Picking</span></div>';
      tOrd.insertBefore(st, tOrd.firstChild);

      document.getElementById('dl-step-merge').onclick = function() {
        var inp = document.getElementById('adm-order-search');
        if (inp) { inp.value = inp.value === 'même Live' ? '' : 'même Live'; refreshAdmin(); }
      };
      document.getElementById('dl-step-pick').onclick = function() {
        if (typeof openPickingList === 'function') openPickingList(); else window.print();
      };

      var fBar = document.createElement('div');
      fBar.id = 'dl-order-filters'; fBar.className = 'dl-order-filters';
      fBar.innerHTML = '<button class="dl-filter-btn active" data-f="all">Toutes</button><button class="dl-filter-btn" data-f="to_ship">📦 PAYÉ</button><button class="dl-filter-btn" data-f="pending">⏳ EN ATTENTE</button><button class="dl-filter-btn" data-f="shipped">✅ EXPÉDIÉ</button>';
      var sInp = document.getElementById('adm-order-search');
      if (sInp) tOrd.insertBefore(fBar, sInp);
      fBar.querySelectorAll('.dl-filter-btn').forEach(function(b) {
        b.onclick = function() {
          fBar.querySelectorAll('.dl-filter-btn').forEach(function(x) { x.classList.remove('active'); });
          b.classList.add('active'); currentOrderFilter = b.getAttribute('data-f'); applyFilter();
        };
      });
    }

    if (!document.getElementById('t-stats')) {
      var stPane = document.createElement('div');
      stPane.id = 't-stats';
      stPane.className = 'adm-pane box';
      stPane.style.display = 'none';
      stPane.innerHTML = '<h3 style="margin-bottom:6px">📈 Pics horaires & Ventes</h3><p id="dl-peak-summary" style="font-size:0.84rem;color:#9E4758;font-weight:700;margin-bottom:14px">Analyse en cours...</p><div id="dl-hours-chart"></div>';
      dash.appendChild(stPane);
    }

    if (!document.getElementById('dl-bottom-bar')) {
      var bar = document.createElement('div');
      bar.id = 'dl-bottom-bar'; bar.className = 'dl-bottom-bar';
      bar.innerHTML = '<button class="dl-nav-item" data-tab="t-orders">📦<span>Commandes</span></button><button class="dl-nav-item" data-tab="t-prods">👗<span>Produits</span></button><button class="dl-nav-plus">+</button><button class="dl-nav-item" data-tab="t-stats">📈<span>Stats</span></button><button class="dl-nav-item" data-tab="t-apparence">⚙️<span>Réglages</span></button>';
      adminSec.appendChild(bar);
      bar.querySelectorAll('.dl-nav-item').forEach(function(b) {
        b.onclick = function() {
          var target = b.getAttribute('data-tab');
          document.querySelectorAll('.adm-pane').forEach(function(p) { p.style.display = 'none'; p.classList.remove('active'); });
          var pane = document.getElementById(target);
          if (pane) { pane.style.display = 'block'; pane.classList.add('active'); pane.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          if (target === 't-stats') renderHourlyStats();
        };
      });
      bar.querySelector('.dl-nav-plus').onclick = function() {
        document.querySelectorAll('.adm-pane').forEach(function(p) { p.style.display = 'none'; p.classList.remove('active'); });
        var p = document.getElementById('t-codes');
        if (p) { p.style.display = 'block'; p.classList.add('active'); p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        setTimeout(function() { var i = document.getElementById('lc-pseudo'); if (i) i.focus(); }, 250);
      };
    }
  }

    async function renderHourlyStats() {
    var box = document.getElementById('dl-hours-chart');
    var sum = document.getElementById('dl-peak-summary');
    if (!box || typeof sb === 'undefined' || !sb) return;

    var [resO, resC] = await Promise.all([
      sb.from('commandes').select('created_at, total, statut, articles'),
      sb.from('codes_live').select('utilise')
    ]);

    var list = (resO.data || []).filter(function(o) { return (o.statut || '').toLowerCase().indexOf('annul') === -1; });
    if (!list.length) { sum.textContent = 'Aucune vente enregistrée pour le moment.'; return; }

    var paidList = list.filter(function(o) { return (o.statut || '').toLowerCase().indexOf('pay') !== -1 || (o.statut || '').toLowerCase().indexOf('exp') !== -1; });
    var totalCodes = (resC.data || []).length;
    var usedCodes = (resC.data || []).filter(function(c) { return c.utilise; }).length;
    var convRate = totalCodes > 0 ? Math.round((usedCodes / totalCodes) * 100) : 100;

    // 1. Top 3 articles vendus
    var itemsMap = {};
    list.forEach(function(o) {
      (o.articles || []).forEach(function(a) {
        var name = a.nom || a.prod || 'Article';
        var qty = Number(a.qty || a.qte || 1);
        itemsMap[name] = (itemsMap[name] || 0) + qty;
      });
    });
    var topItems = Object.keys(itemsMap).sort(function(a, b) { return itemsMap[b] - itemsMap[a]; }).slice(0, 3);

    // 2. Créneaux horaires (Matin / Après-midi / Soirée Live)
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
        return '<div style="display:flex;justify-content:space-between;font-size:0.84rem;padding:4px 0"><span>' + (idx + 1) + '. ' + n + '</span><strong>' + itemsMap[n] + ' vendu(s)</strong></div>';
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
  }

  function applyFilter() {
    var box = document.getElementById('a-orders');
    if (!box) return;
    Array.from(box.children).forEach(function(c) {
      var txt = c.textContent || '', p = txt.indexOf('Payée') !== -1, s = txt.indexOf('Expédiée') !== -1 || txt.indexOf('Livrée') !== -1, w = txt.indexOf('En attente') !== -1;
      c.style.display = (currentOrderFilter === 'all' || (currentOrderFilter === 'to_ship' && p && !s) || (currentOrderFilter === 'pending' && w) || (currentOrderFilter === 'shipped' && s)) ? 'block' : 'none';
    });
  }

  function updateKPIs() {
    initProUI();
    var today = new Date().toLocaleDateString('fr-FR'), tCA = 0, vOrd = 0, totCA = 0, ship = 0, pay = 0, mrg = 0;
    (orders || []).forEach(function(o) {
      var st = (o.status || '').toLowerCase(), a = Number(o.total || 0);
      if (st.indexOf('annul') === -1) { vOrd++; totCA += a; if (o.date === today) tCA += a; }
      if (st.indexOf('pay') !== -1 && !o.tracking) ship++;
      if (st.indexOf('attente') !== -1) pay++;
      if ((o.shipping || '').indexOf('même Live') !== -1) mrg++;
    });
    var low = (prods || []).filter(function(p) { return Number(p.stock || 0) < 2; }).length;
    var set = function(id, v) { var e = document.getElementById(id); if (e) e.textContent = v; };
    set('dl-today-ca', tCA.toFixed(2) + ' €');
    set('dl-avg-cart', (vOrd > 0 ? totCA / vOrd : 0).toFixed(2) + ' €');
    set('dl-to-ship', ship); set('dl-to-pay', pay); set('dl-low-stock', low); set('dl-merge-cnt', mrg + ' multi-colis');
    var prev = document.getElementById('next-code-preview');
    if (prev && prev.textContent.indexOf('LIVE-') === 0) prev.textContent = prev.textContent.replace('LIVE-', '');
    applyFilter();
  }

  var origRef = window.refreshAdmin;
  if (typeof origRef === 'function') window.refreshAdmin = function() { origRef(); updateKPIs(); };
  setInterval(updateKPIs, 1000);
})();

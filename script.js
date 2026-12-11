const PAYPAL_URL = 'https://paypal.me';
const STRIPE_URL = 'https://stripe.com';
const HERO_DEF = "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='1200' height='600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='%232c221e'/><stop offset='50%' stop-color='%235c3a3e'/><stop offset='100%' stop-color='%23161616'/></linearGradient></defs><rect width='1200' height='600' fill='url(%23g)'/></svg>";
const PROD_DEF = "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='600' height='600'><rect width='600' height='600' fill='%23e8d5cf'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' font-family='Georgia,serif' font-size='28' fill='%239e4758'>DISCOUNT LIVE</text></svg>";

const DEFAULT_PRODS = [
  { id: 'LIVE-101', nom: 'Robe de Soiree Satinee', prix: 89, image: PROD_DEF, tailles: 'S,M,L', stock: 12, en_live: true, desc: 'Coupe fluide en satin de soie.' },
  { id: 'LIVE-102', nom: 'Tailleur Emeraude Couture', prix: 129, image: PROD_DEF, tailles: 'S,M,L', stock: 2, en_live: true, desc: 'Ensemble veste cintree et pantalon.' },
  { id: 'COL-201', nom: 'Blouse Dentelle Doree', prix: 65, image: PROD_DEF, tailles: 'S,M,L,XL', stock: 15, en_live: false, desc: 'Finitions brodees main.' }
];

function getDB(k, def) {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : def;
  } catch (e) {
    return def;
  }
}

function setDB(k, val) {
  try {
    localStorage.setItem(k, JSON.stringify(val));
  } catch (e) {
    toast('Memoire pleine');
  }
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
    tapTimer = setTimeout(function() {
      tapCount = 0;
      showPage('p-live');
    }, 800);
  }
}

function validImg(url, fallback) {
  if (!url || url === 'https://unsplash.com' || url.length < 15) return fallback;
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
    const bgUrl = validImg(cfg.heroImg, HERO_DEF);
    hb.style.backgroundImage = 'linear-gradient(rgba(22,22,22,0.35), rgba(22,22,22,0.65)), url("' + bgUrl + '")';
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

function selectSize(btn, size) {
  document.querySelectorAll('.size-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  selectedSize = size;
}

function addToCart(id) {
  const p = prods.find(function(x) { return x.id === id; });
  if (!p) return;
  cart.push({ id: p.id, nom: p.nom, prix: Number(p.prix), size: selectedSize || 'Unique' });
  setDB('dl_cart', cart);
  updateCartUI();
  toast('Article ajoute au panier');
}

function addExpressItem() {
  const amt = Number(document.getElementById('exp-amount').value);
  if (!amt || amt <= 0) return toast('Indiquez un montant valide');
  const ref = document.getElementById('exp-ref').value.trim() || 'LIVE-EXPRESS';
  const item = document.getElementById('exp-item').value.trim() || 'Article Live';
  const pseudo = document.getElementById('exp-pseudo').value.trim();
  const label = item + ' [' + ref + (pseudo ? ' - ' + pseudo : '') + ']';

  cart.push({ id: ref, nom: label, prix: amt, size: 'Live' });
  if (pseudo && !document.getElementById('o-pseudo').value) {
    document.getElementById('o-pseudo').value = pseudo;
  }
  ['exp-amount', 'exp-ref', 'exp-item', 'exp-pseudo'].forEach(function(id) {
    document.getElementById(id).value = '';
  });
  setDB('dl_cart', cart);
  updateCartUI();
  toast('Montant ajoute au panier');
}

function recoverLiveItem(idx) {
  const c = liveCodes[idx];
  if (!c) return;
  cart.push({ id: c.code, nom: c.prod + ' [' + c.code + ' - ' + c.pseudo + ']', prix: Number(c.price), size: c.size });
  setDB('dl_cart', cart);
  updateCartUI();
  if (!document.getElementById('o-pseudo').value) {
    document.getElementById('o-pseudo').value = c.pseudo;
  }
  toast('Article Live recupere');
  showPage('p-cart');
}

function updateCartUI() {
  const cnt = document.getElementById('c-cnt');
  if (cnt) cnt.textContent = cart.length;
  const list = document.getElementById('cart-items');
  if (!list) return;

  list.innerHTML = cart.length ? cart.map(function(item, i) {
    return '<div class="row">' +
      '<span><strong>' + item.nom + '</strong> (' + item.size + ') — ' + item.prix.toFixed(2) + ' €</span>' +
      '<button class="btn" style="padding:4px 10px" onclick="removeCart(' + i + ')">✕</button>' +
    '</div>';
  }).join('') : '<p style="color:#666">Votre panier est vide.</p>';

  const sub = cart.reduce(function(s, x) { return s + x.prix; }, 0);
  const disc = activePromo ? (sub * promos[activePromo] / 100) : 0;
  const shipEl = document.getElementById('ship-mode');
  const shipVal = shipEl ? Number(shipEl.value) : 4.90;
  const ship = (sub - disc) >= 100 ? 0 : shipVal;

  const relayHelper = document.getElementById('relay-helper');
  if (relayHelper && shipEl) {
    const optTxt = shipEl.options[shipEl.selectedIndex].text;
    relayHelper.style.display = optTxt.indexOf('Relais') >= 0 ? 'block' : 'none';
  }

  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  document.getElementById('cart-disc-row').style.display = disc > 0 ? 'block' : 'none';
  document.getElementById('cart-disc').textContent = disc.toFixed(2);
  document.getElementById('cart-ship').textContent = ship.toFixed(2);
  document.getElementById('cart-tot').textContent = Math.max(0, sub - disc + ship).toFixed(2);
}

function removeCart(i) {
  cart.splice(i, 1);
  setDB('dl_cart', cart);
  updateCartUI();
  toast('Article retire');
}

function applyPromo() {
  const code = document.getElementById('promo-inp').value.trim().toUpperCase();
  if (promos[code]) {
    activePromo = code;
    updateCartUI();
    toast('Code ' + code + ' applique (-' + promos[code] + '%)');
  } else {
    toast('Code promo invalide');
  }
}

function checkout() {
  if (!cart.length) return toast('Votre panier est vide');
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
  const cgv = document.getElementById('o-cgv').checked;

  if (!fname || !lname || !pseudo || !phone || !mail || !addr || !zip || !city) {
    return toast('Remplissez tous les champs obligatoires (*)');
  }
  if (!cgv) return toast('Veuillez accepter les CGV');

  const shipEl = document.getElementById('ship-mode');
  const shipLabel = shipEl.options[shipEl.selectedIndex].getAttribute('data-label') || 'Standard';
  const fullAddr = addr + ', ' + zip + ' ' + city + ' (' + country + ')' + (relay ? ' | Relais : ' + relay : '');
  const tot = document.getElementById('cart-tot').textContent;
  const oid = 'TIK-' + Math.floor(1000 + Math.random() * 9000);

  orders.unshift({
    id: oid,
    date: new Date().toLocaleDateString('fr-FR'),
    name: fname + ' ' + lname + ' (' + pseudo + ')',
    phone: phone,
    mail: mail,
    addr: fullAddr,
    shipping: shipLabel,
    items: cart.slice(),
    total: tot,
    status: 'En attente de paiement',
    tracking: ''
  });
  setDB('dl_orders', orders);
  cart = [];
  setDB('dl_cart', cart);
  updateCartUI();

  document.getElementById('pay-id').textContent = oid;
  document.getElementById('pay-amt').textContent = tot + ' €';
  document.getElementById('btn-pp').href = PAYPAL_URL + '/' + tot;
  document.getElementById('btn-cb').href = STRIPE_URL;
  document.getElementById('pay-box').style.display = 'block';
  toast('Commande enregistree');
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
  refreshAdmin();
  toast('Bienvenue Admin');
}

function switchTab(id, btn) {
  document.querySelectorAll('.adm-pane').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.adm-tab').forEach(function(b) { b.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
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

  const qSearch = (document.getElementById('adm-order-search')?.value || '').trim().toLowerCase();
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
    '</div>';
  }).join('') : '<p style="color:#666">Aucune commande trouvee.</p>';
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
function generateLiveCode() {
  const pseudo = document.getElementById('lc-pseudo').value.trim();
  const prod = document.getElementById('lc-prod').value.trim();
  const size = document.getElementById('lc-size').value.trim() || 'Unique';
  const price = document.getElementById('lc-price').value.trim();
  if (!pseudo || !prod || !price) return toast('Remplissez pseudo, article et prix');

  const nextNum = Number(localStorage.getItem('dl_seq') || 0) + 1;
  localStorage.setItem('dl_seq', nextNum);
  const code = 'LIVE-' + String(nextNum).padStart(3, '0');

  liveCodes.unshift({ code: code, pseudo: pseudo, prod: prod, size: size, price: price });
  setDB('dl_codes', liveCodes);
  document.getElementById('lc-result').textContent = code;
  ['lc-pseudo', 'lc-prod', 'lc-size', 'lc-price'].forEach(function(id) {
    document.getElementById(id).value = '';
  });
  refreshAdmin();
  toast('Code genere : ' + code);
}

function deleteLiveCode(idx) {
  liveCodes.splice(idx, 1);
  setDB('dl_codes', liveCodes);
  refreshAdmin();
  toast('Code Live supprime');
}

function copyLiveCode() {
  const code = document.getElementById('lc-result').textContent;
  if (code !== '—') {
    navigator.clipboard.writeText(code);
    toast('Code copie : ' + code);
  }
}

function printLiveLabel() { window.print(); }

function addPromoCode() {
  const c = document.getElementById('pr-code').value.trim().toUpperCase();
  const pct = Number(document.getElementById('pr-pct').value);
  if (!c || !pct) return toast('Code et % obligatoires');
  promos[c] = pct;
  setDB('dl_promos', promos);
  toast('Promo ' + c + ' (-' + pct + '%) creee');
}

function compressPhoto(input, targetId) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const maxW = 800;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      document.getElementById(targetId).value = canvas.toDataURL('image/jpeg', 0.75);
      toast('Photo chargee');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function saveProduct() {
  const nom = document.getElementById('np-name').value.trim();
  const prix = Number(document.getElementById('np-price').value);
  if (!nom || !prix) return toast('Nom et prix obligatoires');

  const existingImg = editProdIndex >= 0 ? prods[editProdIndex].image : PROD_DEF;
  const prodObj = {
    id: document.getElementById('np-id').value.trim() || 'PRD-' + Date.now(),
    nom: nom,
    prix: prix,
    image: document.getElementById('np-img').value.trim() || existingImg,
    tailles: document.getElementById('np-sizes').value.trim() || 'S,M,L',
    stock: Number(document.getElementById('np-stock').value) || 10,
    en_live: document.getElementById('np-live').checked,
    desc: editProdIndex >= 0 ? (prods[editProdIndex].desc || '') : ''
  };

  if (editProdIndex >= 0) {
    prods[editProdIndex] = prodObj;
    editProdIndex = -1;
    toast('Produit mis a jour');
  } else {
    prods.unshift(prodObj);
    toast('Produit enregistre');
  }

  ['np-id', 'np-name', 'np-price', 'np-img', 'np-sizes', 'np-stock'].forEach(function(id) {
    document.getElementById(id).value = '';
  });
  document.getElementById('np-live').checked = false;

  setDB('dl_prods', prods);
  renderAll();
  refreshAdmin();
}

function deleteProd(i) {
  prods.splice(i, 1);
  editProdIndex = -1;
  setDB('dl_prods', prods);
  renderAll();
  refreshAdmin();
  toast('Produit supprime');
}

function setOrderStatus(i, val) {
  orders[i].status = val;
  setDB('dl_orders', orders);
  toast('Statut mis a jour');
}

function setTracking(i, val) {
  orders[i].tracking = val.trim();
  if (val.trim()) orders[i].status = 'Expediee';
  setDB('dl_orders', orders);
  refreshAdmin();
  toast('Numero de suivi enregistre');
}

function saveAppearance() {
  const cfg = {
    banner: document.getElementById('adm-banner-txt').value.trim() || 'Ce soir a 20h30',
    heroTitle: document.getElementById('adm-hero-title').value.trim() || "L'Elegance en Direct",
    heroImg: document.getElementById('adm-hero-img').value.trim() || HERO_DEF
  };
  setDB('dl_cfg', cfg);
  const newPin = document.getElementById('adm-new-pin').value.trim();
  if (newPin) localStorage.setItem('dl_pin', newPin);
  renderAll();
  toast('Modifications enregistrees');
}

function openLegal(type) {
  let html = '';
  if (type === 'mentions') {
    html = '<h2>Mentions Legales</h2><br>' +
      '<p><b>Editeur :</b> DISCOUNT LIVE — [VOTRE NOM OU SOCIETE]</p>' +
      '<p><b>Adresse :</b> [VOTRE ADRESSE]</p>' +
      '<p><b>SIRET :</b> [VOTRE SIRET] — TVA non applicable (art. 293 B CGI)</p>' +
      '<p><b>Contact :</b> [VOTRE E-MAIL] — Tel : [VOTRE TELEPHONE]</p>' +
      '<p><b>Hebergeur :</b> GitHub Inc., San Francisco, USA.</p>';
  } else if (type === 'cgv') {
    html = '<h2>Conditions Generales de Vente (CGV)</h2><br>' +
      '<p><b>1. Prix :</b> Prix en euros (€) TTC hors frais de livraison.</p>' +
      '<p><b>2. Reservation Live :</b> Les articles reserves par code sequentiel en direct sont conserves 24h.</p>' +
      '<p><b>3. Garanties :</b> Garantie legale de conformite et vices caches.</p>';
  } else if (type === 'rgpd') {
    html = '<h2>Confidentialite & Cookies (RGPD)</h2><br>' +
      '<p><b>Donnees :</b> Utilisees uniquement pour le traitement et la livraison de vos commandes.</p>' +
      '<p><b>Droits :</b> Modification ou suppression sur simple demande a [VOTRE E-MAIL].</p>';
  } else if (type === 'retours') {
    html = '<h2>Livraison & Retours (14 jours)</h2><br>' +
      '<p><b>Expedition :</b> Sous 48h via Mondial Relay, Chronopost ou Colissimo (offerte des 100 €).</p>' +
      '<p><b>Retractation :</b> Delai legal de 14 jours apres reception (articles neufs avec etiquettes).</p>';
  }
  document.getElementById('legal-content').innerHTML = html;
  showPage('p-legal');
}

document.addEventListener('DOMContentLoaded', renderAll);

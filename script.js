const CONFIG = {
  SUPABASE_URL: 'VOTRE_PROJECT_URL_SUPABASE',
  SUPABASE_KEY: 'VOTRE_CLE_ANON_PUBLIC_SUPABASE',
  PAYPAL_URL: 'https://paypal.me',
  STRIPE_URL: 'https://stripe.com',
  ADMIN_PASS: '1234',
  ENTREPRISE: 'MAISON ÉLÉGANCE — SIRET : À COMPLÉTER — Adresse : À COMPLÉTER — Contact : live.infohh@gmail.com'
};

let db = null;
if (window.supabase && CONFIG.SUPABASE_URL.startsWith('http')) {
  db = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
}

const DEFAULT_IMG = 'https://unsplash.com';

let state = {
  banner: localStorage.getItem('me_banner') || 'Ce soir à 20h30',
  products: JSON.parse(localStorage.getItem('me_products')) || [
    { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', prix: 89.00, image: DEFAULT_IMG, tailles: 'S,M,L', stock: 12, en_live: true, description: 'Coupe fluide en satin de soie.' },
    { id: 'LIVE-102', nom: 'Tailleur Émeraude Couture', prix: 129.00, image: 'https://unsplash.com', tailles: 'S,M,L', stock: 2, en_live: true, description: 'Ensemble veste et pantalon.' },
    { id: 'LIVE-103', nom: 'Pochette Dorée Soirée', prix: 55.00, image: 'https://unsplash.com', tailles: 'Unique', stock: 5, en_live: true, description: 'Accessoire aux reflets dorés.' },
    { id: 'COL-201', nom: 'Blouse Dentelle Dorée', prix: 65.00, image: 'https://unsplash.com', tailles: 'S,M,L,XL', stock: 15, en_live: false, description: 'Finitions brodées main.' }
  ],
  codes: JSON.parse(localStorage.getItem('me_codes')) || [],
  promos: JSON.parse(localStorage.getItem('me_promos')) || [{ code: 'LIVE10', pct: 10 }],
  orders: JSON.parse(localStorage.getItem('me_orders')) || [],
  cart: JSON.parse(localStorage.getItem('me_cart')) || [],
  activePromo: null,
  history: ['p-live'],
  clientMail: localStorage.getItem('me_client') || '',
  orderFilter: 'ALL'
};

function saveLocal() {
  localStorage.setItem('me_banner', state.banner);
  localStorage.setItem('me_products', JSON.stringify(state.products));
  localStorage.setItem('me_codes', JSON.stringify(state.codes));
  localStorage.setItem('me_promos', JSON.stringify(state.promos));
  localStorage.setItem('me_orders', JSON.stringify(state.orders));
  localStorage.setItem('me_cart', JSON.stringify(state.cart));
}

async function syncDatabase() {
  if (!db) { renderAll(); return; }
  try {
    const [p, c, o] = await Promise.all([
      db.from('produits').select('*'),
      db.from('codes_live').select('*').eq('utilise', false),
      db.from('commandes').select('*').order('created_at', { ascending: false })
    ]);
    if (p.data && p.data.length) state.products = p.data;
    if (c.data) state.codes = c.data;
    if (o.data) state.orders = o.data;
    saveLocal();
  } catch (e) { console.error(e); }
  renderAll();
}

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(id);
  if (target) {
    target.classList.add('active');
    if (state.history[state.history.length - 1] !== id) state.history.push(id);
  }
  window.scrollTo(0, 0);
}

function goBack() {
  if (state.history.length > 1) {
    state.history.pop();
    showPage(state.history[state.history.length - 1]);
  } else {
    showPage('p-live');
  }
}

function compressPhoto(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxW = 600;
      const scale = maxW / img.width;
      canvas.width = maxW;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      document.getElementById('np-img').value = canvas.toDataURL('image/jpeg', 0.75);
      alert('Photo chargée avec succès !');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function renderAll() {
  const bDate = document.getElementById('b-date');
  if (bDate) bDate.textContent = state.banner;
  const liveProds = state.products.filter(p => p.en_live);
  const liveSec = document.getElementById('live-section');
  const liveGrid = document.getElementById('live-list');
  const homeShop = document.getElementById('home-shop-grid');
  const shopGrid = document.getElementById('shop-grid');

  if (liveSec && liveGrid) {
    liveSec.style.display = liveProds.length ? 'block' : 'none';
    liveGrid.innerHTML = liveProds.map(trendCardHTML).join('');
  }
  const allHTML = state.products.map(cardHTML).join('');
  if (homeShop) homeShop.innerHTML = allHTML;
  if (shopGrid) shopGrid.innerHTML = allHTML;
  updateCartUI();
  renderAdmin();
  renderClientOrders();
}
function trendCardHTML(p) {
  const img = p.image || DEFAULT_IMG;
  return '<div class="trend-card" onclick="openProduct(\'' + p.id + '\')"><img class="trend-avatar" src="' + img + '"><div class="trend-info"><span class="badge-live-red">● LIVE</span><div class="trend-name">' + p.nom + '</div><div class="trend-price">' + Number(p.prix).toFixed(2) + ' €</div></div><img class="trend-thumb" src="' + img + '"></div>';
}

function cardHTML(p) {
  const img = p.image || DEFAULT_IMG;
  const btnTxt = p.stock > 0 ? 'Choisir la taille' : 'Épuisé';
  const dis = p.stock <= 0 ? 'disabled' : '';
  return '<div class="card" onclick="openProduct(\'' + p.id + '\')"><div class="card-img"><img src="' + img + '"></div><div class="card-body"><div class="card-title">' + p.nom + '</div><div class="card-price">' + Number(p.prix).toFixed(2) + ' €</div><button class="btn-card-add" ' + dis + '>' + btnTxt + '</button></div></div>';
}

function openProduct(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  const sizes = (p.tailles || 'S,M,L').split(',').map(s => s.trim());
  const img = p.image || DEFAULT_IMG;
  const box = document.getElementById('prod-detail-box');
  if (box) {
    const opts = sizes.map(s => '<option value="' + s + '">' + s + '</option>').join('');
    box.innerHTML = '<div class="prod-detail"><img src="' + img + '"><div><span class="tag">' + p.id + '</span><h2>' + p.nom + '</h2><p><strong>' + Number(p.prix).toFixed(2) + ' €</strong></p><p>' + (p.description || '') + '</p><select id="sel-size" class="inp">' + opts + '</select><button class="btn btn-dark" onclick="addToCart(\'' + p.id + '\')">Ajouter au panier</button></div></div>';
  }
  showPage('p-detail');
}

function addToCart(id, customItem = null) {
  if (customItem) {
    if (!state.cart.some(x => x.codeRef && x.codeRef === customItem.codeRef)) state.cart.push(customItem);
  } else {
    const p = state.products.find(x => x.id === id);
    const size = document.getElementById('sel-size')?.value || 'M';
    if (!p || p.stock <= 0) return alert('Article indisponible');
    state.cart.push({ id: p.id, nom: p.nom, prix: Number(p.prix), taille: size });
  }
  saveLocal();
  updateCartUI();
  showPage('p-cart');
}

function removeFromCart(index) {
  state.cart.splice(index, 1);
  saveLocal();
  updateCartUI();
}

function applyPromo() {
  const code = document.getElementById('promo-inp').value.trim().toUpperCase();
  const found = state.promos.find(p => p.code === code);
  if (!found) return alert('Code promo invalide.');
  state.activePromo = found;
  updateCartUI();
  alert('Code appliqué (-' + found.pct + '%) !');
}

function updateCartUI() {
  const cnt = document.getElementById('c-cnt');
  if (cnt) cnt.textContent = state.cart.length;
  const list = document.getElementById('cart-items');
  const emptyCta = document.getElementById('cart-empty-cta');
  const checkoutArea = document.getElementById('cart-checkout-area');
  const totEl = document.getElementById('cart-tot');
  if (!list || !totEl) return;

  if (!state.cart.length) {
    list.innerHTML = '';
    if (emptyCta) emptyCta.style.display = 'block';
    if (checkoutArea) checkoutArea.style.display = 'none';
    return;
  }
  if (emptyCta) emptyCta.style.display = 'none';
  if (checkoutArea) checkoutArea.style.display = 'block';

  let sub = 0;
  list.innerHTML = state.cart.map((item, i) => {
    sub += Number(item.prix);
    return '<div class="row"><div><strong>' + item.nom + '</strong> <span class="tag">' + item.taille + '</span></div><div><strong>' + Number(item.prix).toFixed(2) + ' €</strong> <button class="btn" onclick="removeFromCart(' + i + ')">✕</button></div></div>';
  }).join('');

  let discount = state.activePromo ? (sub * state.activePromo.pct) / 100 : 0;
  const discRow = document.getElementById('cart-disc-row');
  if (discRow) {
    discRow.style.display = discount > 0 ? 'block' : 'none';
    if (discount > 0) document.getElementById('cart-disc').textContent = discount.toFixed(2);
  }

  const afterDisc = sub - discount;
  const baseShip = parseFloat(document.getElementById('ship-mode')?.value || '4.90');
  const ship = afterDisc >= 100 ? 0 : baseShip;
  if (document.getElementById('cart-sub')) document.getElementById('cart-sub').textContent = sub.toFixed(2);
  if (document.getElementById('cart-ship')) document.getElementById('cart-ship').textContent = ship === 0 ? '0.00 (Offert)' : ship.toFixed(2);
  totEl.textContent = (afterDisc + ship).toFixed(2);
}

function searchCode() {
  const raw = document.getElementById('q-code').value.trim().toUpperCase();
  if (!raw) return alert('Saisissez un pseudo, un code ou un suivi.');
  const prod = state.products.find(p => p.id.toUpperCase() === raw);
  if (prod) return openProduct(prod.id);

  const cleanPseudo = raw.startsWith('@') ? raw : '@' + raw;
  const userCodes = state.codes.filter(c => !c.utilise && (c.pseudo.toUpperCase() === raw || c.pseudo.toUpperCase() === cleanPseudo));
  if (userCodes.length > 0) {
    userCodes.forEach(c => addToCart(null, { id: c.code, nom: '[LIVE ' + c.pseudo + '] ' + c.produit_nom, prix: Number(c.prix), taille: c.taille, codeRef: c.code }));
    if (document.getElementById('o-name')) document.getElementById('o-name').value = userCodes[0].pseudo;
    return alert(userCodes.length + ' article(s) ajouté(s) au panier !');
  }

  const liveCode = state.codes.find(c => c.code.toUpperCase() === raw && !c.utilise);
  if (liveCode) {
    addToCart(null, { id: liveCode.code, nom: '[LIVE ' + liveCode.pseudo + '] ' + liveCode.produit_nom, prix: Number(liveCode.prix), taille: liveCode.taille, codeRef: liveCode.code });
    return alert('Code validé !');
  }
  alert('Aucun article ou réservation trouvé.');
}

async function checkout() {
  if (!state.cart.length) return alert('Votre panier est vide.');
  const nom = document.getElementById('o-name').value.trim();
  const phone = document.getElementById('o-phone').value.trim();
  const mail = document.getElementById('o-mail').value.trim();
  const addr = document.getElementById('o-addr').value.trim();
  if (!nom || !phone || !mail || !addr) return alert('Remplissez tous les champs obligatoires.');

  const total = parseFloat(document.getElementById('cart-tot').textContent);
  const trackId = 'TIK-' + Math.floor(1000 + Math.random() * 9000);
  const newOrder = { id: trackId, client_nom: nom, client_tel: phone, client_email: mail, adresse: addr, articles: [...state.cart], total, statut: 'En attente', suivi_colis: '' };

  state.orders.unshift(newOrder);
  if (db) await db.from('commandes').insert([newOrder]);
  state.cart = [];
  state.activePromo = null;
  state.clientMail = mail;
  localStorage.setItem('me_client', mail);
  saveLocal();
  renderAll();
  alert('Commande ' + trackId + ' enregistrée !');
}
function loginClient() {
  const mail = document.getElementById('c-mail').value.trim();
  if (!mail) return alert('Entrez votre e-mail.');
  state.clientMail = mail;
  localStorage.setItem('me_client', mail);
  renderClientOrders();
}

function logoutClient() {
  state.clientMail = '';
  localStorage.removeItem('me_client');
  renderClientOrders();
}

function renderClientOrders() {
  const box = document.getElementById('client-orders');
  if (!box) return;
  const myOrders = state.orders.filter(o => o.client_email && o.client_email.toLowerCase() === state.clientMail.toLowerCase());
  box.innerHTML = myOrders.length ? myOrders.map(o => '<div class="box"><strong>' + o.id + '</strong> — ' + o.statut + ' (' + Number(o.total).toFixed(2) + ' €)</div>').join('') : '<p>Aucune commande trouvée.</p>';
}

function loginAdmin() {
  const passInp = document.getElementById('adm-pass');
  if (!passInp || passInp.value === CONFIG.ADMIN_PASS) {
    if (document.getElementById('adm-auth')) document.getElementById('adm-auth').style.display = 'none';
    if (document.getElementById('adm-panel')) document.getElementById('adm-panel').style.display = 'block';
    renderAdmin();
  } else {
    alert('Mot de passe incorrect.');
  }
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.adm-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.adm-tab').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId)?.classList.add('active');
  btn?.classList.add('active');
}

function updateBanner() {
  const val = document.getElementById('a-banner-inp')?.value.trim();
  if (!val) return;
  state.banner = val;
  saveLocal();
  renderAll();
  alert('Bannière mise à jour !');
}

async function generateLiveCode() {
  const pseudo = document.getElementById('lc-pseudo').value.trim().toUpperCase();
  const prod = document.getElementById('lc-prod').value.trim();
  const size = document.getElementById('lc-size').value.trim().toUpperCase() || 'M';
  const prix = parseFloat(document.getElementById('lc-price').value.replace(',', '.'));
  if (!pseudo || !prod || isNaN(prix)) return alert('Remplissez pseudo, article et prix.');

  const cleanPseudo = pseudo.startsWith('@') ? pseudo : '@' + pseudo;
  const code = cleanPseudo.replace(/[^A-Z0-9]/g, '') + '-' + Math.floor(100 + Math.random() * 899);
  const newCode = { code, pseudo: cleanPseudo, produit_nom: prod, taille: size, prix, utilise: false };
  state.codes.unshift(newCode);
  if (db) await db.from('codes_live').insert([newCode]);
  saveLocal();
  renderAdmin();
  const resEl = document.getElementById('lc-result');
  if (resEl) resEl.textContent = code + ' (' + prod + ' - ' + size + ' - ' + prix.toFixed(2) + ' €)';
}

function copyLiveCode() {
  const txt = document.getElementById('lc-result')?.textContent;
  if (!txt) return;
  navigator.clipboard.writeText('Réservé ! Code : ' + txt.split(' ')[0]);
  alert('Code copié !');
}

function addPromoCode() {
  const code = document.getElementById('pr-code').value.trim().toUpperCase();
  const pct = parseFloat(document.getElementById('pr-pct').value);
  if (!code || isNaN(pct)) return alert('Code et % obligatoires.');
  state.promos.push({ code, pct });
  saveLocal();
  renderAdmin();
}

function deletePromoCode(code) {
  state.promos = state.promos.filter(p => p.code !== code);
  saveLocal();
  renderAdmin();
}

async function saveProduct() {
  const editId = document.getElementById('np-edit-mode').value;
  const id = editId || document.getElementById('np-id').value.trim().toUpperCase() || 'ART-' + Math.floor(100 + Math.random() * 899);
  const nom = document.getElementById('np-name').value.trim();
  const prix = parseFloat(document.getElementById('np-price').value.replace(',', '.'));
  const image = document.getElementById('np-img').value.trim() || DEFAULT_IMG;
  const tailles = document.getElementById('np-sizes').value.trim() || 'S,M,L';
  const stock = parseInt(document.getElementById('np-stock').value) || 0;
  const en_live = document.getElementById('np-live').checked;
  if (!nom || isNaN(prix)) return alert('Nom et prix obligatoires.');

  const prodObj = { id, nom, prix, image, tailles, stock, en_live, description: 'Création Maison Élégance.' };
  if (editId) {
    const idx = state.products.findIndex(x => x.id === editId);
    if (idx !== -1) state.products[idx] = prodObj;
  } else {
    state.products.unshift(prodObj);
  }
  if (db) await db.from('produits').upsert([prodObj]);
  cancelEdit();
  saveLocal();
  renderAll();
  alert('Produit enregistré !');
}

function editProduct(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  document.getElementById('np-edit-mode').value = p.id;
  document.getElementById('np-id').value = p.id;
  document.getElementById('np-name').value = p.nom;
  document.getElementById('np-price').value = p.prix;
  document.getElementById('np-img').value = p.image || '';
  document.getElementById('np-sizes').value = p.tailles || 'S,M,L';
  document.getElementById('np-stock').value = p.stock;
  document.getElementById('np-live').checked = !!p.en_live;
}

function cancelEdit() {
  document.getElementById('np-edit-mode').value = '';
  ['np-id', 'np-name', 'np-price', 'np-img', 'np-sizes', 'np-stock'].forEach(k => { const el = document.getElementById(k); if (el) el.value = ''; });
  document.getElementById('np-live').checked = false;
}

async function deleteProduct(id) {
  if (!confirm('Supprimer cet article ?')) return;
  state.products = state.products.filter(p => p.id !== id);
  if (db) await db.from('produits').delete().eq('id', id);
  saveLocal();
  renderAll();
}

function renderAdmin(filter = null) {
  if (filter) state.orderFilter = filter;
  const prodList = document.getElementById('a-prods');
  if (prodList) {
    prodList.innerHTML = state.products.map(p => '<div class="row"><strong>' + p.nom + '</strong> (' + p.prix + ' €) <button class="btn" onclick="deleteProduct(\'' + p.id + '\')">🗑️</button></div>').join('');
  }
  const ordList = document.getElementById('a-orders');
  if (ordList) {
    ordList.innerHTML = state.orders.map(o => '<div class="box"><strong>' + o.id + '</strong> — ' + o.client_nom + ' (' + o.total + ' €) — ' + o.statut + '</div>').join('');
  }
}

function openLegal(type) {
  const modal = document.getElementById('legal-modal');
  const content = document.getElementById('legal-content');
  if (!modal || !content) return;
  content.innerHTML = '<h3>Informations Légales</h3><p>' + CONFIG.ENTREPRISE + '</p>';
  modal.style.display = 'block';
}

syncDatabase();

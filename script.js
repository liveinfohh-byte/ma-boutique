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
    { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', categorie: 'Robes', prix: 89.00, image: DEFAULT_IMG, tailles: 'S,M,L', stock: 12, en_live: true, description: 'Coupe fluide en satin de soie.' },
    { id: 'LIVE-102', nom: 'Pantalon Palazzo Émeraude', categorie: 'Pantalons', prix: 75.00, image: 'https://unsplash.com', tailles: 'S,M,L', stock: 2, en_live: true, description: 'Taille haute fluide et élégante.' },
    { id: 'COL-201', nom: 'Pull Maille Douce Cachemire', categorie: 'Pulls', prix: 65.00, image: 'https://unsplash.com', tailles: 'S,M,L,XL', stock: 8, en_live: false, description: 'Maille chaude et confortable.' },
    { id: 'COL-202', nom: 'Legging Gainant Sculptant', categorie: 'Leggings', prix: 39.00, image: 'https://unsplash.com', tailles: 'S,M,L', stock: 15, en_live: true, description: 'Maintien parfait et confort absolu.' },
    { id: 'LIVE-103', nom: 'Pochette Dorée Soirée', categorie: 'Accessoires', prix: 55.00, image: 'https://unsplash.com', tailles: 'Unique', stock: 5, en_live: true, description: 'Accessoire aux reflets dorés.' }
  ],
  codes: JSON.parse(localStorage.getItem('me_codes')) || [],
  promos: JSON.parse(localStorage.getItem('me_promos')) || [{ code: 'LIVE10', pct: 10 }],
  orders: JSON.parse(localStorage.getItem('me_orders')) || [],
  cart: JSON.parse(localStorage.getItem('me_cart')) || [],
  activePromo: null,
  currentCat: 'ALL',
  gridView: 'double',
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
  if (target) target.classList.add('active');
  window.scrollTo(0, 0);
}

function toggleCodeDrawer() {
  const drawer = document.getElementById('code-drawer');
  if (drawer) {
    drawer.classList.toggle('open');
    if (drawer.classList.contains('open')) document.getElementById('q-code')?.focus();
  }
}

function setCategory(cat, btn) {
  state.currentCat = cat;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderAll();
}

function setGridView(mode) {
  state.gridView = mode;
  const grid = document.getElementById('home-shop-grid');
  document.getElementById('v-double')?.classList.toggle('active', mode === 'double');
  document.getElementById('v-single')?.classList.toggle('active', mode === 'single');
  if (grid) grid.classList.toggle('single-col', mode === 'single');
}

function renderAll() {
  const bDate = document.getElementById('b-date');
  if (bDate) bDate.textContent = state.banner;

  let filtered = state.products;
  if (state.currentCat === 'LIVE') {
    filtered = state.products.filter(p => p.en_live);
  } else if (state.currentCat !== 'ALL') {
    filtered = state.products.filter(p => (p.categorie || '').toLowerCase() === state.currentCat.toLowerCase());
  }

  const grid = document.getElementById('home-shop-grid');
  if (grid) {
    grid.innerHTML = filtered.length ? filtered.map(cardHTML).join('') : '<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:20px">Aucun article dans cette catégorie.</p>';
  }
  updateCartUI();
  renderAdmin();
  renderClientOrders();
}

function cardHTML(p) {
  const img = p.image || DEFAULT_IMG;
  const badgeLive = p.en_live ? '<span class="badge-top">● LIVE</span>' : '';
  const badgeStock = p.stock > 0 && p.stock <= 3 ? '<span class="badge-stock">Plus que ' + p.stock + ' !</span>' : '';
  const btnTxt = p.stock > 0 ? 'Choisir la taille' : 'Épuisé';
  const dis = p.stock <= 0 ? 'disabled' : '';
  return '<div class="card" onclick="openProduct(\'' + p.id + '\')"><div class="card-img">' + badgeLive + badgeStock + '<img src="' + img + '"></div><div class="card-body"><div><div class="card-cat">' + (p.categorie || 'Collection') + '</div><div class="card-title">' + p.nom + '</div></div><div><div class="card-price">' + Number(p.prix).toFixed(2) + ' €</div><button class="btn-card-add" ' + dis + '>' + btnTxt + '</button></div></div></div>';
}

function openProduct(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  const sizes = (p.tailles || 'S,M,L').split(',').map(s => s.trim());
  const img = p.image || DEFAULT_IMG;
  const box = document.getElementById('prod-detail-box');
  if (box) {
    const opts = sizes.map(s => '<option value="' + s + '">' + s + '</option>').join('');
    box.innerHTML = '<img src="' + img + '" style="width:100%;max-height:400px;object-fit:cover;border-radius:8px;margin-bottom:12px"><span class="tag">' + (p.categorie || p.id) + '</span><h2 style="margin:8px 0">' + p.nom + '</h2><p style="font-size:20px;font-weight:800;margin-bottom:8px">' + Number(p.prix).toFixed(2) + ' €</p><p style="color:#555;font-size:14px;margin-bottom:14px">' + (p.description || '') + '</p><label style="font-size:12px;font-weight:700">Taille :</label><select id="sel-size" class="inp" style="margin-bottom:14px">' + opts + '</select><button class="btn btn-dark" style="width:100%" ' + (p.stock <= 0 ? 'disabled' : '') + ' onclick="addToCart(\'' + p.id + '\')">' + (p.stock > 0 ? 'Ajouter au panier' : 'Épuisé') + '</button>';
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
  if (!raw) return alert('Saisissez votre pseudo TikTok ou votre code privé.');

  const cleanPseudo = raw.startsWith('@') ? raw : '@' + raw;
  const userCodes = state.codes.filter(c => !c.utilise && (c.pseudo.toUpperCase() === raw || c.pseudo.toUpperCase() === cleanPseudo));
  if (userCodes.length > 0) {
    userCodes.forEach(c => addToCart(null, { id: c.code, nom: '[LIVE ' + c.pseudo + '] ' + c.produit_nom, prix: Number(c.prix), taille: c.taille, codeRef: c.code }));
    if (document.getElementById('o-name')) document.getElementById('o-name').value = userCodes[0].pseudo;
    toggleCodeDrawer();
    return alert(userCodes.length + ' article(s) ajouté(s) à votre panier !');
  }

  const liveCode = state.codes.find(c => c.code.toUpperCase() === raw && !c.utilise);
  if (liveCode) {
    addToCart(null, { id: liveCode.code, nom: '[LIVE ' + liveCode.pseudo + '] ' + liveCode.produit_nom, prix: Number(liveCode.prix), taille: liveCode.taille, codeRef: liveCode.code });
    toggleCodeDrawer();
    return alert('Code validé et ajouté au panier !');
  }

  const order = state.orders.find(o => o.id.toUpperCase() === raw);
  if (order) return alert('Commande ' + order.id + ' : ' + order.statut);
  alert('Aucune réservation trouvée pour : ' + raw);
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

  for (const item of state.cart) {
    const p = state.products.find(x => x.id === item.id);
    if (p && p.stock > 0) {
      p.stock -= 1;
      if (db) await db.from('produits').update({ stock: p.stock }).eq('id', p.id);
    }
    if (item.codeRef) {
      const c = state.codes.find(x => x.code === item.codeRef);
      if (c) c.utilise = true;
      if (db) await db.from('codes_live').update({ utilise: true }).eq('code', item.codeRef);
    }
  }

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
      alert('Photo chargée et optimisée !');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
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
  navigator.clipboard.writeText('Réservé ! Clique sur "J\'ai un code Live" et tape ' + txt.split(' ')[0]);
  alert('Message copié pour TikTok !');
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
  const categorie = document.getElementById('np-cat')?.value || 'Robes';
  const prix = parseFloat(document.getElementById('np-price').value.replace(',', '.'));
  const image = document.getElementById('np-img').value.trim() || DEFAULT_IMG;
  const tailles = document.getElementById('np-sizes').value.trim() || 'S,M,L';
  const stock = parseInt(document.getElementById('np-stock').value) || 0;
  const en_live = document.getElementById('np-live').checked;
  if (!nom || isNaN(prix)) return alert('Nom et prix obligatoires.');

  const prodObj = { id, nom, categorie, prix, image, tailles, stock, en_live, description: 'Création Maison Élégance.' };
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
  if (document.getElementById('np-cat')) document.getElementById('np-cat').value = p.categorie || 'Robes';
  document.getElementById('np-price').value = p.prix;
  document.getElementById('np-img').value = p.image || '';
  document.getElementById('np-sizes').value = p.tailles || 'S,M,L';
  document.getElementById('np-stock').value = p.stock;
  document.getElementById('np-live').checked = !!p.en_live;
}

function cancelEdit() {
  document.getElementById('np-edit-mode').value = '';
  ['np-id', 'np-name', 'np-price', 'np-img', 'np-sizes', 'np-stock'].forEach(k => {
    const el = document.getElementById(k);
    if (el) el.value = '';
  });
  document.getElementById('np-live').checked = false;
}

async function deleteProduct(id) {
  if (!confirm('Supprimer cet article ?')) return;
  state.products = state.products.filter(p => p.id !== id);
  if (db) await db.from('produits').delete().eq('id', id);
  saveLocal();
  renderAll();
}

async function advanceOrder(id, nextStatus) {
  const o = state.orders.find(x => x.id === id);
  if (!o) return;
  o.statut = nextStatus;
  if (db) await db.from('commandes').update({ statut: nextStatus }).eq('id', id);
  saveLocal();
  renderAll();
}

function sendWhatsApp(id) {
  const o = state.orders.find(x => x.id === id);
  if (!o || !o.client_tel) return alert('Aucun téléphone.');
  let tel = o.client_tel.replace(/[^0-9]/g, '');
  if (tel.startsWith('0')) tel = '33' + tel.slice(1);
  const url = 'https://wa.me' + tel + '?text=' + encodeURIComponent('Bonjour ' + o.client_nom + ', commande ' + o.id + ' : ' + o.statut);
  window.open(url, '_blank');
}

function exportCSV() {
  const rows = [['ID', 'Client', 'Telephone', 'Email', 'Adresse', 'Total', 'Statut']];
  state.orders.forEach(o => rows.push([o.id, o.client_nom, o.client_tel, o.client_email, o.adresse.replace(/,/g, ' '), o.total, o.statut]));
  const a = document.createElement('a');
  a.href = encodeURI('data:text/csv;charset=utf-8,' + rows.map(e => e.join(',')).join('\n'));
  a.download = 'commandes_maison_elegance.csv';
  a.click();
}

function renderAdmin() {
  const ca = state.orders.filter(o => o.statut !== 'En attente').reduce((s, o) => s + Number(o.total), 0);
  const clients = [...new Set(state.orders.map(o => o.client_email.toLowerCase()))];
  if (document.getElementById('k-ca')) document.getElementById('k-ca').textContent = ca.toFixed(2) + ' €';
  if (document.getElementById('k-ord')) document.getElementById('k-ord').textContent = state.orders.length;
  if (document.getElementById('k-cli')) document.getElementById('k-cli').textContent = clients.length;
  if (document.getElementById('k-cod')) document.getElementById('k-cod').textContent = state.codes.filter(c => !c.utilise).length;

  const cList = document.getElementById('a-codes-list');
  if (cList) {
    cList.innerHTML = '';
    state.codes.forEach(c => {
      const div = document.createElement('div');
      div.className = 'row';
      div.textContent = c.code + ' — ' + c.pseudo + ' (' + c.prix + ' €)';
      cList.appendChild(div);
    });
  }

  const prodList = document.getElementById('a-prods');
  if (prodList) {
    prodList.innerHTML = '';
    state.products.forEach(p => {
      const div = document.createElement('div');
      div.className = 'row';
      div.textContent = p.nom + ' [' + (p.categorie || '') + '] — ' + p.prix + ' € ';
      const btnDel = document.createElement('button');
      btnDel.className = 'btn';
      btnDel.textContent = 'Supprimer';
      btnDel.onclick = () => deleteProduct(p.id);
      div.appendChild(btnDel);
      prodList.appendChild(div);
    });
  }

  const ordList = document.getElementById('a-orders');
  if (ordList) {
    ordList.innerHTML = '';
    state.orders.forEach(o => {
      const div = document.createElement('div');
      div.className = 'box';
      div.textContent = o.id + ' — ' + o.client_nom + ' (' + o.total + ' €) [' + o.statut + ']';
      ordList.appendChild(div);
    });
  }

  const cliList = document.getElementById('a-clients');
  if (cliList) {
    cliList.innerHTML = '';
    state.orders.forEach(c => {
      const div = document.createElement('div');
      div.className = 'row';
      div.textContent = c.client_nom + ' — ' + c.client_email;
      cliList.appendChild(div);
    });
  }
}

function openLegal(type) {
  const modal = document.getElementById('legal-modal');
  const content = document.getElementById('legal-content');
  if (modal && content) {
    content.textContent = CONFIG.ENTREPRISE;
    modal.style.display = 'block';
  }
}

syncDatabase();

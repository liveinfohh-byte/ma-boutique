// ==========================================
// BLOC 1 : CONFIGURATION & AFFICHAGE BOUTIQUE
// ==========================================
const CONFIG = {
  SUPABASE_URL: 'VOTRE_PROJECT_URL_SUPABASE',
  SUPABASE_KEY: 'VOTRE_CLE_ANON_PUBLIC_SUPABASE',
  PAYPAL_URL: 'https://paypal.me',
  STRIPE_URL: 'https://stripe.com',
  ENTREPRISE: 'MAISON ÉLÉGANCE — SIRET : À COMPLÉTER — Adresse : À COMPLÉTER — Contact : live.infohh@gmail.com'
};

let db = null;
if (window.supabase && CONFIG.SUPABASE_URL.startsWith('http')) {
  db = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
}

let state = {
  banner: localStorage.getItem('me_banner') || 'Ce soir à 20h30',
  products: JSON.parse(localStorage.getItem('me_products')) || [
    { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', prix: 89.00, image: 'https://unsplash.com', tailles: 'S,M,L', stock: 12, en_live: true, description: 'Coupe fluide en satin de soie, idéale pour vos soirées.' },
    { id: 'LIVE-102', nom: 'Tailleur Émeraude Couture', prix: 129.00, image: 'https://unsplash.com', tailles: 'S,M,L', stock: 2, en_live: true, description: 'Ensemble veste cintrée et pantalon palazzo.' },
    { id: 'LIVE-103', nom: 'Pochette Dorée Soirée', prix: 55.00, image: 'https://unsplash.com', tailles: 'Unique', stock: 5, en_live: true, description: 'Accessoire indispensable aux reflets dorés.' },
    { id: 'COL-201', nom: 'Blouse Dentelle Dorée', prix: 65.00, image: 'https://unsplash.com', tailles: 'S,M,L,XL', stock: 15, en_live: false, description: 'Finitions brodées main et coupe élégante.' }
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
  } catch (e) { console.error('Mode hors-ligne actif', e); }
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
      alert('Photo chargée et optimisée avec succès !');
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
  const img = p.image || 'https://unsplash.com';
  return `
    <div class="trend-card" onclick="openProduct('${p.id}')">
      <img class="trend-avatar" src="${img}" alt="${p.nom}">
      <div class="trend-info">
        <span class="badge-live-red">● LIVE</span>
        <div class="trend-name">${p.nom}</div>
        <div class="trend-price">${Number(p.prix).toFixed(2)} €</div>
      </div>
      <img class="trend-thumb" src="${img}" alt="${p.nom}">
    </div>`;
}

function cardHTML(p) {
  const img = p.image || 'https://unsplash.com';
  return `
    <div class="card" onclick="openProduct('${p.id}')">
      <div class="card-img"><img src="${img}" alt="${p.nom}"></div>
      <div class="card-body">
        <div class="card-title">${p.nom}</div>
        <div class="card-price">${Number(p.prix).toFixed(2)} €</div>
        <button class="btn-card-add" ${p.stock <= 0 ? 'disabled' : ''}>
          ${p.stock > 0 ? 'Choisir la taille' : 'Épuisé'}
        </button>
      </div>
    </div>`;
}
// ==========================================
// BLOC 2 : FICHE PRODUIT, PANIER & COMMANDE
// ==========================================
function openProduct(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  const sizes = (p.tailles || 'S,M,L').split(',').map(s => s.trim());
  const img = p.image || 'https://unsplash.com';
  const box = document.getElementById('prod-detail-box');
  if (box) {
    box.innerHTML = `
      <div class="prod-detail">
        <img src="${img}" alt="${p.nom}">
        <div>
          <span class="tag">${p.id}</span>
          <h2 style="font-size:28px;margin:10px 0">${p.nom}</h2>
          <p style="font-size:22px;font-weight:700;color:var(--dark);margin-bottom:14px">${Number(p.prix).toFixed(2)} €</p>
          <p style="color:#555;margin-bottom:20px">${p.description || 'Pièce exclusive Maison Élégance.'}</p>
          <label style="font-weight:700;font-size:13px">Choisir votre taille :</label>
          <select id="sel-size" class="inp" style="margin-bottom:18px">
            ${sizes.map(s => `<option value="${s}">${s}</option>`).join('')}
          </select>
          <button class="btn btn-dark" style="width:100%;padding:14px" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToCart('${p.id}')">
            ${p.stock > 0 ? 'Ajouter au panier' : 'Article épuisé'}
          </button>
        </div>
      </div>`;
  }
  showPage('p-detail');
}

function addToCart(id, customItem = null) {
  if (customItem) {
    if (!state.cart.some(x => x.codeRef && x.codeRef === customItem.codeRef)) {
      state.cart.push(customItem);
    }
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
  if (!found) return alert('Code promo invalide ou expiré.');
  state.activePromo = found;
  updateCartUI();
  alert(`Code ${found.code} appliqué (-${found.pct}%) !`);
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
    return `<div class="row">
      <div><strong>${item.nom}</strong> <span class="tag">Taille ${item.taille}</span></div>
      <div><strong>${Number(item.prix).toFixed(2)} €</strong> <button class="btn" style="padding:4px 8px;margin-left:8px" onclick="removeFromCart(${i})">✕</button></div>
    </div>`;
  }).join('');

  let discount = state.activePromo ? (sub * state.activePromo.pct) / 100 : 0;
  const discRow = document.getElementById('cart-disc-row');
  if (discRow) {
    if (discount > 0) {
      discRow.style.display = 'block';
      document.getElementById('cart-disc').textContent = discount.toFixed(2);
    } else {
      discRow.style.display = 'none';
    }
  }

  const afterDisc = sub - discount;
  const baseShip = parseFloat(document.getElementById('ship-mode')?.value || '4.90');
  const ship = afterDisc >= 100 ? 0 : baseShip;
  const total = afterDisc + ship;

  if (document.getElementById('cart-sub')) document.getElementById('cart-sub').textContent = sub.toFixed(2);
  if (document.getElementById('cart-ship')) document.getElementById('cart-ship').textContent = ship === 0 ? '0.00 (Offert)' : ship.toFixed(2);
  totEl.textContent = total.toFixed(2);
}

function searchCode() {
  const raw = document.getElementById('q-code').value.trim().toUpperCase();
  if (!raw) return alert('Veuillez saisir votre pseudo TikTok, un code privé ou un suivi.');

  const prod = state.products.find(p => p.id.toUpperCase() === raw);
  if (prod) return openProduct(prod.id);

  const cleanPseudo = raw.startsWith('@') ? raw : '@' + raw;
  const userCodes = state.codes.filter(c => !c.utilise && (c.pseudo.toUpperCase() === raw || c.pseudo.toUpperCase() === cleanPseudo));
  if (userCodes.length > 0) {
    userCodes.forEach(c => {
      addToCart(null, { id: c.code, nom: `[LIVE ${c.pseudo}] ${c.produit_nom}`, prix: Number(c.prix), taille: c.taille, codeRef: c.code });
    });
    if (document.getElementById('o-name')) document.getElementById('o-name').value = userCodes[0].pseudo;
    return alert(`${userCodes.length} pièce(s) réservée(s) trouvée(s) pour ${userCodes[0].pseudo} et regroupée(s) dans votre panier !`);
  }

  const liveCode = state.codes.find(c => c.code.toUpperCase() === raw && !c.utilise);
  if (liveCode) {
    addToCart(null, { id: liveCode.code, nom: `[LIVE ${liveCode.pseudo}] ${liveCode.produit_nom}`, prix: Number(liveCode.prix), taille: liveCode.taille, codeRef: liveCode.code });
    return alert(`Code ${liveCode.code} validé pour ${liveCode.pseudo} !`);
  }

  const order = state.orders.find(o => o.id.toUpperCase() === raw);
  if (order) return alert(`Commande ${order.id} (${order.client_nom}) : Statut = ${order.statut}${order.suivi_colis ? ' | Colis : ' + order.suivi_colis : ''}`);
  alert('Aucun article, réservation Live ou suivi trouvé pour : ' + raw);
}

async function checkout() {
  if (!state.cart.length) return alert('Votre panier est vide.');
  const nom = document.getElementById('o-name').value.trim();
  const phone = document.getElementById('o-phone').value.trim();
  const mail = document.getElementById('o-mail').value.trim();
  const addr = document.getElementById('o-addr').value.trim();
  if (!nom || !phone || !mail || !addr) return alert('Merci de remplir tous les champs obligatoires.');

  const total = parseFloat(document.getElementById('cart-tot').textContent);
  const shipSelect = document.getElementById('ship-mode');
  const shipLabel = shipSelect && shipSelect.selectedOptions.length ? shipSelect.selectedOptions[0].text : 'Standard';
  const trackId = 'TIK-' + Math.floor(1000 + Math.random() * 9000);
  const newOrder = { id: trackId, client_nom: nom, client_tel: phone, client_email: mail, adresse: `[${shipLabel}] ${addr}`, articles: [...state.cart], total, statut: 'En attente', suivi_colis: '' };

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

  const payBox = document.getElementById('pay-box');
  if (payBox) {
    payBox.style.display = 'block';
    document.getElementById('pay-id').textContent = trackId;
    document.getElementById('pay-amt').textContent = total.toFixed(2) + ' €';
    const ppBtn = document.getElementById('btn-pp');
    const cbBtn = document.getElementById('btn-cb');
    if (ppBtn) {
      ppBtn.href = `${CONFIG.PAYPAL_URL}/${total.toFixed(2)}`;
      ppBtn.onclick = () => markOrderPaid(trackId);
    }
    if (cbBtn) {
      cbBtn.href = CONFIG.STRIPE_URL;
      cbBtn.onclick = () => markOrderPaid(trackId);
    }
  }
}

async function markOrderPaid(id) {
  const o = state.orders.find(x => x.id === id);
  if (o && o.statut === 'En attente') {
    o.statut = 'Paiement à vérifier';
    if (db) await db.from('commandes').update({ statut: 'Paiement à vérifier' }).eq('id', id);
    saveLocal();
    renderAll();
  }
}

function loginClient() {
  const mail = document.getElementById('c-mail').value.trim();
  if (!mail) return alert('Entrez votre e-mail.');
  state.clientMail = mail;
  localStorage.setItem('me_client', mail);
  renderClientOrders();
  alert('Espace client connecté !');
}

function renderClientOrders() {
  const box = document.getElementById('client-orders');
  if (!box) return;
  if (!state.clientMail) {
    box.innerHTML = '<p style="color:#666">Saisissez votre e-mail ci-dessus pour retrouver vos commandes.</p>';
    return;
  }
  const myOrders = state.orders.filter(o => o.client_email && o.client_email.toLowerCase() === state.clientMail.toLowerCase());
  if (!myOrders.length) {
    box.innerHTML = '<p>Aucune commande trouvée pour cet e-mail.</p>';
    return;
  }
  box.innerHTML = myOrders.map(o => `
    <div class="box" style="margin-bottom:10px;border:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between">
        <strong>Commande ${o.id}</strong>
        <span class="tag">${o.statut}</span>
      </div>
      <p style="font-size:13px;margin:6px 0">${Array.isArray(o.articles) ? o.articles.map(a => `${a.nom} (${a.taille})`).join(', ') : o.articles}</p>
      <div style="font-weight:700">Total : ${Number(o.total).toFixed(2)} €</div>
// ==========================================
// BLOC 3 : ADMINISTRATION & MENTIONS LÉGALES
// ==========================================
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
  if (!pseudo || !prod || isNaN(prix)) return alert('Remplissez pseudo, article et prix (chiffres uniquement).');

  const cleanPseudo = pseudo.startsWith('@') ? pseudo : '@' + pseudo;
  const code = `${cleanPseudo.replace(/[^A-Z0-9]/g, '')}-${Math.floor(100 + Math.random() * 899)}`;
  const newCode = { code, pseudo: cleanPseudo, produit_nom: prod, taille: size, prix, utilise: false };
  state.codes.unshift(newCode);
  if (db) await db.from('codes_live').insert([newCode]);
  saveLocal();
  renderAdmin();

  const resEl = document.getElementById('lc-result');
  if (resEl) resEl.textContent = `${code} (${prod} - Taille ${size} - ${prix.toFixed(2)} €)`;
}

function copyLiveCode() {
  const txt = document.getElementById('lc-result')?.textContent;
  if (!txt) return;
  const codeOnly = txt.split(' ')[0];
  navigator.clipboard.writeText(`Réservé pour vous ! Tapez votre pseudo ou le code ${codeOnly} sur notre boutique pour regrouper et valider votre panier.`);
  alert('Message copié pour le chat TikTok !');
}

function addPromoCode() {
  const code = document.getElementById('pr-code').value.trim().toUpperCase();
  const pct = parseFloat(document.getElementById('pr-pct').value);
  if (!code || isNaN(pct) || pct <= 0 || pct > 100) return alert('Code et pourcentage (1-100) obligatoires.');
  state.promos.push({ code, pct });
  document.getElementById('pr-code').value = '';
  document.getElementById('pr-pct').value = '';
  saveLocal();
  renderAdmin();
}

function deletePromoCode(code) {
  state.promos = state.promos.filter(p => p.code !== code);
  saveLocal();
  renderAdmin();
}

function editProduct(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  document.getElementById('np-edit-mode').value = p.id;
  document.getElementById('np-id').value = p.id;
  document.getElementById('np-id').disabled = true;
  document.getElementById('np-name').value = p.nom;
  document.getElementById('np-price').value = p.prix;
  document.getElementById('np-img').value = p.image || '';
  document.getElementById('np-sizes').value = p.tailles || 'S,M,L';
  document.getElementById('np-stock').value = p.stock;
  document.getElementById('np-live').checked = !!p.en_live;
  document.getElementById('prod-form-title').textContent = '✏️ Modifier : ' + p.nom;
  document.getElementById('btn-cancel-edit').style.display = 'inline-block';
  window.scrollTo(0, 0);
}

function cancelEdit() {
  document.getElementById('np-edit-mode').value = '';
  document.getElementById('np-id').disabled = false;
  ['np-id', 'np-name', 'np-price', 'np-img', 'np-sizes', 'np-stock'].forEach(k => {
    const el = document.getElementById(k);
    if (el) el.value = '';
  });
  if (document.getElementById('np-file')) document.getElementById('np-file').value = '';
  document.getElementById('np-live').checked = false;
  document.getElementById('prod-form-title').textContent = '➕ Ajouter / Modifier un Produit';
  document.getElementById('btn-cancel-edit').style.display = 'none';
}

async function saveProduct() {
  const editId = document.getElementById('np-edit-mode').value;
  const id = editId || document.getElementById('np-id').value.trim().toUpperCase() || 'ART-' + Math.floor(100 + Math.random() * 899);
  const nom = document.getElementById('np-name').value.trim();
  const prix = parseFloat(document.getElementById('np-price').value.replace(',', '.'));
  const image = document.getElementById('np-img').value.trim() || 'https://unsplash.com';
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
  let tracking = o.suivi_colis || '';
  if (nextStatus === 'Expédiée') {
    const inp = prompt('Entrez le numéro de suivi transporteur (Colissimo / Mondial Relay) :', tracking);
    if (inp === null) return;
    tracking = inp.trim();
  }
  o.statut = nextStatus;
  o.suivi_colis = tracking;
  if (db) await db.from('commandes').update({ statut: nextStatus, suivi_colis: tracking }).eq('id', id);
  saveLocal();
  renderAll();
}

function sendWhatsApp(id) {
  const o = state.orders.find(x => x.id === id);
  if (!o || !o.client_tel) return alert('Aucun numéro de téléphone enregistré pour cette commande.');
  let tel = o.client_tel.replace(/[^0-9]/g, '');
  if (tel.startsWith('0')) tel = '33' + tel.slice(1);
  const msg = encodeURIComponent(`Bonjour ${o.client_nom}, merci pour votre commande ${o.id} chez Maison Élégance ! Statut : ${o.statut}.${o.suivi_colis ? ' Votre numéro de suivi colis : ' + o.suivi_colis : ''}`);
  window.open(`https://wa.me{tel}?text=${msg}`, '_blank');
}

function printLiveLabel(codeStr) {
  const c = state.codes.find(x => x.code === codeStr);
  if (!c) return;
  const w = window.open('', '_blank', 'width=420,height=420');
  w.document.write(`<div style="font-family:sans-serif;text-align:center;padding:24px;border:2px dashed #000"><h2>MAISON ÉLÉGANCE</h2><p style="font-size:20px;font-weight:bold">${c.pseudo}</p><p>Code : <strong>${c.code}</strong></p><p>${c.produit_nom} — Taille ${c.taille}</p><p style="font-size:18px;font-weight:bold">${Number(c.prix).toFixed(2)} €</p></div>`);
  w.document.close();
  w.print();
}

function exportCSV() {
  const rows = [['ID', 'Client', 'Telephone', 'Email', 'Adresse', 'Total', 'Statut', 'Suivi']];
  state.orders.forEach(o => rows.push([o.id, o.client_nom, o.client_tel, o.client_email, o.adresse.replace(/,/g, ' '), o.total, o.statut, o.suivi_colis || '']));
  const csv = 'data:text/csv;charset=utf-8,' + rows.map(e => e.join(',')).join('\n');
  const a = document.createElement('a');
  a.href = encodeURI(csv);
  a.download = 'commandes_maison_elegance.csv';
  a.click();
}

function renderAdmin(filter = null) {
  if (filter) state.orderFilter = filter;
  const ca = state.orders.filter(o => o.statut !== 'En attente').reduce((s, o) => s + Number(o.total), 0);
  const clients = [...new Set(state.orders.map(o => o.client_email.toLowerCase()))];
  if (document.getElementById('k-ca')) document.getElementById('k-ca').textContent = ca.toFixed(2) + ' €';
  if (document.getElementById('k-ord')) document.getElementById('k-ord').textContent = state.orders.length;
  if (document.getElementById('k-cli')) document.getElementById('k-cli').textContent = clients.length;

  const cList = document.getElementById('a-codes-list');
  if (cList) {
    cList.innerHTML = state.codes.map(c => `<div class="row" style="font-size:13px"><div><strong>${c.code}</strong> — ${c.pseudo} (${c.produit_nom}, Taille ${c.taille}) — <strong>${Number(c.prix).toFixed(2)} €</strong></div><button class="btn" style="padding:4px 8px;font-size:12px" onclick="printLiveLabel('${c.code}')">🖨️ Étiquette</button></div>`).join('');
  }

  const pList = document.getElementById('a-promos');
  if (pList) {
    pList.innerHTML = state.promos.map(pr => `<div class="row" style="font-size:13px"><span>🎟️ <strong>${pr.code}</strong> (-${pr.pct}%)</span><button class="btn" style="padding:2px 8px" onclick="deletePromoCode('${pr.code}')">✕</button></div>`).join('');
  }

  const prodList = document.getElementById('a-prods');
  if (prodList) {
    prodList.innerHTML = state.products.map(p => `<div class="row" style="font-size:13px"><div><strong>${p.nom}</strong> <span class="tag">${p.id}</span> ${p.en_live ? '🔴 LIVE' : ''}<br><small>${Number(p.prix).toFixed(2)} € | Tailles : ${p.tailles} | Stock : ${p.stock}</small></div><div><button class="btn" onclick="editProduct('${p.id}')">✏️</button><button class="btn" onclick="deleteProduct('${p.id}')">🗑️</button></div></div>`).join('');
  }

  const ordList = document.getElementById('a-orders');
  if (ordList) {
    const filtered = state.orderFilter === 'ALL' ? state.orders : state.orders.filter(o => o.statut === state.orderFilter);
    ordList.innerHTML = filtered.length ? filtered.map(o => {
      const arts = Array.isArray(o.articles) ? o.articles.map(a => `${a.nom} (${a.taille})`).join(', ') : o.articles;

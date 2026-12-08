const CONFIG = {
  SUPABASE_URL: 'VOTRE_PROJECT_URL_SUPABASE',
  SUPABASE_KEY: 'VOTRE_CLE_ANON_PUBLIC_SUPABASE',
  PAYPAL_URL: 'https://paypal.com',
  STRIPE_URL: 'https://stripe.com',
  ENTREPRISE: 'MAISON ÉLÉGANCE — SIRET : À COMPLÉTER — Adresse : À COMPLÉTER — Contact : contact@maisonelegance.fr'
};

let db = null;
if (window.supabase && CONFIG.SUPABASE_URL.startsWith('http')) {
  db = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
}

let state = {
  banner: localStorage.getItem('me_banner') || 'Ce soir à 20h30',
  products: JSON.parse(localStorage.getItem('me_products')) || [
    { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', prix: 89.00, image: 'https://picsum.photos', tailles: 'S,M,L', stock: 12, en_live: true, description: 'Coupe fluide en satin de soie, idéale pour vos soirées.' },
    { id: 'LIVE-102', nom: 'Tailleur Émeraude Couture', prix: 129.00, image: 'https://picsum.photos', tailles: 'S,M,L', stock: 2, en_live: true, description: 'Ensemble veste cintrée et pantalon palazzo.' },
    { id: 'COL-201', nom: 'Blouse Dentelle Dorée', prix: 65.00, image: 'https://picsum.photos', tailles: 'S,M,L,XL', stock: 15, en_live: false, description: 'Finitions brodées main et coupe élégante.' }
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
  document.getElementById('b-date').textContent = state.banner;
  const liveGrid = document.getElementById('live-list');
  const shopGrid = document.getElementById('shop-grid');
  if (liveGrid) liveGrid.innerHTML = state.products.filter(p => p.en_live).map(cardHTML).join('');
  if (shopGrid) shopGrid.innerHTML = state.products.map(cardHTML).join('');
  updateCartUI();
  renderAdmin();
  renderClientOrders();
}

function cardHTML(p) {
  const lowStock = p.stock > 0 && p.stock <= 3;
  return `
    <div class="card" onclick="openProduct('${p.id}')">
      ${p.en_live ? '<span class="badge-live">● VU EN LIVE</span>' : ''}
      <div class="card-img"><img src="${p.image || 'https://picsum.photos'}" alt="${p.nom}"></div>
      <div style="padding:14px 12px 0">
        <span class="tag">${p.id}</span>
        <h3 style="font-size:18px;margin:8px 0 4px">${p.nom}</h3>
        <p style="font-weight:700;color:var(--rose);font-size:16px">${Number(p.prix).toFixed(2)} €</p>
        <p style="font-size:12px;color:${lowStock ? 'var(--rose)' : '#666'};font-weight:${lowStock ? '700' : '400'};margin-top:4px">
          ${p.stock <= 0 ? 'Épuisé' : (lowStock ? '🔥 Plus que ' + p.stock + ' en stock !' : 'En stock (' + p.stock + ')')}
        </p>
      </div>
    </div>`;
}
function openProduct(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  const sizes = (p.tailles || 'S,M,L').split(',').map(s => s.trim());
  document.getElementById('prod-detail-box').innerHTML = `
    <div class="prod-detail">
      <img src="${p.image || 'https://picsum.photos'}" alt="${p.nom}">
      <div>
        <span class="tag">${p.id}</span>
        <h2 style="font-size:30px;margin:10px 0">${p.nom}</h2>
        <p style="font-size:24px;font-weight:700;color:var(--rose);margin-bottom:14px">${Number(p.prix).toFixed(2)} €</p>
        <p style="color:#444;margin-bottom:20px">${p.description || 'Pièce exclusive Maison Élégance.'}</p>
        <label style="font-weight:700;font-size:13px">Choisir votre taille :</label>
        <select id="sel-size" class="inp" style="margin-bottom:18px">
          ${sizes.map(s => `<option value="${s}">${s}</option>`).join('')}
        </select>
        <button class="btn btn-dark" style="width:100%;padding:14px" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToCart('${p.id}')">
          ${p.stock > 0 ? 'Ajouter au panier' : 'Article épuisé'}
        </button>
      </div>
    </div>`;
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
  const totEl = document.getElementById('cart-tot');
  if (!list || !totEl) return;

  if (!state.cart.length) {
    list.innerHTML = '<p style="color:#777">Votre panier est vide.</p>';
    document.getElementById('cart-sub').textContent = '0.00';
    document.getElementById('cart-ship').textContent = '0.00';
    totEl.textContent = '0.00';
    return;
  }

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
  if (discount > 0) {
    discRow.style.display = 'block';
    document.getElementById('cart-disc').textContent = discount.toFixed(2);
  } else {
    discRow.style.display = 'none';
  }

  const afterDisc = sub - discount;
  const baseShip = parseFloat(document.getElementById('ship-mode')?.value || '4.90');
  const ship = afterDisc >= 100 ? 0 : baseShip;
  const total = afterDisc + ship;

  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  document.getElementById('cart-ship').textContent = ship === 0 ? '0.00 (Offert)' : ship.toFixed(2);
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
    document.getElementById('o-name').value = userCodes[0].pseudo;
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
  const shipLabel = document.getElementById('ship-mode').selectedOptions[0].text;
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
    ppBtn.href = `${CONFIG.PAYPAL_URL}/${total.toFixed(2)}`;
    cbBtn.href = CONFIG.STRIPE_URL;
    ppBtn.onclick = () => markOrderPaid(trackId);
    cbBtn.onclick = () => markOrderPaid(trackId);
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
}

function logoutClient() {
  state.clientMail = '';
  localStorage.removeItem('me_client');
  renderClientOrders();
}

function renderClientOrders() {
  const loginBox = document.getElementById('c-login');
  const dashBox = document.getElementById('c-dash');
  if (!loginBox || !dashBox) return;
  if (!state.clientMail) {
    loginBox.style.display = 'block';
    dashBox.style.display = 'none';
    return;
  }
  loginBox.style.display = 'none';
  dashBox.style.display = 'block';
  document.getElementById('c-user-mail').textContent = state.clientMail;
  const myOrders = state.orders.filter(o => o.client_email.toLowerCase() === state.clientMail.toLowerCase());
  document.getElementById('c-orders').innerHTML = myOrders.length
    ? myOrders.map(o => `<div class="row"><div><strong>${o.id}</strong> — ${Number(o.total).toFixed(2)} €${o.suivi_colis ? '<br><small>Suivi transporteur : <strong>' + o.suivi_colis + '</strong></small>' : ''}</div><span class="tag">${o.statut}</span></div>`).join('')
    : '<p style="color:#777">Aucune commande trouvée pour cet e-mail.</p>';
}

async function loginAdmin() {
  const email = document.getElementById('a-email').value.trim();
  const password = document.getElementById('a-pass').value;
  if (!email || !password) return alert('Entrez votre e-mail et votre mot de passe.');
  if (!db) return alert('Configurez vos clés Supabase dans CONFIG pour activer la connexion sécurisée.');

  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return alert('Accès refusé : ' + error.message);

  document.getElementById('a-login').style.display = 'none';
  document.getElementById('a-dash').style.display = 'block';
  await syncDatabase();
}

function openLegal(type) {
  const texts = {
    mentions: `<h3>Mentions Légales</h3><p><strong>Éditeur du site :</strong> ${CONFIG.ENTREPRISE}</p><p><strong>Hébergement :</strong> GitHub Pages (GitHub Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107, États-Unis).</p>`,
    cgv: `<h3>Conditions Générales de Vente (CGV)</h3><p><strong>1. Prix et Paiement :</strong> Les prix sont indiqués en euros TTC. La commande est expédiée après réception effective du règlement.</p><p><strong>2. Livraison :</strong> Expédition sous 24 à 72h ouvrées via Mondial Relay ou Colissimo (offerte dès 100 € d'achat).</p><p><strong>3. Droit de rétractation :</strong> Conformément à l'article L221-18 du Code de la consommation, vous disposez d'un délai légal de <strong>14 jours</strong> après réception pour retourner un article non porté avec ses étiquettes d'origine.</p>`,
    rgpd: `<h3>Politique de Confidentialité (RGPD)</h3><p>Les données collectées (nom, pseudo TikTok, téléphone, e-mail, adresse de livraison) sont strictement nécessaires au traitement et à l'expédition de votre commande. Elles ne sont jamais revendues. Conformément au RGPD, vous pouvez demander la suppression de vos données à tout moment par e-mail.</p>`
  };
  document.getElementById('legal-content').innerHTML = texts[type];
  document.getElementById('legal-modal').style.display = 'block';
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.adm-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.adm-tab').forEach(t => t.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  btn.classList.add('active');
}

function saveBanner() {
  const val = document.getElementById('a-banner-inp').value.trim();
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
  resEl.textContent = `${code} (${prod} - Taille ${size} - ${prix.toFixed(2)} €)`;
}

function copyLiveCode() {
  const txt = document.getElementById('lc-result').textContent;
  if (!txt) return;
  navigator.clipboard.writeText(`Réservé pour vous ! Tapez votre pseudo ou le code ${txt.split(' ')[0]} sur notre boutique pour regrouper et valider votre panier.`);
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
  ['np-id', 'np-name', 'np-price', 'np-img', 'np-sizes', 'np-stock'].forEach(k => document.getElementById(k).value = '');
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
  const image = document.getElementById('np-img').value.trim() || 'https://picsum.photos';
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
  w.document.write('<html><body style="font-family:sans-serif;text-align:center;border:3px solid #000;padding:20px;margin:10px">' +
    '<h3 style="margin:0;letter-spacing:2px">MAISON ÉLÉGANCE — LIVE</h3><hr>' +
    '<p style="font-size:16px;margin:8px 0">Cliente : <strong>' + c.pseudo + '</strong></p>' +
    '<div style="font-size:28px;font-weight:900;background:#000;color:#fff;padding:10px;margin:12px 0">' + c.code + '</div>' +
    '<p style="font-size:18px;margin:6px 0"><strong>' + c.produit_nom + '</strong></p>' +
    '<p style="font-size:16px">Taille : <strong>' + c.taille + '</strong> | Prix : <strong>' + Number(c.prix).toFixed(2) + ' €</strong></p>' +
    '<script>window.print();<\/script></body></html>');
  w.document.close();
}

function printShippingLabel(id) {
  const o = state.orders.find(x => x.id === id);
  if (!o) return;
  const itemsHtml = (o.articles || []).map(a => '<li>' + a.nom + ' (Taille ' + a.taille + ') — ' + Number(a.prix).toFixed(2) + ' €</li>').join('');
  const w = window.open('', '_blank', 'width=500,height=600');
  w.document.write('<html><body style="font-family:sans-serif;border:2px solid #000;padding:20px;margin:10px">' +
    '<div style="display:flex;justify-content:space-between;border-bottom:2px solid #000;padding-bottom:10px">' +
    '<strong>EXPÉDITEUR : MAISON ÉLÉGANCE</strong><strong>CMD : ' + o.id + '</strong></div>' +
    '<div style="margin:18px 0;padding:14px;border:2px dashed #000"><small>DESTINATAIRE :</small><br>' +
    '<strong style="font-size:18px">' + o.client_nom + '</strong><br>' +
    '<span style="font-size:15px">' + o.adresse + '</span><br>' +
    '<small>Tél : ' + (o.client_tel || 'Non renseigné') + ' | Email : ' + o.client_email + '</small></div>' +
    '<p><strong>Contenu du colis :</strong></p><ul>' + itemsHtml + '</ul>' +
    '<p style="border-top:1px solid #000;padding-top:10px">Statut : <strong>' + o.statut + '</strong> | Total : <strong>' + Number(o.total).toFixed(2) + ' €</strong></p>' +
    '<script>window.print();<\/script></body></html>');
  w.document.close();
}

function exportCSV() {
  let csv = 'Suivi;Client;Telephone;Email;Adresse;Total;Statut;Colis\n';
  state.orders.forEach(o => {
    csv += `"${o.id}";"${o.client_nom}";"${o.client_tel || ''}";"${o.client_email}";"${o.adresse}";"${o.total}";"${o.statut}";"${o.suivi_colis || ''}"\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'commandes-maison-elegance.csv';
  a.click();
}

function renderAdmin(filter = state.orderFilter) {
  state.orderFilter = filter;
  const ca = state.orders.reduce((s, o) => s + Number(o.total), 0);
  const clients = [...new Set(state.orders.map(o => o.client_email))];
  if (document.getElementById('k-ca')) document.getElementById('k-ca').textContent = ca.toFixed(2) + ' €';
  if (document.getElementById('k-ord')) document.getElementById('k-ord').textContent = state.orders.length;
  if (document.getElementById('k-cod')) document.getElementById('k-cod').textContent = state.codes.filter(c => !c.utilise).length;
  if (document.getElementById('k-cli')) document.getElementById('k-cli').textContent = clients.length;

  const aPromos = document.getElementById('a-promos');
  if (aPromos) {
    aPromos.innerHTML = state.promos.map(pr => `
      <div class="row">
        <div><span class="tag">${pr.code}</span> <strong>-${pr.pct}%</strong></div>
        <button class="btn btn-pink" onclick="deletePromoCode('${pr.code}')">Supprimer</button>
      </div>`).join('');
  }

  const codesList = document.getElementById('t-codes');
  if (codesList) {
    let box = document.getElementById('a-codes-list');
    if (!box) {
      box = document.createElement('div');
      box.id = 'a-codes-list';
      box.style.marginTop = '16px';
      codesList.appendChild(box);
    }
    box.innerHTML = state.codes.filter(c => !c.utilise).map(c => `
      <div class="row">
        <div><span class="tag">${c.code}</span> <strong>${c.pseudo}</strong> — ${c.produit_nom} (${c.taille})</div>
        <button class="btn" onclick="printLiveLabel('${c.code}')">🖨️ Étiquette Live</button>
      </div>`).join('');
  }

  const aProds = document.getElementById('a-prods');
  if (aProds) {
    aProds.innerHTML = state.products.map(p => `
      <div class="row">
        <div><span class="tag">${p.id}</span> <strong>${p.nom}</strong> (${Number(p.prix).toFixed(2)} € • Stock: ${p.stock})</div>
        <div style="display:flex;gap:6px">
          <button class="btn" onclick="editProduct('${p.id}')">✏️ Modifier</button>
          <button class="btn btn-pink" onclick="deleteProduct('${p.id}')">Supprimer</button>
        </div>
      </div>`).join('');
  }

  const aOrds = document.getElementById('a-orders');
  if (aOrds) {
    const filtered = filter === 'ALL' ? state.orders : state.orders.filter(o => o.statut === filter);
    aOrds.innerHTML = filtered.length ? filtered.map(o => `
      <div class="row">
        <div>
          <strong>${o.id}</strong> <span class="tag">${o.statut}</span> — ${o.client_nom} (${o.client_tel || 'Sans tél'})<br>
          <small>${o.adresse} • Total : <strong>${Number(o.total).toFixed(2)} €</strong>${o.suivi_colis ? ' • Suivi : ' + o.suivi_colis : ''}</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${(o.statut === 'En attente' || o.statut === 'Paiement à vérifier') ? `<button class="btn btn-dark" onclick="advanceOrder('${o.id}', 'Payée')">💳 Valider Paiement</button>` : ''}
          ${o.statut === 'Payée' ? `<button class="btn btn-dark" onclick="advanceOrder('${o.id}', 'En préparation')">📦 Préparer</button>` : ''}
          ${o.statut === 'En préparation' ? `<button class="btn btn-pink" onclick="advanceOrder('${o.id}', 'Expédiée')">🚚 Expédier</button>` : ''}
          <button class="btn" onclick="printShippingLabel('${o.id}')">🖨️ Étiquette Colis</button>
          <button class="btn" onclick="sendWhatsApp('${o.id}')">💬 WhatsApp</button>
        </div>
      </div>`).join('') : '<p style="color:#777">Aucune commande dans ce statut.</p>';
  }

  const aClis = document.getElementById('a-clients');
  if (aClis) {
    aClis.innerHTML = clients.map(mail => `<div class="row"><strong>${mail}</strong></div>`).join('');
  }
}

document.addEventListener('DOMContentLoaded', syncDatabase);

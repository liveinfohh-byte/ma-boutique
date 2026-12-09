const CONFIG = {
  ADMIN_PIN: '1234',
  PAYPAL_URL: 'https://paypal.com',
  STRIPE_URL: 'https://stripe.com',
  ENTREPRISE: 'MAISON ÉLÉGANCE — SIRET : À COMPLÉTER — Adresse : À COMPLÉTER — Contact : contact@maisonelegance.fr'
};

function makeSVG(bg, accent, label) {
  const svg = `<svg xmlns="http://w3.org" width="600" height="750" viewBox="0 0 600 750"><rect width="600" height="750" fill="${bg}"/><circle cx="300" cy="330" r="140" fill="${accent}" opacity="0.22"/><text x="300" y="370" font-family="Georgia,serif" font-size="30" fill="#161616" text-anchor="middle" letter-spacing="3">${label}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

const DEFAULT_HERO = makeSVG('#3b2d28', '#c8a96e', 'SHOWROOM LIVE');

let state = {
  banner: localStorage.getItem('me_banner') || 'Ce soir à 20h30',
  heroImg: localStorage.getItem('me_hero') || DEFAULT_HERO,
  products: JSON.parse(localStorage.getItem('me_products')) || [
    { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', prix: 89.00, image: makeSVG('#e8d5ce', '#9e4758', 'ROBE SATINÉE'), tailles: 'S,M,L', stock: 12, en_live: true, description: 'Coupe fluide en satin de soie, idéale pour vos soirées.' },
    { id: 'LIVE-102', nom: 'Tailleur Émeraude Couture', prix: 129.00, image: makeSVG('#d8e2dc', '#2d6a4f', 'TAILLEUR COUTURE'), tailles: 'S,M,L', stock: 2, en_live: true, description: 'Ensemble veste cintrée et pantalon palazzo.' },
    { id: 'COL-201', nom: 'Blouse Dentelle Dorée', prix: 65.00, image: makeSVG('#efe2d5', '#c8a96e', 'BLOUSE DENTELLE'), tailles: 'S,M,L,XL', stock: 15, en_live: false, description: 'Finitions brodées main et coupe élégante.' }
  ],
  codes: JSON.parse(localStorage.getItem('me_codes')) || [],
  promos: JSON.parse(localStorage.getItem('me_promos')) || [{ code: 'LIVE10', pct: 10 }],
  orders: JSON.parse(localStorage.getItem('me_orders')) || [],
  cart: JSON.parse(localStorage.getItem('me_cart')) || [],
  selectedSize: 'M',
  activePromo: null,
  history: ['p-live'],
  clientMail: localStorage.getItem('me_client') || '',
  orderFilter: 'ALL'
};

let logoTapCount = 0;
let logoTapTimer = null;
function handleLogoTap() {
  logoTapCount++;
  clearTimeout(logoTapTimer);
  if (logoTapCount >= 5) {
    logoTapCount = 0;
    showPage('p-admin');
    return;
  }
  logoTapTimer = setTimeout(() => {
    logoTapCount = 0;
    showPage('p-live');
  }, 450);
}

function saveLocal() {
  localStorage.setItem('me_banner', state.banner);
  localStorage.setItem('me_hero', state.heroImg);
  localStorage.setItem('me_products', JSON.stringify(state.products));
  localStorage.setItem('me_codes', JSON.stringify(state.codes));
  localStorage.setItem('me_promos', JSON.stringify(state.promos));
  localStorage.setItem('me_orders', JSON.stringify(state.orders));
  localStorage.setItem('me_cart', JSON.stringify(state.cart));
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

function compressPhoto(input, targetInputId = 'np-img') {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxW = 650;
      const scale = maxW / img.width;
      canvas.width = maxW;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const target = document.getElementById(targetInputId);
      if (target) target.value = canvas.toDataURL('image/jpeg', 0.78);
      alert('Photo chargée avec succès !');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function renderAll() {
  const bDate = document.getElementById('b-date');
  if (bDate) bDate.textContent = state.banner;
  const hero = document.getElementById('hero-banner');
  if (hero) {
    hero.style.backgroundImage = `linear-gradient(rgba(22, 22, 22, 0.42), rgba(22, 22, 22, 0.72)), url('${state.heroImg}')`;
  }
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
      <div class="card-img"><img src="${p.image || DEFAULT_HERO}" alt="${p.nom}"></div>
      <div style="padding:14px 12px 0">
        <span class="tag">${p.id}</span>
        <h3 style="font-size:18px;margin:8px 0 4px">${p.nom}</h3>
        <p style="font-weight:700;color:var(--rose);font-size:16px">${Number(p.prix).toFixed(2)} €</p>
        <p style="font-size:12px;color:${lowStock ? 'var(--rose)' : '#555'};font-weight:${lowStock ? '700' : '400'};margin-top:4px">
          ${p.stock <= 0 ? 'Épuisé' : (lowStock ? '🔥 Plus que ' + p.stock + ' en stock !' : 'En stock (' + p.stock + ')')}
        </p>
      </div>
    </div>`;
}

function selectSize(size, btn) {
  state.selectedSize = size;
  document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function openProduct(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  const sizes = (p.tailles || 'S,M,L').split(',').map(s => s.trim());
  state.selectedSize = sizes[0] || 'M';
  document.getElementById('prod-detail-box').innerHTML = `
    <div class="prod-detail">
      <img src="${p.image || DEFAULT_HERO}" alt="${p.nom}">
      <div>
        <span class="tag">${p.id}</span>
        <h2 style="font-size:30px;margin:10px 0">${p.nom}</h2>
        <p style="font-size:24px;font-weight:700;color:var(--rose);margin-bottom:14px">${Number(p.prix).toFixed(2)} €</p>
        <p style="color:#333;margin-bottom:20px">${p.description || 'Pièce exclusive Maison Élégance.'}</p>
        <label style="font-weight:700;font-size:13px">Choisir votre taille :</label>
        <div class="size-group">
          ${sizes.map((s, idx) => `<button type="button" class="size-btn ${idx === 0 ? 'active' : ''}" onclick="selectSize('${s}', this)">${s}</button>`).join('')}
        </div>
        <button class="btn" style="width:100%;padding:14px" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToCart('${p.id}')">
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
    const size = state.selectedSize || 'M';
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
    list.innerHTML = '<p style="color:#555">Votre panier est vide.</p>';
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

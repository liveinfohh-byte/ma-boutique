const PIN_ADMIN = '1234';
const PAYPAL_URL = 'https://paypal.com';
const STRIPE_URL = 'https://stripe.com';
const HERO_DEF = '';

const DEFAULT_PRODS = [
  { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', prix: 89, image: '', tailles: 'S,M,L', stock: 12, en_live: true, desc: 'Coupe fluide en satin de soie.' },
  { id: 'LIVE-102', nom: 'Tailleur Émeraude Couture', prix: 129, image: '', tailles: 'S,M,L', stock: 2, en_live: true, desc: 'Ensemble veste cintrée et pantalon.' },
  { id: 'COL-201', nom: 'Blouse Dentelle Dorée', prix: 65, image: '', tailles: 'S,M,L,XL', stock: 15, en_live: false, desc: 'Finitions brodées main.' }
];

function safeLoad(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(fallback) && (!Array.isArray(parsed) || parsed.length === 0)) return fallback;
    return parsed;
  } catch (e) {
    return fallback;
  }
}

let st = {
  banner: localStorage.getItem('me_b') || 'Ce soir à 20h30',
  heroTitle: localStorage.getItem('me_ht') || "L'Élégance en Direct",
  hero: localStorage.getItem('me_h') || '',
  prods: safeLoad('me_p', DEFAULT_PRODS),
  codes: safeLoad('me_c', new Array()),
  promos: safeLoad('me_pr', [{ code: 'LIVE10', pct: 10 }]),
  orders: safeLoad('me_o', new Array()),
  cart: safeLoad('me_ca', new Array()),
  size: 'M',
  promo: null,
  hist: ['p-live'],
  mail: localStorage.getItem('me_m') || '',
  lastLabel: null
};

let taps = 0, tapT = null;
function handleLogoTap() {
  taps++;
  clearTimeout(tapT);
  if (taps >= 5) { taps = 0; showPage('p-admin'); return; }
  tapT = setTimeout(() => { taps = 0; showPage('p-live'); }, 450);
}

function save() {
  try {
    localStorage.setItem('me_b', st.banner);
    localStorage.setItem('me_ht', st.heroTitle);
    localStorage.setItem('me_h', st.hero);
    localStorage.setItem('me_p', JSON.stringify(st.prods));
    localStorage.setItem('me_c', JSON.stringify(st.codes));
    localStorage.setItem('me_pr', JSON.stringify(st.promos));
    localStorage.setItem('me_o', JSON.stringify(st.orders));
    localStorage.setItem('me_ca', JSON.stringify(st.cart));
  } catch (e) {
    alert('Mémoire pleine : utilisez un lien URL ou une photo plus légère.');
  }
}

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) { el.classList.add('active'); st.hist.push(id); }
  window.scrollTo(0, 0);
}

function goBack() {
  st.hist.pop();
  showPage(st.hist.pop() || 'p-live');
}

function compressPhoto(inp, targetId) {
  const f = inp.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = 700;
      c.height = im.height * (700 / im.width);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const target = document.getElementById(targetId || 'np-img');
      if (target) target.value = c.toDataURL('image/jpeg', 0.7);
      alert('Photo chargée ! Cliquez sur Enregistrer.');
    };
    im.src = e.target.result;
  };
  r.readAsDataURL(f);
}

function renderAll() {
  const bd = document.getElementById('b-date');
  if (bd) bd.textContent = st.banner;
  const ht = document.getElementById('hero-title-display');
  if (ht) ht.textContent = st.heroTitle;
  const hb = document.getElementById('hero-banner');
  if (hb && st.hero) {
    hb.style.backgroundImage = 'linear-gradient(rgba(22,22,22,0.45),rgba(22,22,22,0.75)),url("' + st.hero + '")';
  }
  const ll = document.getElementById('live-list');
  const sg = document.getElementById('shop-grid');
  if (ll) ll.innerHTML = st.prods.filter(p => p.en_live).map(cardHTML).join('');
  if (sg) sg.innerHTML = st.prods.map(cardHTML).join('');

  const admBanner = document.getElementById('adm-banner-txt');
  const admTitle = document.getElementById('adm-hero-title');
  const admImg = document.getElementById('adm-hero-img');
  if (admBanner) admBanner.value = st.banner;
  if (admTitle) admTitle.value = st.heroTitle;
  if (admImg) admImg.value = st.hero;

  updateCartUI();
  renderAdmin();
  renderClientOrders();
}

function cardHTML(p) {
  const low = p.stock > 0 && p.stock <= 3;
  const imgTag = p.image ? '<img src="' + p.image + '">' : '<div style="height:240px;background:#e6d1cb;display:flex;align-items:center;justify-content:center;color:#555;font-size:12px">Photo à ajouter</div>';
  return '<div class="card" onclick="openProduct(\'' + p.id + '\')">' +
    (p.en_live ? '<span class="badge-live">● VU EN LIVE</span>' : '') +
    '<div class="card-img">' + imgTag + '</div>' +
    '<div style="padding:14px 12px 0"><span class="tag">' + p.id + '</span>' +
    '<h3 style="font-size:18px;margin:8px 0 4px">' + p.nom + '</h3>' +
    '<p style="font-weight:700;color:var(--rose);font-size:16px">' + Number(p.prix).toFixed(2) + ' €</p>' +
    '<p style="font-size:12px;color:' + (low ? 'var(--rose)' : '#555') + ';margin-top:4px">' +
    (p.stock <= 0 ? 'Épuisé' : (low ? '🔥 Plus que ' + p.stock + ' !' : 'En stock (' + p.stock + ')')) + '</p></div></div>';
}

function selectSize(s, btn) {
  st.size = s;
  document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function openProduct(id) {
  const p = st.prods.find(x => x.id === id);
  if (!p) return;
  const sz = (p.tailles || 'S,M,L').split(',').map(s => s.trim());
  st.size = sz[0] || 'M';
  const btns = sz.map((s, i) => '<button type="button" class="size-btn ' + (i === 0 ? 'active' : '') + '" onclick="selectSize(\'' + s + '\',this)">' + s + '</button>').join('');
  const imgTag = p.image ? '<img src="' + p.image + '">' : '<div style="height:300px;background:#e6d1cb;border-radius:8px;display:flex;align-items:center;justify-content:center">Photo à ajouter</div>';
  document.getElementById('prod-detail-box').innerHTML =
    '<div class="prod-detail">' + imgTag + '<div>' +
    '<span class="tag">' + p.id + '</span><h2 style="font-size:28px;margin:10px 0">' + p.nom + '</h2>' +
    '<p style="font-size:22px;font-weight:700;color:var(--rose);margin-bottom:12px">' + Number(p.prix).toFixed(2) + ' €</p>' +
    '<p style="margin-bottom:18px">' + (p.desc || 'Création Maison Élégance.') + '</p>' +
    '<label style="font-weight:700;font-size:13px">Taille :</label><div class="size-group">' + btns + '</div>' +
    '<button class="btn" style="width:100%;padding:14px" ' + (p.stock <= 0 ? 'disabled' : '') + ' onclick="addToCart(\'' + p.id + '\')">' +
    (p.stock > 0 ? 'Ajouter au panier' : 'Épuisé') + '</button></div></div>';
  showPage('p-detail');
}
function addToCart(id, custom) {
  if (custom) {
    if (!st.cart.some(x => x.codeRef === custom.codeRef)) st.cart.push(custom);
  } else {
    const p = st.prods.find(x => x.id === id);
    if (!p || p.stock <= 0) return alert('Indisponible');
    st.cart.push({ id: p.id, nom: p.nom, prix: Number(p.prix), taille: st.size });
  }
  save();
  updateCartUI();
  showPage('p-cart');
}

function removeFromCart(i) {
  st.cart.splice(i, 1);
  save();
  updateCartUI();
}

function applyPromo() {
  const c = document.getElementById('promo-inp').value.trim().toUpperCase();
  const f = st.promos.find(p => p.code === c);
  if (!f) return alert('Code invalide.');
  st.promo = f;
  updateCartUI();
  alert('Code ' + f.code + ' appliqué (-' + f.pct + '%)');
}

function updateCartUI() {
  const cnt = document.getElementById('c-cnt');
  if (cnt) cnt.textContent = st.cart.length;
  const list = document.getElementById('cart-items');
  if (!list) return;
  if (!st.cart.length) {
    list.innerHTML = '<p>Votre panier est vide.</p>';
    document.getElementById('cart-sub').textContent = '0.00';
    document.getElementById('cart-ship').textContent = '0.00';
    document.getElementById('cart-tot').textContent = '0.00';
    return;
  }
  let sub = 0;
  list.innerHTML = st.cart.map((it, i) => {
    sub += Number(it.prix);
    return '<div class="row"><div><strong>' + it.nom + '</strong> <span class="tag">' + it.taille + '</span></div><div><strong>' + Number(it.prix).toFixed(2) + ' €</strong> <button class="btn" style="padding:4px 8px" onclick="removeFromCart(' + i + ')">✕</button></div></div>';
  }).join('');
  const disc = st.promo ? (sub * st.promo.pct) / 100 : 0;
  document.getElementById('cart-disc-row').style.display = disc > 0 ? 'block' : 'none';
  if (disc > 0) document.getElementById('cart-disc').textContent = disc.toFixed(2);
  const after = sub - disc;
  const ship = after >= 100 ? 0 : parseFloat(document.getElementById('ship-mode').value || '4.90');
  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  document.getElementById('cart-ship').textContent = ship === 0 ? '0.00 (Offert)' : ship.toFixed(2);
  document.getElementById('cart-tot').textContent = (after + ship).toFixed(2);
}

function checkout() {
  if (!st.cart.length) return alert('Panier vide.');
  const nom = document.getElementById('o-name').value.trim();
  const tel = document.getElementById('o-phone').value.trim();
  const mail = document.getElementById('o-mail').value.trim();
  const addr = document.getElementById('o-addr').value.trim();
  if (!nom || !tel || !mail || !addr) return alert('Remplissez tous les champs.');
  const tot = parseFloat(document.getElementById('cart-tot').textContent);
  const ord = {
    id: 'TIK-' + Math.floor(1000 + Math.random() * 9000),
    date: new Date().toLocaleDateString('fr-FR'),
    nom, tel, mail, addr,
    items: [...st.cart],
    total: tot.toFixed(2),
    statut: 'Payée'
  };
  st.orders.push(ord);
  st.cart.forEach(it => {
    if (it.codeRef) {
      const c = st.codes.find(x => x.code === it.codeRef);
      if (c) c.utilise = true;
    }
  });
  st.cart = new Array();
  st.promo = null;
  save();
  updateCartUI();
  renderAdmin();
  document.getElementById('pay-id').textContent = ord.id;
  document.getElementById('pay-amt').textContent = ord.total + ' €';
  document.getElementById('btn-pp').href = PAYPAL_URL;
  document.getElementById('btn-cb').href = STRIPE_URL;
  document.getElementById('pay-box').style.display = 'block';
}

function loginClient() {
  const m = document.getElementById('c-mail').value.trim().toLowerCase();
  if (!m) return alert('Entrez votre e-mail.');
  st.mail = m;
  localStorage.setItem('me_m', m);
  renderClientOrders();
}

function logoutClient() {
  st.mail = '';
  localStorage.removeItem('me_m');
  renderClientOrders();
}

function renderClientOrders() {
  const logBox = document.getElementById('c-login');
  const dashBox = document.getElementById('c-dash');
  if (!logBox || !dashBox) return;
  if (!st.mail) {
    logBox.style.display = 'block';
    dashBox.style.display = 'none';
    return;
  }
  logBox.style.display = 'none';
  dashBox.style.display = 'block';
  document.getElementById('c-user-mail').textContent = st.mail;
  const myOrders = st.orders.filter(o => o.mail.toLowerCase() === st.mail);
  document.getElementById('c-orders').innerHTML = myOrders.length
    ? myOrders.map(o => '<div class="row"><div><strong>' + o.id + '</strong> (' + o.date + ')<br><small>' + o.statut + '</small></div><strong>' + o.total + ' €</strong></div>').join('')
    : '<p>Aucune commande trouvée.</p>';
}

function loginAdmin() {
  const p = document.getElementById('a-pass').value.trim();
  if (p !== PIN_ADMIN) return alert('Code PIN incorrect.');
  document.getElementById('a-login').style.display = 'none';
  document.getElementById('a-dash').style.display = 'block';
  renderAdmin();
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.adm-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.adm-tab').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  btn.classList.add('active');
}

function saveAppearance() {
  const bTxt = document.getElementById('adm-banner-txt').value.trim();
  const hTitle = document.getElementById('adm-hero-title').value.trim();
  const hImg = document.getElementById('adm-hero-img').value.trim();
  if (bTxt) st.banner = bTxt;
  if (hTitle) st.heroTitle = hTitle;
  st.hero = hImg;
  save();
  renderAll();
  alert('Apparence mise à jour !');
}

function generateLiveCode() {
  let pseudo = document.getElementById('lc-pseudo').value.trim();
  const prod = document.getElementById('lc-prod').value.trim();
  const size = document.getElementById('lc-size').value.trim() || 'Unique';
  const price = parseFloat(document.getElementById('lc-price').value);
  if (!pseudo || !prod || isNaN(price)) return alert('Remplissez pseudo, article et prix.');
  if (!pseudo.startsWith('@')) pseudo = '@' + pseudo;
  const cleanName = pseudo.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'LIVE';
  const code = cleanName + '-' + Math.floor(100 + Math.random() * 900);
  const item = { code, pseudo, produit_nom: prod, taille: size, prix: price, utilise: false };
  st.codes.push(item);
  st.lastLabel = item;
  save();
  document.getElementById('lc-result').textContent = code;
  renderAdmin();
  printLiveLabel();
}

function copyLiveCode() {
  const code = document.getElementById('lc-result').textContent;
  if (!code || code === '—') return alert('Générez d’abord un code.');
  navigator.clipboard.writeText(code).then(() => alert('Code copié : ' + code));
}

function printLiveLabel() {
  if (!st.lastLabel) return alert('Aucune étiquette à imprimer.');
  const l = st.lastLabel;
  const w = window.open('', '_blank', 'width=350,height=300');
  w.document.write('<div style="font-family:sans-serif;text-align:center;padding:20px;border:2px solid #000"><h2>MAISON ÉLÉGANCE</h2><p style="font-size:18px;font-weight:bold">' + l.pseudo + '</p><p>' + l.produit_nom + ' (' + l.taille + ')</p><h1 style="letter-spacing:2px">' + l.code + '</h1><p style="font-size:18px;font-weight:bold">' + l.prix.toFixed(2) + ' €</p></div>');
  w.print();
}

function addPromoCode() {
  const c = document.getElementById('pr-code').value.trim().toUpperCase();
  const pct = parseFloat(document.getElementById('pr-pct').value);
  if (!c || isNaN(pct)) return alert('Entrez un code et un pourcentage.');
  st.promos.push({ code: c, pct });
  save();
  alert('Code promo ' + c + ' créé !');
}

function editProduct(id) {
  const p = st.prods.find(x => x.id === id);
  if (!p) return;
  document.getElementById('np-id').value = p.id;
  document.getElementById('np-name').value = p.nom;
  document.getElementById('np-price').value = p.prix;
  document.getElementById('np-img').value = p.image || '';
  document.getElementById('np-sizes').value = p.tailles || 'S,M,L';
  document.getElementById('np-stock').value = p.stock;
  document.getElementById('np-live').checked = !!p.en_live;
  document.getElementById('t-prods').scrollIntoView({ behavior: 'smooth' });
}

function saveProduct() {
  const id = document.getElementById('np-id').value.trim() || 'ART-' + Math.floor(100 + Math.random() * 900);
  const nom = document.getElementById('np-name').value.trim();
  const prix = parseFloat(document.getElementById('np-price').value);
  const image = document.getElementById('np-img').value.trim();
  const tailles = document.getElementById('np-sizes').value.trim() || 'S,M,L';
  const stock = parseInt(document.getElementById('np-stock').value);
  const finalStock = isNaN(stock) ? 5 : stock;
  const en_live = document.getElementById('np-live').checked;

  if (!nom || isNaN(prix)) return alert('Nom et prix obligatoires.');

  const idx = st.prods.findIndex(p => p.id === id);
  if (idx > -1) {
    st.prods[idx] = { ...st.prods[idx], id, nom, prix, image, tailles, stock: finalStock, en_live };
    alert('Article modifié !');
  } else {
    st.prods.unshift({ id, nom, prix, image, tailles, stock: finalStock, en_live });
    alert('Produit ajouté !');
  }

  document.getElementById('np-id').value = '';
  document.getElementById('np-name').value = '';
  document.getElementById('np-price').value = '';
  document.getElementById('np-img').value = '';
  document.getElementById('np-sizes').value = '';
  document.getElementById('np-stock').value = '';
  document.getElementById('np-live').checked = false;

  save();
  renderAll();
}

function deleteProduct(id) {
  if (!confirm('Supprimer cet article ?')) return;
  st.prods = st.prods.filter(p => p.id !== id);
  save();
  renderAll();
}

function renderAdmin() {
  const kCa = document.getElementById('k-ca');
  if (!kCa) return;
  const ca = st.orders.reduce((s, o) => s + parseFloat(o.total || 0), 0);
  kCa.textContent = ca.toFixed(2) + ' €';
  document.getElementById('k-ord').textContent = st.orders.length;

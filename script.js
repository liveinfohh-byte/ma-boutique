const PAYPAL_URL = 'https://paypal.com';
const STRIPE_URL = 'https://stripe.com';
const HERO_DEF = 'https://unsplash.com';

const DEFAULT_PRODS = [
  { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', prix: 89, image: 'https://unsplash.com', tailles: 'S,M,L', stock: 12, en_live: true, desc: 'Coupe fluide en satin de soie.' },
  { id: 'LIVE-102', nom: 'Tailleur Émeraude Couture', prix: 129, image: 'https://unsplash.com', tailles: 'S,M,L', stock: 2, en_live: true, desc: 'Ensemble veste cintrée et pantalon.' },
  { id: 'COL-201', nom: 'Blouse Dentelle Dorée', prix: 65, image: 'https://unsplash.com', tailles: 'S,M,L,XL', stock: 15, en_live: false, desc: 'Finitions brodées main.' }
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
  pin: localStorage.getItem('me_pin') || '1234',
  banner: localStorage.getItem('me_b') || 'Ce soir à 20h30',
  heroTitle: localStorage.getItem('me_ht') || "L'Élégance en Direct",
  hero: localStorage.getItem('me_h') || HERO_DEF,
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
    localStorage.setItem('me_pin', st.pin);
    localStorage.setItem('me_b', st.banner);
    localStorage.setItem('me_ht', st.heroTitle);
    localStorage.setItem('me_h', st.hero);
    localStorage.setItem('me_p', JSON.stringify(st.prods));
    localStorage.setItem('me_c', JSON.stringify(st.codes));
    localStorage.setItem('me_pr', JSON.stringify(st.promos));
    localStorage.setItem('me_o', JSON.stringify(st.orders));
    localStorage.setItem('me_ca', JSON.stringify(st.cart));
  } catch (e) {
    alert('Mémoire pleine : utilisez un lien URL ou une image plus légère.');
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

function showToast(msg) {
  let t = document.getElementById('toast-box');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast-box';
    t.className = 'toast-notif';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

function compressPhoto(inp, targetId) {
  const f = inp.files;
  if (!f || !f[0]) return;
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
  r.readAsDataURL(f[0]);
}
function renderAll() {
  const bd = document.getElementById('b-date');
  if (bd) bd.textContent = st.banner;

  const ht = document.getElementById('hero-title-display');
  if (ht) ht.textContent = st.heroTitle;

  const hb = document.getElementById('hero-banner');
  if (hb) hb.style.backgroundImage = 'linear-gradient(rgba(22,22,22,0.45),rgba(22,22,22,0.75)),url("' + st.hero + '")';

  const ll = document.getElementById('live-list');
  const sg = document.getElementById('shop-grid');
  if (ll) {
    ll.innerHTML = '';
    st.prods.filter(p => p.en_live).forEach(p => ll.appendChild(createCardEl(p)));
  }
  if (sg) {
    sg.innerHTML = '';
    st.prods.forEach(p => sg.appendChild(createCardEl(p)));
  }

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

function createCardEl(p) {
  const low = p.stock > 0 && p.stock <= 3;
  const card = document.createElement('div');
  card.className = 'card';
  card.onclick = () => openProduct(p.id);

  if (p.en_live) {
    const badge = document.createElement('span');
    badge.className = 'badge-live';
    badge.textContent = '● VU EN LIVE';
    card.appendChild(badge);
  }

  const imgWrap = document.createElement('div');
  imgWrap.className = 'card-img';
  const img = document.createElement('img');
  img.src = p.image || HERO_DEF;
  img.onerror = () => { img.src = HERO_DEF; };
  imgWrap.appendChild(img);

  const body = document.createElement('div');
  body.style.padding = '14px 12px 0';

  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = p.id;

  const title = document.createElement('h3');
  title.style.cssText = 'font-size:18px;margin:8px 0 4px';
  title.textContent = p.nom;

  const price = document.createElement('p');
  price.style.cssText = 'font-weight:700;color:var(--rose);font-size:16px';
  price.textContent = Number(p.prix).toFixed(2) + ' €';

  const stockEl = document.createElement('p');
  stockEl.style.cssText = 'font-size:12px;margin-top:4px;color:' + (low ? 'var(--rose)' : '#555');
  stockEl.textContent = p.stock <= 0 ? 'Épuisé' : (low ? '🔥 Plus que ' + p.stock + ' !' : 'En stock (' + p.stock + ')');

  body.append(tag, title, price, stockEl);
  card.append(imgWrap, body);
  return card;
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

  const box = document.getElementById('prod-detail-box');
  box.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.className = 'prod-detail';

  const img = document.createElement('img');
  img.src = p.image || HERO_DEF;
  img.onerror = () => { img.src = HERO_DEF; };

  const info = document.createElement('div');
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = p.id;

  const h2 = document.createElement('h2');
  h2.style.cssText = 'font-size:28px;margin:10px 0';
  h2.textContent = p.nom;

  const pr = document.createElement('p');
  pr.style.cssText = 'font-size:22px;font-weight:700;color:var(--rose);margin-bottom:12px';
  pr.textContent = Number(p.prix).toFixed(2) + ' €';

  const desc = document.createElement('p');
  desc.style.marginBottom = '18px';
  desc.textContent = p.desc || 'Création DISCOUNT LIVE.';

  const lbl = document.createElement('label');
  lbl.style.cssText = 'font-weight:700;font-size:13px';
  lbl.textContent = 'Taille :';

  const sg = document.createElement('div');
  sg.className = 'size-group';
  sz.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'size-btn ' + (i === 0 ? 'active' : '');
    b.textContent = s;
    b.onclick = () => selectSize(s, b);
    sg.appendChild(b);
  });

  const addBtn = document.createElement('button');
  addBtn.className = 'btn';
  addBtn.style.cssText = 'width:100%;padding:14px';
  addBtn.disabled = p.stock <= 0;
  addBtn.textContent = p.stock > 0 ? 'Ajouter au panier' : 'Épuisé';
  addBtn.onclick = () => addToCart(p.id);

  info.append(tag, h2, pr, desc, lbl, sg, addBtn);
  wrap.append(img, info);
  box.appendChild(wrap);
  showPage('p-detail');
}
function addToCart(id, custom) {
  if (custom) {
    if (!st.cart.some(x => x.codeRef === custom.codeRef)) {
      st.cart.push(custom);
      showToast('✓ Article Live ajouté au panier !');
    }
  } else {
    const p = st.prods.find(x => x.id === id);
    if (!p || p.stock <= 0) return alert('Article épuisé.');
    const inCartCount = st.cart.filter(x => x.id === id).length;
    if (inCartCount >= p.stock) {
      return alert('Stock maximum atteint (' + p.stock + ' disponible(s)).');
    }
    st.cart.push({ id: p.id, nom: p.nom, prix: Number(p.prix), taille: st.size });
    showToast('✓ ' + p.nom + ' (' + st.size + ') ajouté !');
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
  showToast('✓ Code ' + f.code + ' appliqué (-' + f.pct + '%)');
}

function updateCartUI() {
  const cnt = document.getElementById('c-cnt');
  if (cnt) cnt.textContent = st.cart.length;
  const list = document.getElementById('cart-items');
  if (!list) return;
  if (!st.cart.length) {
    list.textContent = 'Votre panier est vide.';
    document.getElementById('cart-sub').textContent = '0.00';
    document.getElementById('cart-ship').textContent = '0.00';
    document.getElementById('cart-tot').textContent = '0.00';
    return;
  }
  let sub = 0;
  list.innerHTML = '';
  st.cart.forEach((it, i) => {
    sub += Number(it.prix);
    const r = document.createElement('div');
    r.className = 'row';
    const d1 = document.createElement('div');
    const b1 = document.createElement('strong');
    b1.textContent = it.nom + ' ';
    const sp = document.createElement('span');
    sp.className = 'tag';
    sp.textContent = it.taille;
    d1.append(b1, sp);
    const d2 = document.createElement('div');
    const b2 = document.createElement('strong');
    b2.textContent = Number(it.prix).toFixed(2) + ' € ';
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.style.padding = '4px 8px';
    btn.textContent = '✕';
    btn.onclick = () => removeFromCart(i);
    d2.append(b2, btn);
    r.append(d1, d2);
    list.appendChild(r);
  });
  const disc = st.promo ? (sub * st.promo.pct) / 100 : 0;
  document.getElementById('cart-disc-row').style.display = disc > 0 ? 'block' : 'none';
  if (disc > 0) document.getElementById('cart-disc').textContent = disc.toFixed(2);
  const after = sub - disc;
  const ship = after >= 100 ? 0 : parseFloat(document.getElementById('ship-mode').value || '4.90');
  document.getElementById('cart-sub').textContent = sub.toFixed(2);
  document.getElementById('cart-ship').textContent = ship === 0 ? '0.00 (Offert)' : ship.toFixed(2);
  document.getElementById('cart-tot').textContent = (after + ship).toFixed(2);
}

function searchCodeFromPage() {
  const val = document.getElementById('q-code-page').value.trim();
  if (!val) return alert('Entrez votre pseudo TikTok ou votre code Live.');
  document.getElementById('q-code').value = val;
  searchCode();
}

function searchCode() {
  const q = document.getElementById('q-code').value.trim().toUpperCase();
  const resBox = document.getElementById('search-result-box');
  if (!q) return alert('Entrez un pseudo, un code Live ou un numéro de suivi.');
  resBox.style.display = 'none';

  const pr = st.prods.find(p => p.id.toUpperCase() === q);
  if (pr) return openProduct(pr.id);

  const ps = q.startsWith('@') ? q : '@' + q;
  const uc = st.codes.filter(c => !c.utilise && (c.pseudo.toUpperCase() === q || c.pseudo.toUpperCase() === ps));
  if (uc.length) {
    uc.forEach(c => addToCart(null, { id: c.code, nom: '[LIVE ' + c.pseudo + '] ' + c.produit_nom, prix: Number(c.prix), taille: c.taille, codeRef: c.code }));
    document.getElementById('o-name').value = uc[0].pseudo;
    return showToast('✓ ' + uc.length + ' article(s) récupéré(s) pour ' + uc[0].pseudo);
  }

  const lc = st.codes.find(c => c.code.toUpperCase() === q && !c.utilise);
  if (lc) {
    addToCart(null, { id: lc.code, nom: '[LIVE ' + lc.pseudo + '] ' + lc.produit_nom, prix: Number(lc.prix), taille: lc.taille, codeRef: lc.code });
    document.getElementById('o-name').value = lc.pseudo;
    return showToast('✓ Code ' + lc.code + ' ajouté !');
  }

  const ord = st.orders.find(o => o.id.toUpperCase() === q || (o.suivi_colis && o.suivi_colis.toUpperCase() === q));
  if (ord) {
    showPage('p-live');
    resBox.style.display = 'block';
    resBox.innerHTML = '';
    const p = document.createElement('p');
    const b = document.createElement('strong');
    b.textContent = 'Commande ' + ord.id;
    const sp = document.createElement('span');
    sp.className = 'tag';
    sp.textContent = ord.statut;
    p.append(b, ' — Statut : ', sp);
    resBox.appendChild(p);
    if (ord.suivi_colis) {
      const a = document.createElement('a');
      a.href = 'https://laposte.fr' + encodeURIComponent(ord.suivi_colis);
      a.target = '_blank';
      a.className = 'btn';
      a.style.marginTop = '8px';
      a.textContent = 'Suivre mon Colissimo (' + ord.suivi_colis + ')';
      resBox.appendChild(a);
    }
    return;
  }

  alert('Aucun article, code Live ou colis trouvé pour : ' + q);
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
    statut: 'Payée',
    suivi_colis: ''
  };
  st.orders.push(ord);
  st.cart.forEach(it => {
    if (it.codeRef) {
      const c = st.codes.find(x => x.code === it.codeRef);
      if (c) c.utilise = true;
    } else {
      const p = st.prods.find(x => x.id === it.id);
      if (p && p.stock > 0) p.stock -= 1;
    }
  });
  st.cart = new Array();
  st.promo = null;
  save();
  renderAll();
  document.getElementById('pay-id').textContent = ord.id;
  document.getElementById('pay-amt').textContent = ord.total + ' €';
  document.getElementById('btn-pp').href = PAYPAL_URL;
  document.getElementById('btn-cb').href = STRIPE_URL;
  document.getElementById('pay-box').style.display = 'block';
  showToast('✓ Commande ' + ord.id + ' validée !');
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
  const cList = document.getElementById('c-orders');
  cList.innerHTML = '';
  if (!myOrders.length) {
    cList.textContent = 'Aucune commande trouvée pour cet e-mail.';
    return;
  }
  myOrders.forEach(o => {
    const r = document.createElement('div');
    r.className = 'row';
    r.style.flexDirection = 'column';
    r.style.alignItems = 'flex-start';

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;width:100%';
    const b = document.createElement('strong');
    b.textContent = o.id + ' (' + o.date + ')';
    const p = document.createElement('strong');
    p.textContent = o.total + ' €';
    top.append(b, p);

    const stLine = document.createElement('small');
    stLine.textContent = 'Statut : ' + o.statut;
    r.append(top, stLine);

    if (o.suivi_colis) {
      const link = document.createElement('a');
      link.href = 'https://laposte.fr' + encodeURIComponent(o.suivi_colis);
      link.target = '_blank';
      link.className = 'btn';
      link.style.marginTop = '6px';
      link.textContent = '📦 Suivre Colissimo : ' + o.suivi_colis;
      r.appendChild(link);
    }
    cList.appendChild(r);
  });
}

function loginAdmin() {
  const p = document.getElementById('a-pass').value.trim();
  if (p !== st.pin) return alert('Code PIN incorrect.');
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
  const newPin = document.getElementById('adm-new-pin').value.trim();

  if (bTxt) st.banner = bTxt;
  if (hTitle) st.heroTitle = hTitle;
  if (hImg) st.hero = hImg;
  if (newPin && newPin.length >= 4) {
    st.pin = newPin;
    document.getElementById('adm-new-pin').value = '';
  }

  save();
  renderAll();
  showToast('✓ Apparence enregistrée !');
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
  navigator.clipboard.writeText(code).then(() => showToast('✓ Code copié : ' + code));
}

function printLiveLabel() {
  if (!st.lastLabel) return alert('Aucune étiquette à imprimer.');
  const l = st.lastLabel;
  const w = window.open('', '_blank', 'width=350,height=300');
  const box = w.document.createElement('div');
  box.style.cssText = 'font-family:sans-serif;text-align:center;padding:20px;border:2px solid #000';
  const h2 = w.document.createElement('h2');
  h2.textContent = 'DISCOUNT LIVE';
  const p1 = w.document.createElement('p');
  p1.style.fontWeight = 'bold';
  p1.textContent = l.pseudo;
  const p2 = w.document.createElement('p');
  p2.textContent = l.produit_nom + ' (' + l.taille + ')';
  const h1 = w.document.createElement('h1');
  h1.textContent = l.code;
  const p3 = w.document.createElement('p');
  p3.style.fontWeight = 'bold';
  p3.textContent = l.prix.toFixed(2) + ' €';
  box.append(h2, p1, p2, h1, p3);
  w.document.body.appendChild(box);
  w.print();
}

function addPromoCode() {
  const c = document.getElementById('pr-code').value.trim().toUpperCase();
  const pct = parseFloat(document.getElementById('pr-pct').value);
  if (!c || isNaN(pct)) return alert('Entrez un code et un pourcentage.');
  st.promos.push({ code: c, pct });
  save();
  showToast('✓ Code promo ' + c + ' créé !');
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
  const image = document.getElementById('np-img').value.trim() || HERO_DEF;
  const tailles = document.getElementById('np-sizes').value.trim() || 'S,M,L';
  const stock = parseInt(document.getElementById('np-stock').value);
  const finalStock = isNaN(stock) ? 5 : stock;
  const en_live = document.getElementById('np-live').checked;
  if (!nom || isNaN(prix)) return alert('Nom et prix obligatoires.');
  const idx = st.prods.findIndex(p => p.id === id);
  if (idx > -1) {
    st.prods[idx] = { ...st.prods[idx], id, nom, prix, image, tailles, stock: finalStock, en_live };
    showToast('✓ Article modifié !');
  } else {
    st.prods.unshift({ id, nom, prix, image, tailles, stock: finalStock, en_live });
    showToast('✓ Produit ajouté !');
  }
  ['np-id', 'np-name', 'np-price', 'np-img', 'np-sizes', 'np-stock'].forEach(k => document.getElementById(k).value = '');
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

function updateOrderShipping(id, suivi, statut) {
  const o = st.orders.find(x => x.id === id);
  if (!o) return;
  o.suivi_colis = suivi.trim();
  o.statut = statut;
  save();
  renderAll();
  showToast('✓ Commande ' + id + ' mise à jour !');
}

function renderAdmin() {
  const kCa = document.getElementById('k-ca');
  if (!kCa) return;
  const ca = st.orders.reduce((s, o) => s + parseFloat(o.total || 0), 0);
  kCa.textContent = ca.toFixed(2) + ' €';
  document.getElementById('k-ord').textContent = st.orders.length;
  document.getElementById('k-cod').textContent = st.codes.length;
  document.getElementById('k-cli').textContent = new Set(st.orders.map(o => o.mail)).size;

  const ap = document.getElementById('a-prods');
  if (ap) {
    ap.innerHTML = '';
    st.prods.forEach(p => {
      const r = document.createElement('div');
      r.className = 'row';
      const info = document.createElement('div');
      const b = document.createElement('strong');
      b.textContent = p.nom;
      const sm = document.createElement('small');
      sm.style.display = 'block';
      sm.textContent = Number(p.prix).toFixed(2) + ' € • Stock : ' + p.stock;
      info.append(b, sm);

      const btns = document.createElement('div');
      btns.style.cssText = 'display:flex;gap:6px';
      const bMod = document.createElement('button');
      bMod.className = 'btn';
      bMod.style.padding = '6px 10px';
      bMod.textContent = 'Modif';
      bMod.onclick = () => editProduct(p.id);

      const bDel = document.createElement('button');
      bDel.className = 'btn';
      bDel.style.cssText = 'padding:6px 10px;background:var(--rose);border-color:var(--rose)';
      bDel.textContent = 'Suppr';
      bDel.onclick = () => deleteProduct(p.id);

      btns.append(bMod, bDel);
      r.append(info, btns);
      ap.appendChild(r);
    });
  }

  const ao = document.getElementById('a-orders');
  if (ao) {
    ao.innerHTML = '';
    if (!st.orders.length) {
      ao.textContent = 'Aucune commande pour le moment.';
    } else {
      st.orders.forEach(o => {
        const card = document.createElement('div');
        card.style.cssText = 'padding:12px 0;border-bottom:1px solid var(--border)';

        const top = document.createElement('div');
        const bId = document.createElement('strong');
        bId.textContent = o.id;
        const bId = document.createElement('strong');
        bId.textContent = o.id + ' — ' + o.nom + ' (' + o.total + ' €)';
        const smInfo = document.createElement('small');
        smInfo.style.display = 'block';
        smInfo.textContent = o.date + ' • ' + o.tel + ' • ' + o.mail + ' • ' + o.addr;
        top.append(bId, smInfo);

        const ctrl = document.createElement('div');
        ctrl.style.cssText = 'display:flex;gap:6px;margin-top:8px;flex-wrap:wrap';

        const inpTrack = document.createElement('input');
        inpTrack.placeholder = 'N° suivi Colissimo';
        inpTrack.value = o.suivi_colis || '';
        inpTrack.style.flex = '1';

        const selStat = document.createElement('select');
        ['Payée', 'En préparation', 'Expédiée', 'Livrée'].forEach(s => {
          const opt = document.createElement('option');
          opt.value = s;
          opt.textContent = s;
          if (o.statut === s) opt.selected = true;
          selStat.appendChild(opt);
        });

        const btnUpd = document.createElement('button');
        btnUpd.className = 'btn';
        btnUpd.textContent = 'OK';
        btnUpd.onclick = () => updateOrderShipping(o.id, inpTrack.value, selStat.value);

        ctrl.append(inpTrack, selStat, btnUpd);
        card.append(top, ctrl);
        ao.appendChild(card);
      });
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderAll();
});

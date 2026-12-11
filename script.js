const PIN_ADMIN = '1234';
const PAYPAL_URL = 'https://paypal.com';
const STRIPE_URL = 'https://stripe.com';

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
  } catch (e) { return fallback; }
}

let st = {
  banner: localStorage.getItem('me_b') || 'Ce soir à 20h30',
  heroTitle: localStorage.getItem('me_ht') || "L'Élégance en Direct",
  hero: localStorage.getItem('me_h') || '',
  prods: safeLoad('me_p', DEFAULT_PRODS),
  codes: safeLoad('me_c', []),
  promos: safeLoad('me_pr', [{ code: 'LIVE10', pct: 10 }]),
  orders: safeLoad('me_o', []),
  cart: safeLoad('me_ca', []),
  size: 'M', promo: null, hist: ['p-live'], mail: localStorage.getItem('me_m') || '', lastLabel: null
};

let taps = 0, tapT = null;
function handleLogoTap() {
  taps++; clearTimeout(tapT);
  if (taps >= 5) { taps = 0; showPage('p-admin'); return; }
  tapT = setTimeout(() => { taps = 0; showPage('p-live'); }, 450);
}

function save() {
  try {
    localStorage.setItem('me_b', st.banner); localStorage.setItem('me_ht', st.heroTitle);
    localStorage.setItem('me_h', st.hero); localStorage.setItem('me_p', JSON.stringify(st.prods));
    localStorage.setItem('me_c', JSON.stringify(st.codes)); localStorage.setItem('me_pr', JSON.stringify(st.promos));
    localStorage.setItem('me_o', JSON.stringify(st.orders)); localStorage.setItem('me_ca', JSON.stringify(st.cart));
  } catch (e) { alert('Mémoire pleine : utilisez une photo plus légère.'); }
}

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) { el.classList.add('active'); st.hist.push(id); }
  window.scrollTo(0, 0);
}

function goBack() { st.hist.pop(); showPage(st.hist.pop() || 'p-live'); }

function compressPhoto(inp, targetId) {
  const f = inp.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = 700; c.height = im.height * (700 / im.width);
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
  const bd = document.getElementById('b-date'); if (bd) bd.textContent = st.banner;
  const ht = document.getElementById('hero-title-display'); if (ht) ht.textContent = st.heroTitle;
  const hb = document.getElementById('hero-banner');
  if (hb) hb.style.backgroundImage = st.hero ? 'linear-gradient(rgba(22,22,22,0.45),rgba(22,22,22,0.75)),url("' + st.hero + '")' : '';
  const ll = document.getElementById('live-list'), sg = document.getElementById('shop-grid');
  if (ll) { ll.innerHTML = ''; st.prods.filter(p => p.en_live).forEach(p => ll.appendChild(createCard(p))); }
  if (sg) { sg.innerHTML = ''; st.prods.forEach(p => sg.appendChild(createCard(p))); }
  if (document.getElementById('adm-banner-txt')) document.getElementById('adm-banner-txt').value = st.banner;
  if (document.getElementById('adm-hero-title')) document.getElementById('adm-hero-title').value = st.heroTitle;
  if (document.getElementById('adm-hero-img')) document.getElementById('adm-hero-img').value = st.hero;
  updateCartUI(); renderAdmin(); renderClientOrders();
}

function createCard(p) {
  const low = p.stock > 0 && p.stock <= 3;
  const card = document.createElement('div'); card.className = 'card'; card.onclick = () => openProduct(p.id);
  if (p.en_live) { const b = document.createElement('span'); b.className = 'badge-live'; b.textContent = '● VU EN LIVE'; card.appendChild(b); }
  const imgWrap = document.createElement('div'); imgWrap.className = 'card-img';
  if (p.image) { const img = document.createElement('img'); img.src = p.image; imgWrap.appendChild(img); }
  else { const ph = document.createElement('div'); ph.style.cssText = 'height:220px;background:#e6d1cb;display:flex;align-items:center;justify-content:center;color:#555;font-size:12px'; ph.textContent = 'Photo à ajouter'; imgWrap.appendChild(ph); }
  card.appendChild(imgWrap);
  const body = document.createElement('div'); body.style.padding = '14px 12px 0';
  const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = p.id;
  const title = document.createElement('h3'); title.style.cssText = 'font-size:18px;margin:8px 0 4px'; title.textContent = p.nom;
  const price = document.createElement('p'); price.style.cssText = 'font-weight:700;color:var(--rose);font-size:16px'; price.textContent = Number(p.prix).toFixed(2) + ' €';
  const stock = document.createElement('p'); stock.style.cssText = 'font-size:12px;margin-top:4px;color:' + (low ? 'var(--rose)' : '#555');
  stock.textContent = p.stock <= 0 ? 'Épuisé' : (low ? '🔥 Plus que ' + p.stock + ' !' : 'En stock (' + p.stock + ')');
  body.append(tag, title, price, stock); card.appendChild(body);
  return card;
}

function selectSize(s, btn) {
  st.size = s;
  document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function openProduct(id) {
  const p = st.prods.find(x => x.id === id); if (!p) return;
  const sz = (p.tailles || 'S,M,L').split(',').map(s => s.trim()); st.size = sz[0] || 'M';
  const box = document.getElementById('prod-detail-box'); box.innerHTML = '';
  const wrap = document.createElement('div'); wrap.className = 'prod-detail';
  if (p.image) { const img = document.createElement('img'); img.src = p.image; wrap.appendChild(img); }
  else { const ph = document.createElement('div'); ph.style.cssText = 'height:280px;background:#e6d1cb;border-radius:8px;display:flex;align-items:center;justify-content:center'; ph.textContent = 'Photo à ajouter'; wrap.appendChild(ph); }
  const info = document.createElement('div');
  const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = p.id;
  const h2 = document.createElement('h2'); h2.style.cssText = 'font-size:28px;margin:10px 0'; h2.textContent = p.nom;
  const pr = document.createElement('p'); pr.style.cssText = 'font-size:22px;font-weight:700;color:var(--rose);margin-bottom:12px'; pr.textContent = Number(p.prix).toFixed(2) + ' €';
  const desc = document.createElement('p'); desc.style.marginBottom = '18px'; desc.textContent = p.desc || 'Création DISCOUNT LIVE.';
  const lbl = document.createElement('label'); lbl.style.cssText = 'font-weight:700;font-size:13px'; lbl.textContent = 'Taille :';
  const sg = document.createElement('div'); sg.className = 'size-group';
  sz.forEach((s, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'size-btn' + (i === 0 ? ' active' : '');
    b.textContent = s; b.onclick = () => selectSize(s, b); sg.appendChild(b);
  });
  const addBtn = document.createElement('button'); addBtn.className = 'btn'; addBtn.style.cssText = 'width:100%;padding:14px';
  addBtn.disabled = p.stock <= 0; addBtn.textContent = p.stock > 0 ? 'Ajouter au panier' : 'Épuisé'; addBtn.onclick = () => addToCart(p.id);
  info.append(tag, h2, pr, desc, lbl, sg, addBtn); wrap.appendChild(info); box.appendChild(wrap);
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
  save(); updateCartUI(); showPage('p-cart');
}

function removeFromCart(i) { st.cart.splice(i, 1); save(); updateCartUI(); }

function applyPromo() {
  const c = document.getElementById('promo-inp').value.trim().toUpperCase();
  const f = st.promos.find(p => p.code === c);
  if (!f) return alert('Code invalide.');
  st.promo = f; updateCartUI(); alert('Code ' + f.code + ' appliqué (-' + f.pct + '%)');
}

function updateCartUI() {
  const cnt = document.getElementById('c-cnt'); if (cnt) cnt.textContent = st.cart.length;
  const list = document.getElementById('cart-items'); if (!list) return;
  if (!st.cart.length) {
    list.textContent = 'Votre panier est vide.';
    document.getElementById('cart-sub').textContent = '0.00';
    document.getElementById('cart-ship').textContent = '0.00';
    document.getElementById('cart-tot').textContent = '0.00';
    return;
  }
  let sub = 0; list.innerHTML = '';
  st.cart.forEach((it, i) => {
    sub += Number(it.prix);
    const r = document.createElement('div'); r.className = 'row';
    const d1 = document.createElement('div');
    const b1 = document.createElement('strong'); b1.textContent = it.nom + ' ';
    const sp = document.createElement('span'); sp.className = 'tag'; sp.textContent = it.taille;
    d1.append(b1, sp);
    const d2 = document.createElement('div');
    const b2 = document.createElement('strong'); b2.textContent = Number(it.prix).toFixed(2) + ' € ';
    const btn = document.createElement('button'); btn.className = 'btn'; btn.style.padding = '4px 8px'; btn.textContent = '✕'; btn.onclick = () => removeFromCart(i);
    d2.append(b2, btn); r.append(d1, d2); list.appendChild(r);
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

function checkout() {
  if (!st.cart.length) return alert('Panier vide.');
  const nom = document.getElementById('o-name').value.trim(), tel = document.getElementById('o-phone').value.trim();
  const mail = document.getElementById('o-mail').value.trim(), addr = document.getElementById('o-addr').value.trim();
  if (!nom || !tel || !mail || !addr) return alert('Remplissez tous les champs.');
  const tot = parseFloat(document.getElementById('cart-tot').textContent);
  const ord = { id: 'TIK-' + Math.floor(1000 + Math.random() * 9000), date: new Date().toLocaleDateString('fr-FR'), nom, tel, mail, addr, items: [...st.cart], total: tot.toFixed(2), statut: 'Payée' };
  st.orders.push(ord);
  st.cart.forEach(it => { if (it.codeRef) { const c = st.codes.find(x => x.code === it.codeRef); if (c) c.utilise = true; } });
  st.cart = new Array(); st.promo = null; save(); updateCartUI(); renderAdmin();
  document.getElementById('pay-id').textContent = ord.id;
  document.getElementById('pay-amt').textContent = ord.total + ' €';
  document.getElementById('btn-pp').href = PAYPAL_URL; document.getElementById('btn-cb').href = STRIPE_URL;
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
  const cList = document.getElementById('c-orders');
  cList.innerHTML = '';
  if (!myOrders.length) {
    cList.textContent = 'Aucune commande trouvée.';
    return;
  }
  myOrders.forEach(o => {
    const r = document.createElement('div');
    r.className = 'row';
    const d = document.createElement('div');
    const b = document.createElement('strong');
    b.textContent = o.id;
    const sm = document.createElement('small');
    sm.textContent = ' (' + o.date + ') — ' + o.statut;
    d.append(b, sm);
    const p = document.createElement('strong');
    p.textContent = o.total + ' €';
    r.append(d, p);
    cList.appendChild(r);
  });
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
  if (hImg) st.hero = hImg;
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
  const box = w.document.createElement('div');
  box.style.cssText = 'font-family:sans-serif;text-align:center;padding:20px;border:2px solid #000';
  const h2 = w.document.createElement('h2'); h2.textContent = 'MAISON ÉLÉGANCE';
  const p1 = w.document.createElement('p'); p1.style.fontWeight = 'bold'; p1.textContent = l.pseudo;
  const p2 = w.document.createElement('p'); p2.textContent = l.produit_nom + ' (' + l.taille + ')';
  const h1 = w.document.createElement('h1'); h1.textContent = l.code;
  const p3 = w.document.createElement('p'); p3.style.fontWeight = 'bold'; p3.textContent = l.prix.toFixed(2) + ' €';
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
  const image = document.getElementById('np-img').value.trim() || HERO_DEF;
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
        const r = document.createElement('div');
        r.className = 'row';
        const d = document.createElement('div');
        const b = document.createElement('strong');
        b.textContent = o.id + ' — ' + o.nom;
        const sm = document.createElement('small');
        sm.style.display = 'block';
        sm.textContent = o.addr + ' • ' + o.statut;
        d.append(b, sm);
        const tot = document.createElement('strong');
        tot.textContent = o.total + ' €';
        r.append(d, tot);
        ao.appendChild(r);
      });
    }
  }
}

window.addEventListener('DOMContentLoaded', renderAll);

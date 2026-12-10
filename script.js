const PIN_ADMIN = '1234';
const PAYPAL_URL = 'https://paypal.com';
const STRIPE_URL = 'https://stripe.com';

function imgCard(bg, c, txt) {
  const s = '<svg xmlns="http://w3.org" width="600" height="750" viewBox="0 0 600 750"><rect width="600" height="750" fill="' + bg + '"/><circle cx="300" cy="340" r="130" fill="' + c + '" opacity="0.25"/><text x="300" y="375" font-family="Georgia,serif" font-size="28" fill="#161616" text-anchor="middle" letter-spacing="3">' + txt + '</text></svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
}

const HERO_DEF = imgCard('#2e221e', '#c8a96e', 'SHOWROOM LIVE');

const DEFAULT_PRODS = [
  { id: 'LIVE-101', nom: 'Robe de Soirée Satinée', prix: 89, image: imgCard('#e8d5ce', '#9e4758', 'ROBE SATINÉE'), tailles: 'S,M,L', stock: 12, en_live: true, desc: 'Coupe fluide en satin de soie.' },
  { id: 'LIVE-102', nom: 'Tailleur Émeraude Couture', prix: 129, image: imgCard('#d8e2dc', '#2d6a4f', 'TAILLEUR COUTURE'), tailles: 'S,M,L', stock: 2, en_live: true, desc: 'Ensemble veste cintrée et pantalon.' },
  { id: 'COL-201', nom: 'Blouse Dentelle Dorée', prix: 65, image: imgCard('#efe2d5', '#c8a96e', 'BLOUSE DENTELLE'), tailles: 'S,M,L,XL', stock: 15, en_live: false, desc: 'Finitions brodées main.' }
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
  filter: 'ALL'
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
    localStorage.setItem('me_h', st.hero);
    localStorage.setItem('me_p', JSON.stringify(st.prods));
    localStorage.setItem('me_c', JSON.stringify(st.codes));
    localStorage.setItem('me_pr', JSON.stringify(st.promos));
    localStorage.setItem('me_o', JSON.stringify(st.orders));
    localStorage.setItem('me_ca', JSON.stringify(st.cart));
  } catch (e) {
    alert('Mémoire pleine : utilisez un lien URL pour vos photos.');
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

function compressPhoto(inp) {
  const f = inp.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = 450;
      c.height = im.height * (450 / im.width);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      document.getElementById('np-img').value = c.toDataURL('image/jpeg', 0.65);
      alert('Photo prête !');
    };
    im.src = e.target.result;
  };
  r.readAsDataURL(f);
}

function renderAll() {
  const bd = document.getElementById('b-date');
  if (bd) bd.textContent = st.banner;
  const hb = document.getElementById('hero-banner');
  if (hb) hb.style.backgroundImage = 'linear-gradient(rgba(22,22,22,0.45),rgba(22,22,22,0.75)),url("' + st.hero + '")';
  const ll = document.getElementById('live-list');
  const sg = document.getElementById('shop-grid');
  if (ll) ll.innerHTML = st.prods.filter(p => p.en_live).map(cardHTML).join('');
  if (sg) sg.innerHTML = st.prods.map(cardHTML).join('');
  updateCartUI();
  renderAdmin();
  renderClientOrders();
}

function cardHTML(p) {
  const low = p.stock > 0 && p.stock <= 3;
  return '<div class="card" onclick="openProduct(\'' + p.id + '\')">' +
    (p.en_live ? '<span class="badge-live">● VU EN LIVE</span>' : '') +
    '<div class="card-img"><img src="' + (p.image || HERO_DEF) + '" onerror="this.src=\'' + HERO_DEF + '\'"></div>' +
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
  document.getElementById('prod-detail-box').innerHTML =
    '<div class="prod-detail"><img src="' + (p.image || HERO_DEF) + '" onerror="this.src=\'' + HERO_DEF + '\'"><div>' +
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

function searchCode() {
  const q = document.getElementById('q-code').value.trim().toUpperCase();
  if (!q) return alert('Entrez un pseudo, un code ou un suivi.');
  const pr = st.prods.find(p => p.id.toUpperCase() === q);
  if (pr) return openProduct(pr.id);
  const ps = q.startsWith('@') ? q : '@' + q;
  const uc = st.codes.filter(c => !c.utilise && (c.pseudo.toUpperCase() === q || c.pseudo.toUpperCase() === ps));
  if (uc.length) {
    uc.forEach(c => addToCart(null, { id: c.code, nom: '[LIVE ' + c.pseudo + '] ' + c.produit_nom, prix: Number(c.prix), taille: c.taille, codeRef: c.code }));
    document.getElementById('o-name').value = uc[0].pseudo;
    return alert(uc.length + ' article(s) regroupé(s) pour ' + uc[0].pseudo);
  }
  const lc = st.codes.find(c => c.code.toUpperCase() === q && !c.utilise);
  if (lc) {
    addToCart(null, { id: lc.code, nom: '[LIVE ' + lc.pseudo + '] ' + lc.produit_nom, prix: Number(lc.prix), taille: lc.taille, codeRef: lc.code });
    return alert('Code ' + lc.code + ' ajouté !');
  }
  const ord = st.orders.find(o => o.id.toUpperCase() === q);
  if (ord) return alert('Commande ' + ord.id + ' : ' + ord.statut + (ord.suivi_colis ? ' | Colis : ' + ord.suivi_colis : ''));
  alert('Aucun résultat pour : ' + q);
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
  document.getElementById('c-login').style.display = 'block';
  document.getElementById('c-dash').style.display = 'none';
}

function renderClientOrders() {
  if (!st.mail) return;
  document.getElementById('c-login').style.display = 'none';
  document.getElementById('c-dash').style.display = 'block';
  document.getElementById('c-user-mail').textContent = st.mail;
  const mine = st.orders.filter(o => o.mail.toLowerCase() === st.mail);
  document.getElementById('c-orders').innerHTML = mine.length
    ? mine.map(o => '<div class="row"><div><strong>' + o.id + '</strong> (' + o.date + ')<br><small>' + o.items.map(i => i.nom).join(', ') + '</small></div><div><span class="tag">' + o.statut + '</span> <strong>' + o.total + ' €</strong></div></div>').join('')
    : '<p>Aucune commande trouvée pour cet e-mail.</p>';
}

function loginAdmin() {
  const pass = document.getElementById('a-pass').value.trim();
  if (pass !== PIN_ADMIN) return alert('Mot de passe incorrect (PIN : 1234).');
  document.getElementById('a-login').style.display = 'none';
  document.getElementById('a-dash').style.display = 'block';
  renderAdmin();
}

function switchTab(id, btn) {
  document.querySelectorAll('.adm-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.adm-tab').forEach(b => b.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
}

function saveBanner() {
  const b = document.getElementById('a-banner-inp').value.trim();
  const h = document.getElementById('a-hero-inp').value.trim();
  if (b) st.banner = b;
  if (h) st.hero = h;
  save(); renderAll(); alert('Bannière mise à jour !');
}

function generateLiveCode() {
  const pseudo = document.getElementById('lc-pseudo').value.trim();
  const prod = document.getElementById('lc-prod').value.trim();
  const taille = document.getElementById('lc-size').value.trim() || 'M';
  const prix = parseFloat(document.getElementById('lc-price').value);
  if (!pseudo || !prod || !prix) return alert('Remplissez le pseudo, le produit et le prix.');
  const code = pseudo.replace('@', '').toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);
  st.codes.push({ code, pseudo: pseudo.startsWith('@') ? pseudo : '@' + pseudo, produit_nom: prod, taille, prix, utilise: false });
  save(); renderAdmin();
  document.getElementById('lc-result').textContent = code;
  printLiveLabel();
}

function copyLiveCode() {
  const c = document.getElementById('lc-result').textContent;
  if (!c) return;
  navigator.clipboard.writeText(c);
  alert('Code copié : ' + c);
}

function printLiveLabel() {
  const code = document.getElementById('lc-result').textContent.trim();
  if (!code) return alert('Générez d’abord un code Live.');
  const c = st.codes.find(x => x.code === code);
  if (!c) return;
  const w = window.open('', '_blank', 'width=400,height=450');
  w.document.write(
    '<html><head><title>Étiquette Live ' + c.code + '</title><style>' +
    'body{font-family:Arial,sans-serif;padding:18px;border:2px solid #000;max-width:340px;margin:15px auto;text-align:center}' +
    'h2{margin:0 0 8px;letter-spacing:2px;font-size:18px}' +
    '.code{font-size:22px;font-weight:bold;border:2px dashed #000;padding:8px;margin:10px 0}' +
    '</style></head><body>' +
    '<h2>MAISON ÉLÉGANCE • LIVE</h2>' +
    '<p style="font-size:18px;margin:6px 0"><strong>' + c.pseudo + '</strong></p>' +
    '<div class="code">' + c.code + '</div>' +
    '<p><strong>Article :</strong> ' + c.produit_nom + '</p>' +
    '<p><strong>Taille :</strong> ' + c.taille + ' • <strong>Prix :</strong> ' + Number(c.prix).toFixed(2) + ' €</p>' +
    '<p style="font-size:11px;margin-top:12px">Préparé par Khaly</p>' +
       '<scr' + 'ipt>window.print();</scr' + 'ipt></body></html>'
  );
  w.document.close();
}

function printShipLabel(id) {
  const o = st.orders.find(x => x.id === id);
  if (!o) return;
  const w = window.open('', '_blank', 'width=450,height=600');
  const itemsTxt = o.items.map(i => i.nom + ' (' + i.taille + ')').join('<br>');
  w.document.write(
    '<html><head><title>Expédition ' + o.id + '</title><style>' +
    'body{font-family:Arial,sans-serif;padding:20px;border:2px solid #000;max-width:380px;margin:20px auto}' +
    'h2{margin:0 0 10px;border-bottom:2px solid #000;padding-bottom:6px;letter-spacing:2px}' +
    '.box{border:1px solid #000;padding:10px;margin:10px 0}' +
    '</style></head><body>' +
    '<h2>MAISON ÉLÉGANCE</h2>' +
    '<p><strong>EXPÉDITEUR :</strong> Maison Élégance — Khaly</p>' +
    '<div class="box"><strong>DESTINATAIRE :</strong><br>' + o.nom + '<br>' + o.addr + '<br>Tél : ' + o.tel + '</div>' +
    '<p><strong>COMMANDE :</strong> ' + o.id + ' (' + o.date + ')</p>' +
    '<div class="box"><strong>CONTENU DU COLIS :</strong><br>' + itemsTxt + '</div>' +
    '<p style="text-align:center;margin-top:15px;font-weight:bold">✔ COMMANDE PAYÉE (' + o.total + ' €)</p>' +
    '<scr' + 'ipt>window.print();</scr' + 'ipt></body></html>'
  );
  w.document.close();
}

function addPromoCode() {
  const code = document.getElementById('pr-code').value.trim().toUpperCase();
  const pct = parseInt(document.getElementById('pr-pct').value, 10);
  if (!code || !pct) return alert('Entrez un code et un pourcentage.');
  st.promos.push({ code, pct });
  save(); renderAdmin();
}

function editProduct(id) {
  const p = st.prods.find(x => x.id === id);
  if (!p) return;
  document.getElementById('np-id').value = p.id;
  document.getElementById('np-name').value = p.nom;
  document.getElementById('np-price').value = p.prix;
  document.getElementById('np-img').value = p.image || '';
  document.getElementById('np-sizes').value = p.tailles || 'S,M,L';
  document.getElementById('np-stock').value = p.stock || 0;
  document.getElementById('np-live').checked = !!p.en_live;
  window.scrollTo(0, 0);
}

function saveProduct() {
  const id = document.getElementById('np-id').value.trim() || 'PRD-' + Math.floor(100 + Math.random() * 900);
  const nom = document.getElementById('np-name').value.trim();
  const prix = parseFloat(document.getElementById('np-price').value);
  const image = document.getElementById('np-img').value.trim() || HERO_DEF;
  const tailles = document.getElementById('np-sizes').value.trim() || 'S,M,L';
  const stock = parseInt(document.getElementById('np-stock').value || '10', 10);
  const en_live = document.getElementById('np-live').checked;
  if (!nom || !prix) return alert('Nom et prix obligatoires.');
  const idx = st.prods.findIndex(p => p.id === id);
  const item = { id, nom, prix, image, tailles, stock, en_live };
  if (idx >= 0) st.prods[idx] = item; else st.prods.push(item);
  save(); renderAll(); alert('Produit enregistré !');
}

function deleteProduct(id) {
  st.prods = st.prods.filter(p => p.id !== id);
  save(); renderAll();
}

function renderAdmin(filter) {
  if (filter) st.filter = filter;
  const ca = st.orders.reduce((s, o) => s + parseFloat(o.total || 0), 0);
  document.getElementById('k-ca').textContent = ca.toFixed(2) + ' €';
  document.getElementById('k-ord').textContent = st.orders.length;
  document.getElementById('k-cod').textContent = st.codes.filter(c => !c.utilise).length;
  document.getElementById('k-cli').textContent = new Set(st.orders.map(o => o.mail)).size;
  document.getElementById('a-prods').innerHTML = st.prods.map(p =>
    '<div class="row"><div><strong>' + p.nom + '</strong> (' + p.id + ') — ' + p.prix + ' €</div>' +
    '<div style="display:flex;gap:6px"><button class="btn" onclick="editProduct(\'' + p.id + '\')">Modifier</button>' +
    '<button class="btn" onclick="deleteProduct(\'' + p.id + '\')">Supprimer</button></div></div>'
  ).join('');
  const list = st.filter === 'ALL' ? st.orders : st.orders.filter(o => o.statut === st.filter);
  document.getElementById('a-orders').innerHTML = list.map(o =>
    '<div class="row" style="flex-wrap:wrap"><div><strong>' + o.id + '</strong> — ' + o.nom + ' (' + o.total + ' €)<br><small>' + o.addr + ' • ' + o.tel + '</small></div>' +
    '<div style="display:flex;gap:6px;align-items:center"><span class="tag">' + o.statut + '</span>' +
    (o.statut === 'Payée' ? '<button class="btn" onclick="printShipLabel(\'' + o.id + '\')">🖨️ Étiquette Expédition</button>' : '') +
    '</div></div>'
  ).join('') || '<p>Aucune commande.</p>';
}

function openLegal(type) {
  const txt = {
    mentions: '<h3>Mentions Légales</h3><p>Maison Élégance — Boutique en ligne.</p>',
    cgv: '<h3>Conditions Générales de Vente</h3><p>Livraison sous 48/72h. Retours acceptés sous 14 jours.</p>',
    rgpd: '<h3>Confidentialité (RGPD)</h3><p>Vos données sont utilisées uniquement pour le traitement de vos commandes.</p>'
  };
  document.getElementById('legal-content').innerHTML = txt[type] || '';
  document.getElementById('legal-modal').style.display = 'block';
}

renderAll();

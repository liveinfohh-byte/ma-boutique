  const ord = {
    id: 'TIK-' + Math.floor(1000 + Math.random() * 9000),
    date: new Date().toLocaleDateString('fr-FR'),
    nom, tel, mail, addr,
    items: [...st.cart],
    total: tot.toFixed(2),
    statut: 'En attente'
  };
  st.orders.push(ord);
  st.cart.forEach(it => {
    if (it.codeRef) {
      const c = st.codes.find(x => x.code === it.codeRef);
      if (c) c.utilise = true;
    }
  });
  st.cart = [];
  st.promo = null;
  save();
  updateCartUI();
  document.getElementById('pay-id').textContent = ord.id;
  document.getElementById('pay-amt').textContent = ord.total + ' €';
  document.getElementById('btn-pp').href = PAYPAL_URL;
  document.getElementById('btn-cb').href = STRIPE_URL;
  document.getElementById('pay-box').style.display = 'block';
}

/* ================= ESPACE CLIENT ================= */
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
    ? mine.map(o => `<div class="row"><div><strong>${o.id}</strong> (${o.date})<br><small>${o.items.map(i => i.nom).join(', ')}</small></div><div><span class="tag">${o.statut}</span> <strong>${o.total} €</strong></div></div>`).join('')
    : '<p>Aucune commande trouvée pour cet e-mail.</p>';
}

/* ================= BACK-OFFICE ADMIN ================= */
function loginAdmin() {
  const pass = document.getElementById('a-pass').value.trim();
  if (pass !== PIN_ADMIN) return alert('Mot de passe incorrect (PIN par défaut : 1234).');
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
}

function copyLiveCode() {
  const c = document.getElementById('lc-result').textContent;
  if (!c) return;
  navigator.clipboard.writeText(c);
  alert('Code copié : ' + c);
}

function addPromoCode() {
  const code = document.getElementById('pr-code').value.trim().toUpperCase();
  const pct = parseInt(document.getElementById('pr-pct').value, 10);
  if (!code || !pct) return alert('Entrez un code et un pourcentage.');
  st.promos.push({ code, pct });
  save(); renderAdmin();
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
    `<div class="row"><div><strong>${p.nom}</strong> (${p.id}) — ${p.prix} €</div><button class="btn" onclick="deleteProduct('${p.id}')">Supprimer</button></div>`
  ).join('');
  const list = st.filter === 'ALL' ? st.orders : st.orders.filter(o => o.statut === st.filter);
  document.getElementById('a-orders').innerHTML = list.map(o =>
    `<div class="row"><div><strong>${o.id}</strong> — ${o.nom} (${o.total} €)</div><span class="tag">${o.statut}</span></div>`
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

/* ================= DÉMARRAGE DE LA BOUTIQUE ================= */
window.addEventListener('DOMContentLoaded', renderAll);

// ============================================================
// Maison Élégance — API (Node.js / Express)
// Base de données partagée (fichier JSON)
//
// Installation :
//   1) cd <dossier-maison-elegance>
//   2) npm init -y
//   3) npm install express
//   4) node server.js
//
// API :
//   GET/POST/PUT/DELETE  /api/products
//   GET/POST             /api/orders
//   POST   /api/orders/:id/pay      (paiement -> statut auto)
//   PUT    /api/orders/:id/status   (avancer le statut)
//   GET/POST             /api/lives
//   POST   /api/admin/login
// ============================================================

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

// Autoriser les appels depuis ton front (React/HTML)
const ALLOWED_ORIGINS = [
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8080',
  'http://127.0.0.1:8080'
];
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  } else {
    res.header('Access-Control-Allow-Origin', '*');
  }
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Fichier "base de données" (JSON)
const DB_FILE = path.join(__dirname, 'data.json');

function load() {
  if (fs.existsSync(DB_FILE)) {
    try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
    catch { return { products: [], orders: [], lives: [] }; }
  }
  return { products: [], orders: [], lives: [] };
}
function save(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }

let db = load();
const uid = () => Math.random().toString(36).slice(2, 9).toUpperCase();

/* ================= PRODUITS ================= */
app.get('/api/products', (req, res) => res.json(db.products));

app.post('/api/products', (req, res) => {
  const p = { ...req.body, id: uid() };
  db.products.push(p); save(db);
  res.json(p);
});

app.put('/api/products/:id', (req, res) => {
  const i = db.products.findIndex(x => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'produit introuvable' });
  db.products[i] = { ...db.products[i], ...req.body, id: req.params.id };
  save(db);
  res.json(db.products[i]);
});

app.delete('/api/products/:id', (req, res) => {
  db.products = db.products.filter(x => x.id !== req.params.id);
  save(db);
  res.json({ ok: true });
});

/* ================= COMMANDES + STATUTS AUTO ================= */
// Enchaînement des statuts (avancement manuel)
const STATUS_FLOW = {
  impayee: 'attente',
  attente: 'validee',
  validee: 'preparation',
  preparation: 'expediee',
  expediee: 'livree'
};

app.get('/api/orders', (req, res) => res.json(db.orders));

app.post('/api/orders', (req, res) => {
  const o = {
    ...req.body,
    id: uid(),
    paid: false,
    status: 'attente',
    createdAt: new Date().toISOString()
  };
  db.orders.push(o); save(db);
  res.json(o);
});

// Paiement => le statut passe automatiquement en "validee" (en préparation)
app.post('/api/orders/:id/pay', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  if (!o) return res.status(404).json({ error: 'commande introuvable' });
  o.paid = true;
  o.ref = 'PAY-' + uid();
  o.status = 'validee';                 // auto : en préparation
  o.paidAt = new Date().toISOString();
  save(db);
  res.json(o);
});

// Avancer manuellement le statut (admin)
app.put('/api/orders/:id/status', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  if (!o) return res.status(404).json({ error: 'commande introuvable' });
  o.status = req.body.status; save(db);
  res.json(o);
});

/* ================= CODES LIVE ================= */
app.get('/api/lives', (req, res) => res.json(db.lives));

app.post('/api/lives', (req, res) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'LIVE-';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  const l = { code, at: new Date().toISOString().slice(0, 10), users: 0, active: true };
  db.lives.push(l); save(db);
  res.json(l);
});

/* ================= AUTH ADMIN (simple — à renforcer) ================= */
app.post('/api/admin/login', (req, res) => {
  const ok = ['admin123', 'live2024'].includes(req.body.password);
  res.json({ ok });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('✅ API Maison Élégance prête sur http://localhost:' + PORT));

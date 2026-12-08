/* ============================================================
   Maison Élégance — JS commun (client + admin)
   - Persistance locale (localStorage) : produits, commandes, codes live
   - Statuts automatiques selon le paiement
   ============================================================ */

const API = ""; // ex: "http://localhost:3000" si tu héberges le serveur

/* ---------- Helpers ---------- */
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const uid = () => Math.random().toString(36).slice(2, 9).toUpperCase();

function toast(msg) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}
function money(n) {
  return Number(n || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

/* ---------- Stockage : produits & commandes ---------- */
const LS = {
  getProducts() {
    try { const d = JSON.parse(localStorage.getItem("lm_products") || "null"); return d || seedProducts(); }
    catch { return seedProducts(); }
  },
  saveProducts(arr) { localStorage.setItem("lm_products", JSON.stringify(arr)); },
  getOrders() { try { return JSON.parse(localStorage.getItem("lm_orders") || "[]") || []; } catch { return []; } },
  saveOrders(arr) { localStorage.setItem("lm_orders", JSON.stringify(arr)); },
};

function seedProducts() {
  const seed = [
    { id: uid(), name: "Robe Satin Ivory", cat: "Robes", price: 89.9, img: "", desc: "Robe fluide en satin, coupe évasée." },
    { id: uid(), name: "Blazer Tailored Noir", cat: "Blazers", price: 129.0, img: "", desc: "Blazer structuré, port tailleur chic." },
    { id: uid(), name: "Pantalon Palazzo Béige", cat: "Pantalons", price: 69.5, img: "", desc: "Pantalon large en tissu tombant, ceinture élastique." },
    { id: uid(), name: "Top Côtelé Caméléon", cat: "Tops", price: 39.9, img: "", desc: "Top extensible, mailles côtelées." },
    { id: uid(), name: "Jupe Midi Plissée", cat: "Jupes", price: 59.0, img: "", desc: "Jupe plissée midi, tombé fluide." }
  ];
  LS.saveProducts(seed);
  return seed;
}

/* ---------- Codes Live ---------- */
function genLiveCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "LIVE-";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/* ---------- Paiement (simulation) ---------- */
function simulatePayment(amount) {
  // Remplace ici par une vraie intégration (Stripe, PayPal…)
  return new Promise((resolve) => setTimeout(() => resolve({ ok: true, ref: "PAY-" + uid() }), 900));
}

/* ---------- Statuts auto ---------- */
function statusFromPayment(paid) {
  if (paid) return "validee";   // paiement validé => en préparation
  return "impayee";
}
function statusLabel(s) {
  return { impayee:"Non payée", attente:"En attente", validee:"Validée (en préparation)", preparation:"En préparation", expediee:"Expédiée", livree:"Livrée" }[s] || s;
}
function statusClass(s) {
  return "st-" + ({ impayee:"impayee", attente:"attente", validee:"validee", preparation:"preparation", expediee:"expediee", livree:"livree" }[s] || s);
}
function nextStatus(s) {
  return { impayee:"attente", attente:"validee", validee:"preparation", preparation:"expediee", expediee:"livree" }[s] || null;
}

/* ---------- Étiquettes ---------- */
function printLabel(order) {
  const w = window.open("", "_blank", "width=420,height=560");
  const lines = order.lines.map(l => `${l.qty} × ${l.name}`).join("\n");
  w.document.write(`<html><head><style>
    body{font-family:Arial;padding:24px;color:#111}
    h2{margin:0 0 4px} .code{font-family:monospace;letter-spacing:2px;font-size:1.2rem;margin:6px 0}
    hr{border:none;border-top:1px solid #ccc;margin:14px 0}
    .row{display:flex;justify-content:space-between;font-size:.9rem;margin:4px 0}
    @media print{body{padding:12px}}
  </style></head><body>
    <h2>ÉTIQUETTE / BON DE LIVRAISON</h2>
    <div class="code">${order.code}</div><hr>
    <div class="row"><b>Client</b><span>${order.customer.name}</span></div>
    <div class="row"><b>Tél</b><span>${order.customer.phone}</span></div>
    <div class="row"><b>Adresse</b><span>${order.customer.addr}</span></div><hr>
    <b>Articles</b><pre style="font-size:.85rem;white-space:pre-wrap">${lines}</pre><hr>
    <div class="row"><b>Total</b><span>${money(order.total)}</span></div>
    <div class="row"><b>Paiement</b><span>${order.paid ? "Payé" : "Non payé"}</span></div>
    <div class="row"><b>Statut</b><span>${statusLabel(order.status)}</span></div>
    <div style="margin-top:24px;text-align:center">
      <button onclick="window.print()" style="padding:8px 18px">🖨️ Imprimer</button>
      <button onclick="window.close()" style="padding:8px 18px;margin-left:8px">Fermer</button>
    </div>
  </body></html>`);
  w.document.close();
}

/* ---------- Auth admin (simple) ---------- */
function isAdmin() {
  return JSON.parse(localStorage.getItem("lm_admin") || "null");
}
async function loginAdmin(password) {
  const defaults = ["admin123", "live2024"]; // à changer !
  if (defaults.includes(password)) {
    localStorage.setItem("lm_admin", JSON.stringify({ ok: true, at: Date.now() }));
    return true;
  }
  return false;
}

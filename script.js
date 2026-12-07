const BOUTIQUE_EMAIL = "VOTRE_EMAIL@GMAIL.COM";
const PAYPAL_ME_USER = "VotrePseudoPayPal";
const ADMIN_PASSWORD = "admin123";

const defaultProducts = [
    { id: 1, liveRef: "LIVE-101", name: "Robe Satinée Émeraude", price: 45.00, stock: 8, sizes: ["S", "M", "L"], isLive: true, image: "https://unsplash.com" },
    { id: 2, liveRef: "LIVE-102", name: "Ensemble Tailleur Rose", price: 69.00, stock: 5, sizes: ["XS", "S", "M", "L"], isLive: true, image: "https://unsplash.com" },
    { id: 3, liveRef: "LIVE-103", name: "Combi-pantalon Noire Chic", price: 54.00, stock: 6, sizes: ["S", "M", "L"], isLive: true, image: "https://unsplash.com" },
    { id: 4, liveRef: "LIVE-104", name: "Pull Maille Douce Beige", price: 35.00, stock: 10, sizes: ["Unique"], isLive: true, image: "https://unsplash.com" },
    { id: 5, liveRef: "WEB-105", name: "Jean Taille Haute Vintage", price: 42.00, stock: 12, sizes: ["36", "38", "40", "42"], isLive: false, image: "https://unsplash.com" },
    { id: 6, liveRef: "WEB-106", name: "Top en Soie Blanc", price: 29.90, stock: 15, sizes: ["S", "M", "L"], isLive: false, image: "https://unsplash.com" },
    { id: 7, liveRef: "WEB-107", name: "Jupe Plissée Dorée", price: 38.00, stock: 7, sizes: ["S", "M", "L"], isLive: false, image: "https://unsplash.com" },
    { id: 8, liveRef: "WEB-108", name: "Veste Perfecto Simili", price: 65.00, stock: 4, sizes: ["XS", "S", "M", "L"], isLive: false, image: "https://unsplash.com" }
];

let products = JSON.parse(localStorage.getItem('boutique_products')) || defaultProducts;
let orders = JSON.parse(localStorage.getItem('boutique_orders')) || [];
let liveDate = localStorage.getItem('boutique_live_date') || "Ce soir à 20h30";
let cart = [];

function saveData() {
    localStorage.setItem('boutique_products', JSON.stringify(products));
    localStorage.setItem('boutique_orders', JSON.stringify(orders));
    localStorage.setItem('boutique_live_date', liveDate);
}

function renderStore() {
    document.getElementById('banner-date-text').innerText = liveDate;
    document.getElementById('live-products-list').innerHTML = products.filter(p => p.isLive).map(p => `
        <div class="live-item">
            <div><span class="live-tag">#${p.liveRef}</span><strong>${p.name}</strong><br><small>${p.price.toFixed(2)} € • Stock : ${p.stock}</small></div>
            <div>
                <select id="live-size-${p.id}" class="size-select">${p.sizes.map(s => `<option value="${s}">${s}</option>`).join('')}</select>
                <button onclick="addToCart(${p.id}, 'live-size-${p.id}')" ${p.stock <= 0 ? 'disabled' : ''}>${p.stock > 0 ? 'Ajouter' : 'Épuisé'}</button>
            </div>
        </div>`).join('');

    document.getElementById('products-grid').innerHTML = products.map(p => `
        <div class="product-card">
            <img src="${p.image}" alt="${p.name}">
            <h3>${p.name}</h3>
            <p style="font-weight:bold; color:#555; margin-bottom:5px;">${p.price.toFixed(2)} €</p>
            <span class="stock-info ${p.stock === 0 ? 'stock-out' : ''}">${p.stock > 0 ? `En stock (${p.stock})` : 'Rupture de stock'}</span>
            <div>
                <select id="cat-size-${p.id}" class="size-select">${p.sizes.map(s => `<option value="${s}">${s}</option>`).join('')}</select>
                <button onclick="addToCart(${p.id}, 'cat-size-${p.id}')" ${p.stock <= 0 ? 'disabled' : ''}>${p.stock > 0 ? 'Ajouter' : 'Épuisé'}</button>
            </div>
        </div>`).join('');
}

function addByLiveCode() {
    const code = document.getElementById('quick-live-code').value.trim().toUpperCase().replace('#', '');
    const product = products.find(p => p.liveRef.toUpperCase() === code);
    if (!product) return alert("Code Live introuvable (ex: LIVE-101).");
    if (product.stock <= 0) return alert("Article épuisé !");
    cart.push({ ...product, selectedSize: product.sizes[0] || "Unique" });
    updateCartUI();
    document.getElementById('quick-live-code').value = '';
    document.getElementById('cart-sidebar').classList.add('open');
}

function addToCart(productId, selectId) {
    const product = products.find(p => p.id === productId);
    const selectedSize = document.getElementById(selectId).value;
    if (product && cart.filter(i => i.id === productId).length < product.stock) {
        cart.push({ ...product, selectedSize });
        updateCartUI();
        document.getElementById('cart-sidebar').classList.add('open');
    } else alert("Stock maximum atteint !");
}

function removeFromCart(idx) { cart.splice(idx, 1); updateCartUI(); }

function updateCartUI() {
    document.getElementById('cart-count').innerText = cart.length;
    const cartItems = document.getElementById('cart-items');
    if (cart.length === 0) { cartItems.innerHTML = "<p>Votre panier est vide.</p>"; document.getElementById('cart-total').innerText = "0.00 €"; return; }
    let total = 0;
    cartItems.innerHTML = cart.map((item, idx) => {
        total += item.price;
        return `<div class="cart-item"><div><strong>${item.name}</strong> (${item.selectedSize})<br><small>#${item.liveRef} — ${item.price.toFixed(2)} €</small></div><button onclick="removeFromCart(${idx})" style="color:red; border:none; background:none; cursor:pointer;">✕</button></div>`;
    }).join('');
    document.getElementById('cart-total').innerText = total.toFixed(2) + " €";
}

function toggleCart() { document.getElementById('cart-sidebar').classList.toggle('open'); }

function checkout() {
    const clientName = document.getElementById('client-name').value.trim();
    const clientEmail = document.getElementById('client-email').value.trim();
    const clientAddress = document.getElementById('client-address').value.trim();
    if (cart.length === 0) return alert("Votre panier est vide.");
    if (!clientName || !clientAddress) return alert("Veuillez indiquer votre nom et votre adresse.");

    const orderNumber = `TIK-${Math.floor(1000 + Math.random() * 9000)}`;
    const total = cart.reduce((sum, item) => sum + item.price, 0);
    const itemsSummary = cart.map(i => `${i.name} [${i.selectedSize}] (#${i.liveRef})`).join(' | ');

    cart.forEach(c => { const p = products.find(x => x.id === c.id); if (p && p.stock > 0) p.stock -= 1; });
    orders.unshift({ orderNumber, clientName, clientEmail, clientAddress, items: [itemsSummary], total, status: "En attente" });
    saveData();

    if (BOUTIQUE_EMAIL !== "VOTRE_EMAIL@GMAIL.COM") {
        fetch(`https://formsubmit.co{BOUTIQUE_EMAIL}`, {
            method: "POST", headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ _subject: `Commande ${orderNumber}`, Client: clientName, Total: total + " €", Articles: itemsSummary })
        }).catch(() => {});
    }

    renderStore(); cart = []; updateCartUI(); toggleCart();
    document.getElementById('pay-order-num').innerText = orderNumber;
    document.getElementById('pay-order-total').innerText = total.toFixed(2) + " €";
    document.getElementById('paypal-link').href = `https://paypal.com{PAYPAL_ME_USER}/${total.toFixed(2)}`;
    document.getElementById('pay-modal').style.display = 'flex';
}

function openAdminModal() { document.getElementById('login-modal').style.display = 'flex'; }

function verifyAdminLogin() {
    if (document.getElementById('admin-pwd-input').value === ADMIN_PASSWORD) {
        document.getElementById('login-modal').style.display = 'none';
        document.getElementById('admin-pwd-input').value = '';
        document.getElementById('admin-modal').style.display = 'flex';
        renderAdmin();
    } else alert("Mot de passe incorrect !");
}

function switchTab(event, tabId) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    event.target.classList.add('active');
}

function renderAdmin() {
    document.getElementById('order-badge').innerText = orders.length;
    document.getElementById('admin-live-date').value = liveDate;
    const rev = orders.reduce((s, o) => s + o.total, 0);
    document.getElementById('ai-summary').innerHTML = `🤖 CA Total : <strong>${rev.toFixed(2)} €</strong> • Commandes : <strong>${orders.length}</strong>`;

    document.getElementById('admin-orders-list').innerHTML = orders.length === 0 ? "<p>Aucune commande.</p>" : orders.map((o, idx) => `
        <div class="admin-card">
            <div><strong>${o.orderNumber}</strong> - ${o.clientName} (${o.total.toFixed(2)} €)<br><small>${o.items.join(', ')}</small><br><small>Statut : <strong>${o.status}</strong></small></div>
            <div>
                <button onclick="markOrderShipped(${idx})" style="background:#28a745; color:#fff; border:none; padding:6px 10px; border-radius:4px;">Expédier</button>
                <button onclick="deleteOrder(${idx})" class="btn-danger">✕</button>
            </div>
        </div>`).join('');

    document.getElementById('admin-products-list').innerHTML = products.map((p, idx) => `
        <div class="admin-card">
            <div><strong>${p.name}</strong> (#${p.liveRef}) - ${p.price.toFixed(2)} €<br><small>Stock : <strong>${p.stock}</strong> | Live : ${p.isLive ? 'Oui 🔴' : 'Non'}</small></div>
            <div>
                               <button onclick="updateStock(${idx}, 1)" style="padding:4px 8px;">+1</button>
                <button onclick="updateStock(${idx}, -1)" style="padding:4px 8px;">-1</button>
                <button onclick="deleteProduct(${idx})" class="btn-danger">Supprimer</button>
            </div>
        </div>`).join('');
}

function markOrderShipped(idx) { orders[idx].status = "Expédiée 🚚"; saveData(); renderAdmin(); }
function deleteOrder(idx) { orders.splice(idx, 1); saveData(); renderAdmin(); }

function addNewProduct() {
    const name = document.getElementById('prod-name').value.trim();
    const price = parseFloat(document.getElementById('prod-price').value);
    const stock = parseInt(document.getElementById('prod-stock').value);
    const sizesStr = document.getElementById('prod-sizes').value.trim();
    const image = document.getElementById('prod-img').value.trim() || "https://placeholder.com";
    const isLive = document.getElementById('prod-is-live').checked;

    if (!name || isNaN(price) || isNaN(stock)) return alert("Remplissez nom, prix et stock.");
    const sizes = sizesStr ? sizesStr.split(',').map(s => s.trim()) : ["Unique"];
    const liveRef = (isLive ? "LIVE-" : "WEB-") + Math.floor(100 + Math.random() * 900);
    products.push({ id: Date.now(), liveRef, name, price, stock, sizes, isLive, image });
    saveData(); renderStore(); renderAdmin();
}

function updateStock(idx, change) { products[idx].stock = Math.max(0, products[idx].stock + change); saveData(); renderStore(); renderAdmin(); }
function deleteProduct(idx) { products.splice(idx, 1); saveData(); renderStore(); renderAdmin(); }
function updateLiveDate() {
    const newDate = document.getElementById('admin-live-date').value.trim();
    if (newDate) { liveDate = newDate; saveData(); renderStore(); alert("Date mise à jour !"); }
}

renderStore();

                <button onclick="updateStock(${idx}, -1)" style="padding:4px 8px;">-1</button>

// --- CONFIGURATION ---
const BOUTIQUE_EMAIL = "VOTRE_EMAIL@GMAIL.COM"; // <-- Remplacez par votre e-mail
const ADMIN_PASSWORD = "admin123"; // <-- Mot de passe Admin

// --- CATALOGUE DE 8 VÊTEMENTS ---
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

// --- AFFICHAGE BOUTIQUE & LIVE ---
function renderStore() {
    const bannerEl = document.getElementById('banner-date-text');
    const playerEl = document.getElementById('player-date-text');
    if (bannerEl) bannerEl.innerText = liveDate;
    if (playerEl) playerEl.innerText = liveDate;

    const liveContainer = document.getElementById('live-products-list');
    if (liveContainer) {
        const liveItems = products.filter(p => p.isLive);
        liveContainer.innerHTML = liveItems.map(p => `
            <div class="live-item">
                <div>
                    <span class="live-tag">#${p.liveRef}</span>
                    <strong>${p.name}</strong><br>
                    <small>${p.price.toFixed(2)} € • Stock : ${p.stock}</small>
                </div>
                <div style="display:flex; align-items:center;">
                    <select id="live-size-${p.id}" class="size-select">
                        ${(p.sizes || ["Unique"]).map(s => `<option value="${s}">${s}</option>`).join('')}
                    </select>
                    <button onclick="addToCart(${p.id}, 'live-size-${p.id}')" ${p.stock <= 0 ? 'disabled' : ''}>
                        ${p.stock > 0 ? 'Ajouter' : 'Épuisé'}
                    </button>
                </div>
            </div>
        `).join('');
    }

    const grid = document.getElementById('products-grid');
    if (grid) {
        grid.innerHTML = products.map(p => `
            <div class="product-card">
                <img src="${p.image}" alt="${p.name}" onerror="this.src='https://placeholder.com'">
                <h3>${p.name}</h3>
                <p style="font-weight:bold; color:#555; margin-bottom:5px;">${p.price.toFixed(2)} €</p>
                <span class="stock-info ${p.stock === 0 ? 'stock-out' : ''}">
                    ${p.stock > 0 ? `En stock (${p.stock})` : 'Rupture de stock'}
                </span>
                <div style="margin-top:8px;">
                    <select id="cat-size-${p.id}" class="size-select">
                        ${(p.sizes || ["Unique"]).map(s => `<option value="${s}">${s}</option>`).join('')}
                    </select>
                    <button onclick="addToCart(${p.id}, 'cat-size-${p.id}')" ${p.stock <= 0 ? 'disabled' : ''}>
                        ${p.stock > 0 ? 'Ajouter' : 'Épuisé'}
                    </button>
                </div>
            </div>
        `).join('');
    }
}

// --- PANIER & COMMANDE ---
function addToCart(productId, selectId) {
    const product = products.find(p => p.id === productId);
    const selectEl = document.getElementById(selectId);
    const selectedSize = selectEl ? selectEl.value : "Unique";
    const inCartCount = cart.filter(item => item.id === productId).length;
    
    if (product && inCartCount < product.stock) {
        cart.push({ ...product, selectedSize });
        updateCartUI();
        document.getElementById('cart-sidebar').classList.add('open');
    } else {
        alert("Stock maximum atteint pour cet article !");
    }
}

function removeFromCart(index) {
    cart.splice(index, 1);
    updateCartUI();
}

function updateCartUI() {
    document.getElementById('cart-count').innerText = cart.length;
    const cartItems = document.getElementById('cart-items');
    if (cart.length === 0) {
        cartItems.innerHTML = "<p>Votre panier est vide.</p>";
        document.getElementById('cart-total').innerText = "0.00 €";
        return;
    }
    let total = 0;
    cartItems.innerHTML = cart.map((item, idx) => {
        total += item.price;
        return `
            <div class="cart-item">
                <div><strong>${item.name}</strong> (${item.selectedSize})<br><small>#${item.liveRef} — ${item.price.toFixed(2)} €</small></div>
                <button onclick="removeFromCart(${idx})" style="color:red; border:none; background:none; cursor:pointer;">✕</button>
            </div>
        `;
    }).join('');
    document.getElementById('cart-total').innerText = total.toFixed(2) + " €";
}

function toggleCart() {
    document.getElementById('cart-sidebar').classList.toggle('open');
}

async function checkout() {
    const clientName = document.getElementById('client-name').value.trim();
    const clientEmail = document.getElementById('client-email').value.trim();
    const clientPhone = document.getElementById('client-phone').value.trim();
    const clientAddress = document.getElementById('client-address').value.trim();

    if (cart.length === 0) return alert("Votre panier est vide.");
    if (!clientName || !clientAddress) return alert("Veuillez indiquer votre nom et votre adresse.");

    const orderNumber = `TIK-${Math.floor(1000 + Math.random() * 9000)}`;
    const total = cart.reduce((sum, item) => sum + item.price, 0);
    const itemsSummary = cart.map(i => `${i.name} [${i.selectedSize}] (#${i.liveRef})`).join(' | ');

    cart.forEach(cartItem => {
        const prod = products.find(p => p.id === cartItem.id);
        if (prod && prod.stock > 0) prod.stock -= 1;
    });

    orders.unshift({
        orderNumber, date: new Date().toLocaleString('fr-FR'),
        clientName, clientEmail, clientPhone, clientAddress,
        items: [itemsSummary], total, status: "En attente"
    });
    saveData();

    if (BOUTIQUE_EMAIL !== "VOTRE_EMAIL@GMAIL.COM") {
        fetch(`https://formsubmit.co{BOUTIQUE_EMAIL}`, {
            method: "POST",
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ _subject: `Commande ${orderNumber}`, Client: clientName, Total: total + " €", Articles: itemsSummary })
        }).catch(() => {});
    }

    renderStore();
    cart = [];
    updateCartUI();
    toggleCart();
    alert(`✅ Commande validée !\nNuméro Live : ${orderNumber}\nMontant à régler : ${total.toFixed(2)} €`);
}

// --- CONNEXION & ESPACE ADMIN ---
function openAdminLogin() {
    const pwd = prompt("Mot de passe Admin (admin123) :");
    if (pwd === ADMIN_PASSWORD) {
        document.getElementById('admin-modal').style.display = 'flex';
        renderAdmin();
    } else if (pwd !== null) {
        alert("Mot de passe incorrect !");
    }
}
// Compatibilité si le bouton appelle openAdminLoginModal
const openAdminLoginModal = openAdminLogin;

function closeAdmin() {
    document.getElementById('admin-modal').style.display = 'none';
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

    const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
    const pendingCount = orders.filter(o => o.status === "En attente").length;
    document.getElementById('ai-summary').innerHTML = `CA : <strong>${totalRevenue.toFixed(2)} €</strong> • Commandes en attente : <strong>${pendingCount}</strong>.`;

    document.getElementById('admin-orders-list').innerHTML = orders.length === 0 ? "<p>Aucune commande.</p>" : orders.map((o, idx) => `
        <div class="admin-card">
            <div><strong>${o.orderNumber}</strong> - ${o.clientName} (${o.total.toFixed(2)} €)<br><small>${o.items.join(', ')}</small><br><small>Statut : <strong>${o.status}</strong></small></div>
            <div>

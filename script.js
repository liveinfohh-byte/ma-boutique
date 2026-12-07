// --- CONFIGURATION ---
const BOUTIQUE_EMAIL = "VOTRE_EMAIL@GMAIL.COM"; // <-- METTEZ VOTRE E-MAIL ICI
const ADMIN_PASSWORD = "admin123"; // <-- VOTRE MOT DE PASSE ADMIN

// --- INITIALISATION DES DONNÉES ---
const defaultProducts = [
    { id: 1, liveRef: "LIVE-101", name: "Robe Satinée Émeraude", price: 45.00, stock: 8, sizes: ["S", "M", "L"], isLive: true, image: "https://unsplash.com" },
    { id: 2, liveRef: "LIVE-102", name: "Ensemble Tailleur Rose", price: 69.00, stock: 5, sizes: ["XS", "S", "M", "L"], isLive: true, image: "https://unsplash.com" },
    { id: 3, liveRef: "WEB-103", name: "Jean Taille Haute Vintage", price: 42.00, stock: 12, sizes: ["36", "38", "40", "42"], isLive: false, image: "https://unsplash.com" },
    { id: 4, liveRef: "WEB-104", name: "Top en Soie Blanc", price: 29.90, stock: 15, sizes: ["S", "M", "L"], isLive: false, image: "https://unsplash.com" }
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

// --- AFFICHAGE CLIENT ---
function renderStore() {
    document.getElementById('banner-date-text').innerText = liveDate;
    document.getElementById('player-date-text').innerText = liveDate;

    // Articles Live
    const liveContainer = document.getElementById('live-products-list');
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
                    ${p.sizes.map(s => `<option value="${s}">${s}</option>`).join('')}
                </select>
                <button onclick="addToCart(${p.id}, 'live-size-${p.id}')" ${p.stock <= 0 ? 'disabled' : ''}>
                    ${p.stock > 0 ? 'Ajouter' : 'Épuisé'}
                </button>
            </div>
        </div>
    `).join('');

    // Catalogue complet
    const grid = document.getElementById('products-grid');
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
                    ${p.sizes.map(s => `<option value="${s}">${s}</option>`).join('')}
                </select>
                <button onclick="addToCart(${p.id}, 'cat-size-${p.id}')" ${p.stock <= 0 ? 'disabled' : ''}>
                    ${p.stock > 0 ? 'Ajouter' : 'Épuisé'}
                </button>
            </div>
        </div>
    `).join('');
}

// --- PANIER & COMMANDE AVEC ENVOI EMAIL ---
function addToCart(productId, selectId) {
    const product = products.find(p => p.id === productId);
    const selectedSize = document.getElementById(selectId).value;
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
                <div><strong>${item.name}</strong> (Taille ${item.selectedSize})<br><small>Réf: #${item.liveRef} — ${item.price.toFixed(2)} €</small></div>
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
    if (!clientName || !clientEmail || !clientPhone || !clientAddress) {
        return alert("Veuillez remplir tous les champs obligatoires (*).");
    }

    const btn = document.getElementById('btn-submit-order');
    btn.innerText = "Envoi en cours...";
    btn.disabled = true;

    const orderNumber = `TIK-${Math.floor(1000 + Math.random() * 9000)}`;
    const total = cart.reduce((sum, item) => sum + item.price, 0);
    const itemsSummary = cart.map(i => `${i.name} [Taille: ${i.selectedSize}] (#${i.liveRef})`).join(' | ');

    // Déduction stocks
    cart.forEach(cartItem => {
        const prod = products.find(p => p.id === cartItem.id);
        if (prod && prod.stock > 0) prod.stock -= 1;
    });

    // Sauvegarde locale
    orders.unshift({
        orderNumber,
        date: new Date().toLocaleString('fr-FR'),
        clientName,
        clientEmail,
        clientPhone,
        clientAddress,
        items: [itemsSummary],
        total,
        status: "En attente"
    });
    saveData();

    // Envoi automatique par e-mail via FormSubmit (si l'e-mail est configuré)
    if (BOUTIQUE_EMAIL !== "VOTRE_EMAIL@GMAIL.COM") {
        try {
            await fetch(`https://formsubmit.co{BOUTIQUE_EMAIL}`, {
                method: "POST",
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({
                    _subject: `🛍️ Nouvelle Commande Live ${orderNumber} - ${clientName}`,
                    Numero_Commande: orderNumber,
                    Client: clientName,
                    Email_Client: clientEmail,
                    Telephone: clientPhone,
                    Adresse: clientAddress,
                    Articles: itemsSummary,
                    Total: total.toFixed(2) + " €"
                })
            });
        } catch (e) {
            console.log("Envoi e-mail en attente de réseau.");
        }
    }

    renderStore();
    cart = [];
    updateCartUI();
    toggleCart();
    btn.innerText = "Valider la commande";
    btn.disabled = false;

    alert(`✅ Commande validée !\nVotre numéro de commande Live est : ${orderNumber}\nNotez ce numéro pour le Live TikTok !`);
}

// --- ESPACE ADMINISTRATEUR & ASSISTANT IA ---
function openAdminLogin() {
    const pwd = prompt("Mot de passe Administrateur :");
    if (pwd === ADMIN_PASSWORD) {
        document.getElementById('admin-modal').style.display = 'flex';
        renderAdmin();
    } else if (pwd !== null) {
        alert("Mot de passe incorrect !");
    }
}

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

    // Assistant IA
    const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
    const pendingCount = orders.filter(o => o.status === "En attente").length;
    const lowStock = products.filter(p => p.stock <= 2).map(p => p.name);
    
    let aiMessage = `Chiffre d'affaires : <strong>${totalRevenue.toFixed(2)} €</strong> (${orders.length} commande(s)). `;
    aiMessage += pendingCount > 0 ? `<strong>${pendingCount} commande(s) à préparer</strong>. ` : `Toutes les commandes sont traitées. `;
    if (lowStock.length > 0) aiMessage += `⚠️ Stock critique sur : <strong>${lowStock.join(', ')}</strong>.`;
    document.getElementById('ai-summary').innerHTML = aiMessage;

    // Commandes
    const ordersList = document.getElementById('admin-orders-list');
    ordersList.innerHTML = orders.length === 0 ? "<p>Aucune commande enregistrée.</p>" : orders.map((o, idx) => `
        <div class="admin-card">
            <div>

/* =====================================================================
   DISCOUNT LIVE — prix d'achat, marges, TVA, prix conseillé, promo max.
   Les prix d'achat sont dans une table protégée (produits_couts) que
   seul un compte admin peut lire : jamais visibles par les clientes.
   ===================================================================== */
(function () {
  if (typeof sb === 'undefined' || !sb) return;
  var R = { tva_pct: 20, marge_min_pct: 35, marge_cible_pct: 45, coef_conseille: 2.5, frais_commande: 1.5, commission_pct: 1.5, commission_fixe: 0.25 };
  var couts = {};            // produit_id -> { prix_achat_ht, frais_ht, fournisseur }
  var chargeOk = false;
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { v = String(v == null ? '' : v).replace(',', '.').trim(); return v === '' ? null : Number(v); }
  function eur(v) { return (Math.round(v * 100) / 100).toFixed(2).replace('.', ',') + ' €'; }
  function adminOk() { var d = document.getElementById('a-dash'); return d && d.style.display === 'block'; }

  async function charger() {
    var a = await sb.from('reglages_marge').select('*').eq('id', 1).maybeSingle();
    if (a.data) Object.keys(R).forEach(function (k) { R[k] = Number(a.data[k]); });
    var b = await sb.from('produits_couts').select('*');
    if (b.data) { couts = {}; b.data.forEach(function (c) { couts[c.produit_id] = c; }); }
    chargeOk = !a.error && !!a.data && !b.error;
  }

  /* ---------- Calculs ---------- */
  function calcul(prixTTC, achat, fraisPiece) {
    var t = R.tva_pct / 100, c = R.commission_pct / 100, m = R.marge_min_pct / 100;
    var cout = achat + (fraisPiece || 0) + R.frais_commande + R.commission_fixe; // coûts fixes par vente
    var r = { cout: cout };
    if (prixTTC) {
      r.ht = prixTTC / (1 + t); r.tva = prixTTC - r.ht; r.commission = prixTTC * c + R.commission_fixe;
      r.marge = r.ht - achat - (fraisPiece || 0) - R.frais_commande - r.commission;
      r.taux = r.ht ? r.marge / r.ht * 100 : 0;                // taux de marque (marge / prix HT)
      r.coef = achat ? r.ht / achat : 0;
    }
    var base = achat + (fraisPiece || 0) + R.frais_commande + R.commission_fixe;
    r.seuil = base / (1 / (1 + t) - c);                          // prix TTC où la marge = 0
    r.min = (1 - m) / (1 + t) - c > 0 ? base / ((1 - m) / (1 + t) - c) : null; // prix TTC mini pour garder la marge mini
    function rond90(x) { return Math.round((Math.ceil(x + 0.10 - 1e-9) - 0.10) * 100) / 100; }          // 31,20 → 31,90
    r.conseille = rond90(achat * R.coef_conseille * (1 + t));
    if (r.min && r.conseille < r.min) r.conseille = rond90(r.min);
    if (prixTTC) {
      r.promoMax = r.min ? Math.max(0, Math.floor((1 - r.min / prixTTC) * 100)) : 0;
      r.promoPerte = Math.max(0, Math.floor((1 - r.seuil / prixTTC) * 100));
    }
    return r;
  }

  function couleur(r) { return r.marge <= 0 ? '#c62828' : (r.taux < R.marge_min_pct ? '#d84315' : (r.taux < R.marge_cible_pct ? '#b26a00' : '#2e7d32')); }

  /* ---------- Bloc dans le formulaire produit ---------- */
  function installerBloc() {
    var prix = document.getElementById('np-price');
    if (!prix || document.getElementById('dl-marge')) return;
    var box = document.createElement('div');
    box.id = 'dl-marge';
    box.style.cssText = 'margin:8px 0 10px;padding:12px;border:1px dashed #b98a8f;border-radius:10px;background:#fffafa';
    box.innerHTML =
      '<p style="font-size:13px;font-weight:700;margin:0 0 6px">💰 Prix d\'achat & marge <span style="font-weight:400;color:#777">— visible dans l\'admin seulement</span></p>' +
      '<div style="display:flex;gap:6px"><input type="number" step="0.01" min="0" id="np-achat" class="inp" style="margin:0;flex:1" placeholder="Prix d\'achat HT (€)">' +
      '<input type="number" step="0.01" min="0" id="np-frais" class="inp" style="margin:0;flex:1" placeholder="Frais en + par pièce HT"></div>' +
      '<input type="text" id="np-fournisseur" class="inp" maxlength="120" style="margin:6px 0 0" placeholder="Fournisseur (facultatif)">' +
      '<div id="dl-marge-res" style="font-size:13px;line-height:1.55;margin-top:8px"></div>' +
      '<details style="margin-top:8px;font-size:12px"><summary style="cursor:pointer">⚙️ Réglages du calcul</summary><div id="dl-marge-reg" style="margin-top:6px"></div></details>';
    prix.insertAdjacentElement('beforebegin', box);   // juste au-dessus du prix de vente
    ['np-price', 'np-achat', 'np-frais'].forEach(function (id) { document.getElementById(id).addEventListener('input', afficher); });
    afficherReglages(); afficher();
  }

  function afficher() {
    var zone = document.getElementById('dl-marge-res'); if (!zone) return;
    var achat = num(document.getElementById('np-achat').value), frais = num(document.getElementById('np-frais').value) || 0;
    var prix = num(document.getElementById('np-price').value);
    if (achat == null) { zone.innerHTML = '<span style="color:#777">Entre le prix d\'achat pour voir la marge, le prix conseillé et la promo possible.</span>'; return; }
    var r = calcul(prix, achat, frais);
    var h = '';
    if (prix) {
      var coul = couleur(r), etat = r.marge <= 0 ? '⛔ Vente à perte' : (r.taux < R.marge_min_pct ? '⚠️ Sous votre marge mini (' + R.marge_min_pct + ' %)' :
        (r.taux < R.marge_cible_pct ? '🟡 Correct, mais sous votre marge visée (' + R.marge_cible_pct + ' %) : à garder pour les promos' : '✅ Bonne marge (objectif ' + R.marge_cible_pct + ' % atteint)'));
      h += '<div style="padding:8px;border-radius:8px;background:#fff;border:1px solid #eee">' +
        '<div>Prix de vente : <strong>' + eur(prix) + ' TTC</strong> = ' + eur(r.ht) + ' HT' + (R.tva_pct ? ' + ' + eur(r.tva) + ' de TVA' : ' (pas de TVA)') + '</div>' +
        '<div>Coûts par vente : achat ' + eur(achat) + (frais ? ' + frais ' + eur(frais) : '') + ' + emballage ' + eur(R.frais_commande) + ' + paiement ' + eur(r.commission) + '</div>' +
        '<div style="font-size:15px;color:' + coul + ';font-weight:700;margin-top:4px">Marge nette : ' + eur(r.marge) + ' (' + r.taux.toFixed(0) + ' % du prix HT · coef ×' + r.coef.toFixed(2) + ')</div>' +
        '<div style="color:' + coul + ';font-weight:700">' + etat + '</div></div>';
    }
    h += '<div style="margin-top:6px">📉 Prix minimum (marge mini ' + R.marge_min_pct + ' %) : <strong>' + (r.min ? eur(r.min) : '—') + ' TTC</strong></div>' +
      '<div>🚫 À perte en dessous de : <strong>' + eur(r.seuil) + ' TTC</strong></div>' +
      '<div>💡 Prix conseillé (achat ×' + R.coef_conseille + ') : <strong>' + eur(r.conseille) + ' TTC</strong> ' +
      '<button type="button" class="btn" id="dl-prix-conseil" style="padding:3px 8px;font-size:11px">Utiliser</button></div>';
    if (prix) h += '<div style="margin-top:4px">🏷️ Promo possible en gardant votre marge mini : <strong>jusqu\'à -' + r.promoMax + ' %</strong> (soit ' + eur(prix * (1 - r.promoMax / 100)) + ')<br>' +
      '<span style="color:#777">Au-delà de -' + r.promoPerte + ' %, vous vendez à perte.</span></div>';
    zone.innerHTML = h;
    var bt = document.getElementById('dl-prix-conseil');
    if (bt) bt.onclick = function () { var p = document.getElementById('np-price'); p.value = r.conseille.toFixed(2); p.setAttribute('data-dl-modifie', '1'); afficher(); };
  }

  function afficherReglages() {
    var z = document.getElementById('dl-marge-reg'); if (!z) return;
    var champs = [['tva_pct', 'TVA (%) — mettez 0 si vous êtes en franchise de TVA (micro-entreprise)'], ['marge_cible_pct', 'Marge visée au prix normal (% du prix HT)'], ['marge_min_pct', 'Marge minimum, même en promo (% du prix HT)'],
      ['coef_conseille', 'Coefficient : prix HT conseillé = achat HT × ce nombre (2,5 → environ ×3 en TTC)'], ['frais_commande', 'Emballage + étiquette par commande (€)'],
      ['commission_pct', 'Commission du paiement (%)'], ['commission_fixe', 'Commission fixe par paiement (€)']];
    z.innerHTML = champs.map(function (c) {
      return '<label style="display:block;margin-bottom:4px">' + c[1] + '<input type="number" step="0.01" min="0" class="inp" data-reg="' + c[0] + '" value="' + R[c[0]] + '" style="margin:2px 0 0"></label>';
    }).join('') + '<button type="button" class="btn" id="dl-reg-ok" style="width:100%">Enregistrer les réglages</button>';
    z.querySelectorAll('[data-reg]').forEach(function (i) { i.addEventListener('input', function () { R[i.dataset.reg] = num(i.value) || 0; afficher(); }); });
    document.getElementById('dl-reg-ok').onclick = async function () {
      var maj = {}; z.querySelectorAll('[data-reg]').forEach(function (i) { maj[i.dataset.reg] = num(i.value) || 0; });
      var r = await sb.from('reglages_marge').update(maj).eq('id', 1);
      if (r.error) return toast('Erreur : ' + r.error.message);
      z.querySelectorAll('[data-reg]').forEach(function (i) { i.removeAttribute('data-dl-modifie'); });
      toast('Réglages enregistrés'); afficher(); if (typeof refreshAdmin === 'function') refreshAdmin();
    };
  }

  /* ---------- Enregistrement / modification d'un produit ---------- */
  var saveOrig = window.saveProduct;
  if (typeof saveOrig === 'function') {
    window.saveProduct = async function () {
      var achat = num((document.getElementById('np-achat') || {}).value);
      var frais = num((document.getElementById('np-frais') || {}).value) || 0;
      var four = ((document.getElementById('np-fournisseur') || {}).value || '').trim();
      var idx = typeof editProdIndex !== 'undefined' ? editProdIndex : -1;
      var dbId = idx >= 0 && prods[idx] ? prods[idx].db_id : null;
      var avant = prods.length;
      if (await saveOrig.apply(this, arguments) === false) return false; // rien enregistré : on garde la saisie
      if (!dbId && prods.length > avant) dbId = prods[0].db_id;
      if (achat != null && dbId) {
        var r = await sb.from('produits_couts').upsert({ produit_id: dbId, prix_achat_ht: achat, frais_ht: frais, fournisseur: four || null, maj_le: new Date().toISOString() });
        if (r.error) toast('Prix d\'achat non enregistré : ' + r.error.message);
        else couts[dbId] = { prix_achat_ht: achat, frais_ht: frais, fournisseur: four };
      }
      ['np-achat', 'np-frais', 'np-fournisseur'].forEach(function (id) { var el = document.getElementById(id); if (el) { el.value = ''; el.removeAttribute('data-dl-modifie'); } });
      afficher(); if (typeof refreshAdmin === 'function') refreshAdmin();
    };
  }
  var editOrig = window.editProd;
  if (typeof editOrig === 'function') {
    window.editProd = function (i) {
      editOrig.apply(this, arguments);
      installerBloc();
      var p = prods[i], c = p && couts[p.db_id];
      document.getElementById('np-achat').value = c ? Number(c.prix_achat_ht) : '';
      document.getElementById('np-frais').value = c && Number(c.frais_ht) ? Number(c.frais_ht) : '';
      document.getElementById('np-fournisseur').value = c && c.fournisseur ? c.fournisseur : '';
      afficher();
    };
  }

  /* ---------- Marge affichée dans la liste des produits (admin) ---------- */
  var refreshOrig = window.refreshAdmin;
  if (typeof refreshOrig === 'function') {
    window.refreshAdmin = function () {
      refreshOrig.apply(this, arguments);
      var liste = document.getElementById('a-prods'); if (!liste || typeof prods === 'undefined') return;
      liste.querySelectorAll(':scope > .row').forEach(function (row, i) {
        var p = prods[i], c = p && couts[p.db_id]; if (!c || row.querySelector('.dl-m')) return;
        var r = calcul(Number(p.prix), Number(c.prix_achat_ht), Number(c.frais_ht));
        var s = document.createElement('div'); s.className = 'dl-m';
        s.style.cssText = 'font-size:11px;font-weight:700;color:' + couleur(r);
        s.textContent = 'Achat ' + eur(Number(c.prix_achat_ht)) + ' HT · marge ' + eur(r.marge) + ' (' + r.taux.toFixed(0) + ' %) · promo max -' + r.promoMax + ' %';
        var span = row.querySelector('span'); if (span) span.appendChild(s);
      });
    };
  }

  /* ---------- Alerte sur les codes promo trop forts ---------- */
  function verifPromo() {
    var inp = document.getElementById('pr-pct'); if (!inp) return;
    var z = document.getElementById('dl-promo-alerte');
    if (!z) { z = document.createElement('div'); z.id = 'dl-promo-alerte'; z.style.cssText = 'font-size:12px;margin:-4px 0 8px'; inp.insertAdjacentElement('afterend', z); }
    var pct = num(inp.value); if (!pct) { z.textContent = ''; return; }
    var perte = [], sous = [];
    prods.forEach(function (p) {
      var c = couts[p.db_id]; if (!c) return;
      var r = calcul(Number(p.prix), Number(c.prix_achat_ht), Number(c.frais_ht));
      if (pct > r.promoPerte) perte.push(p.nom); else if (pct > r.promoMax) sous.push(p.nom);
    });
    z.style.color = perte.length ? '#c62828' : (sous.length ? '#b26a00' : '#2e7d32');
    z.textContent = perte.length ? '⛔ À perte sur : ' + perte.join(', ') : (sous.length ? '⚠️ Sous votre marge mini sur : ' + sous.join(', ') : '✅ Cette remise garde votre marge mini sur toutes les pièces renseignées.');
  }

  /* ---------- Pour le Mode live : marge d'un prix remisé ---------- */
  window.dlMarge = function (ref, prixTTC) {
    if (!chargeOk || typeof prods === 'undefined') return null;
    var p = prods.find(function (x) { return x.id === ref; }); if (!p) return null;
    var c = couts[p.db_id]; if (!c) return { inconnu: true };
    var r = calcul(prixTTC, Number(c.prix_achat_ht), Number(c.frais_ht));
    var base = calcul(Number(p.prix), Number(c.prix_achat_ht), Number(c.frais_ht));
    r.couleur = couleur(r);
    r.niveau = r.marge <= 0 ? 'perte' : (r.taux < R.marge_min_pct ? 'sous_min' : (r.taux < R.marge_cible_pct ? 'correct' : 'bon'));
    r.promoMaxCatalogue = base.promoMax; r.promoPerteCatalogue = base.promoPerte;
    r.eur = eur; r.R = R;
    return r;
  };

  /* ---------- Démarrage quand l'admin est ouvert (réessaie tant que ça n'a pas marché) ---------- */
  var enCours = false, dernierEssai = 0, ui = false;
  setInterval(async function () {
    if (!adminOk()) { chargeOk = false; ui = false; return; }
    if (chargeOk || enCours || Date.now() - dernierEssai < 3000) return;
    enCours = true; dernierEssai = Date.now();
    try {
      var s = await sb.auth.getSession();                  // on attend que la connexion admin soit prête
      if (s && s.data && s.data.session) await charger();
    } catch (er) { chargeOk = false; }
    enCours = false;
    if (!chargeOk) return;
    if (!ui) {
      ui = true;
      installerBloc(); afficherReglages();
      var pr = document.getElementById('pr-pct'); if (pr && !pr.dataset.dlM) { pr.dataset.dlM = '1'; pr.addEventListener('input', verifPromo); }
    }
    afficher();
    document.dispatchEvent(new Event('dl-marges-pretes'));
    if (typeof refreshAdmin === 'function') refreshAdmin();
  }, 1000);
})();

/* =====================================================================
   DISCOUNT LIVE — catégories : lecture pour la boutique, gestion dans l'admin
   (créer, renommer, ranger, supprimer, choisir les pièces).
   À charger après plus.js et avant collection.js.
   ===================================================================== */
(function () {
  if (window.dlCategoriesPret) return;
  window.dlCategoriesPret = true;
  function $(id) { return document.getElementById(id); }
  function simple(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  function mienne(p, c) { return (p.cats || []).indexOf(c.id) >= 0; }

  /* ---------- 1. Lecture ---------- */
  var cats = getDB('dl_categories', []); if (!Array.isArray(cats)) cats = [];
  window.dlCategories = function () { return cats; };
  // catégories d'une pièce ; si aucune n'est cochée, on devine d'après son nom
  window.dlCatsDe = function (p) {
    var l = cats.filter(function (c) { return mienne(p, c); }); if (l.length) return l;
    var g = window.dlGenreNom ? dlGenreNom(p.nom) : '';
    return g ? cats.filter(function (c) { return c.role === g; }).slice(0, 1) : [];
  };
  window.dlRoleCategorie = function (p) { var c = cats.find(function (x) { return x.role && mienne(p, x); }); return c ? c.role : ''; };
  async function charger() {
    if (typeof sb === 'undefined' || !sb) return;
    var r = await sb.from('categories').select('id,nom,role,ordre').order('ordre').order('id');
    if (r.error || !r.data) return;
    var change = JSON.stringify(r.data) !== JSON.stringify(cats);
    cats = r.data; setDB('dl_categories', cats);
    if (change) renderAll();
    majAdmin();
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !edition) charger(); });

  if (!$('t-prods')) { charger(); return; } // page sans admin

  /* ---------- 2. Style (nouveaux éléments seulement) ---------- */
  var st = document.createElement('style');
  st.textContent =
    '.dl-cat-bloc{margin:12px 0;padding:14px;border:1px solid #E5DFD5;border-radius:14px;background:#FAF8F5}' +
    '.dl-cat-bloc h4{font:700 14px Lato,sans-serif;margin:0 0 4px}.dl-cat-bloc p{font-size:12px;color:#555;margin:0 0 10px}' +
    '.dl-cat-puces{display:flex;flex-wrap:wrap;gap:8px}' +
    '.dl-cat-puces button{min-height:42px;padding:0 15px;border-radius:999px;border:1px solid #D9CFC4;background:#fff;color:#231F20;font:700 13px Lato,sans-serif;cursor:pointer}' +
    '.dl-cat-puces button[aria-pressed=true]{background:#231F20;border-color:#231F20;color:#fff}.dl-cat-puces button.neuf{border-style:dashed;color:#9E4758}' +
    '.dl-cat-ligne{padding:12px 0;border-top:1px solid #EAE3DA}.dl-cat-ligne:first-child{border-top:0}' +
    '.dl-cat-ligne header{all:unset;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.dl-cat-ligne header>span{flex:1 1 130px;min-width:0;font-size:14px}.dl-cat-ligne small{display:block;font-size:12px;color:#6b5a55}' +
    '.dl-cat-ligne .btn,.dl-cat-saisie .btn{min-height:40px;padding:0 13px}.dl-cat-ligne .clair{background:#fff;color:#231F20;border-color:#D9CFC4}.dl-cat-ligne .rouge{background:var(--rose);border-color:var(--rose);color:#fff}' +
    '@media(max-width:640px){.dl-cat-ligne header>span{flex-basis:100%}.dl-cat-ligne header .btn{flex:1 1 0;padding:0 4px;letter-spacing:.2px}}' +
    '.dl-cat-saisie{display:flex;gap:8px;margin:10px 0}.dl-cat-saisie .inp{margin:0!important;flex:1;min-width:0}' +
    '.dl-cat-bloc button:focus-visible{outline:2px solid var(--rose);outline-offset:2px}';
  document.head.appendChild(st);

  /* ---------- 3. Dans la fiche produit : cocher une ou plusieurs catégories ---------- */
  var choisies = [], aLaMain = false, saisieNeuve = false;
  var fiche = document.createElement('div'); fiche.id = 'dl-cat-fiche'; fiche.className = 'dl-cat-bloc';
  $('np-name').insertAdjacentElement('afterend', fiche);
  function deviner() { // tant qu'elle n'a rien touché, la catégorie suit le nom de la pièce
    if (aLaMain) return;
    var g = dlGenreNom($('np-name').value), c = g && cats.find(function (x) { return x.role === g; });
    choisies = c ? [c.id] : []; dessinerFiche();
  }
  function dessinerFiche() {
    if (fiche.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // en train d'écrire
    fiche.innerHTML = '<h4>🏷️ Catégories</h4><p>Cochez où ranger la pièce (une ou plusieurs). Proposée d\'après le nom.</p><div class="dl-cat-puces">' +
      cats.map(function (c) { return '<button type="button" data-id="' + c.id + '" aria-pressed="' + (choisies.indexOf(c.id) >= 0) + '">' + esc(c.nom) + '</button>'; }).join('') +
      '<button type="button" class="neuf" data-neuf="1">+ Nouvelle</button></div>' +
      (saisieNeuve ? '<div class="dl-cat-saisie"><input type="text" class="inp" maxlength="40" aria-label="Nom de la nouvelle catégorie" placeholder="Ex : Soirée"><button type="button" class="btn" data-creer="1">Créer</button></div>' : '');
  }
  async function creerDepuisFiche() {
    var c = await creer(fiche.querySelector('input').value); if (!c) return;
    saisieNeuve = false; aLaMain = true; choisies = choisies.concat(c.id); document.activeElement.blur(); dessinerFiche();
  }
  fiche.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.neuf) { saisieNeuve = !saisieNeuve; dessinerFiche(); if (saisieNeuve) fiche.querySelector('input').focus(); return; }
    if (b.dataset.creer) { creerDepuisFiche(); return; }
    var id = Number(b.dataset.id), i = choisies.indexOf(id); aLaMain = true;
    if (i >= 0) choisies.splice(i, 1); else choisies.push(id);
    dessinerFiche();
  });
  fiche.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); creerDepuisFiche(); } });
  $('np-name').addEventListener('input', deviner);
  window.dlCatsChoisies = function () { return choisies.filter(function (id) { return cats.some(function (c) { return c.id === id; }); }); }; // lu par saveProduct
  function viderFiche() { choisies = []; aLaMain = false; saisieNeuve = false; if (fiche.contains(document.activeElement)) document.activeElement.blur(); dessinerFiche(); }
  window.dlCatsVider = viderFiche;
  var editOrig = window.editProd;
  window.editProd = function (i) {
    var r = editOrig.apply(this, arguments), p = prods[i]; if (!p) return r;
    viderFiche(); choisies = (p.cats || []).slice(); aLaMain = choisies.length > 0; if (!aLaMain) deviner(); else dessinerFiche();
    return r;
  };
  var saveOrig = window.saveProduct;
  window.saveProduct = async function () { var r = await saveOrig.apply(this, arguments); if (r !== false) { viderFiche(); majAdmin(); } return r; };

  /* ---------- 4. Gérer les catégories ---------- */
  var edition = 0, brouillon = [], occupee = false; // edition : catégorie ouverte ; brouillon : pièces cochées dedans
  var bloc = document.createElement('div'); bloc.id = 'dl-cat-gerer'; bloc.className = 'dl-cat-bloc';
  bloc.innerHTML = '<h4>🏷️ Gérer les catégories</h4><p>Elles apparaissent dans le filtre de la collection, dans cet ordre. Une catégorie sans pièce reste cachée aux clientes.</p>' +
    '<div class="dl-cat-saisie"><input type="text" id="dl-cat-nom" class="inp" maxlength="40" aria-label="Nom de la nouvelle catégorie" placeholder="Nouvelle catégorie (ex : Soirée)"><button type="button" class="btn" data-act="creer">Créer</button></div><div id="dl-cat-liste"></div>';
  $('a-prods').insertAdjacentElement('beforebegin', bloc);
  function pieces(c) { return prods.filter(function (p) { return mienne(p, c); }); }
  function majAdmin() {
    dessinerFiche(); if (edition) return;
    var sans = prods.filter(function (p) { return !(p.cats || []).length; });
    $('dl-cat-liste').innerHTML = cats.map(function (c, i) {
      var n = pieces(c).length;
      return '<div class="dl-cat-ligne" data-id="' + c.id + '"><header><span><strong>' + esc(c.nom) + '</strong><small>' + (n ? n + ' pièce' + (n > 1 ? 's' : '') : 'Aucune pièce, cachée aux clientes') + '</small></span>' +
        (i ? '<button type="button" class="btn clair" data-act="monter" aria-label="Monter ' + esc(c.nom) + '">Monter</button>' : '') +
        '<button type="button" class="btn" data-act="modifier">Modifier</button><button type="button" class="btn rouge" data-act="supprimer">Supprimer</button></header></div>';
    }).join('') + (sans.length ? '<p style="margin:10px 0 0">Sans catégorie : ' + sans.map(function (p) { return esc(p.nom); }).join(', ') + '</p>' : '');
  }
  function ouvrir(c) {
    edition = 0; majAdmin(); edition = c.id; brouillon = pieces(c).map(function (p) { return p.db_id; });
    var l = bloc.querySelector('.dl-cat-ligne[data-id="' + c.id + '"]');
    l.innerHTML = '<div class="dl-cat-saisie" style="margin-top:0"><input type="text" class="inp" maxlength="40" aria-label="Nom de la catégorie" value="' + esc(c.nom) + '"></div>' +
      '<p>Touchez les pièces à mettre dans cette catégorie :</p><div class="dl-cat-puces">' + prods.filter(function (p) { return p.db_id; }).map(function (p) {
        return '<button type="button" data-piece="' + p.db_id + '" aria-pressed="' + (brouillon.indexOf(p.db_id) >= 0) + '">' + esc(p.nom) + '</button>'; }).join('') + '</div>' +
      '<div class="dl-cat-saisie" style="margin-bottom:0"><button type="button" class="btn" style="flex:1" data-act="enregistrer">Enregistrer</button><button type="button" class="btn clair" data-act="annuler">Annuler</button></div>';
  }
  function erreur(e) { toast(e.code === '23505' ? 'Cette catégorie existe déjà' : 'Non enregistré : ' + e.message); }
  function propre(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  async function creer(nom) {
    nom = propre(nom); if (!nom) { toast('Donnez un nom à la catégorie'); return null; }
    if (!sb) return null;
    var max = cats.reduce(function (m, c) { return Math.max(m, c.ordre); }, 0);
    var r = await sb.from('categories').insert([{ nom: nom, role: roleDe(nom), ordre: max + 1 }]).select('id,nom,role,ordre');
    if (r.error) { erreur(r.error); return null; }
    cats = cats.concat(r.data[0]); setDB('dl_categories', cats); majAdmin(); renderAll(); toast('Catégorie « ' + nom + ' » créée');
    return r.data[0];
  }
  function roleDe(nom) { // sert à « Complétez le look » : « Jupes » se comporte comme un bas, « Soirée » n'a pas de rôle
    var n = simple(nom), m = /^(hauts?|bas|accessoires?)\b/.exec(n);
    return m ? { h: 'haut', b: 'bas', a: 'plus' }[m[1][0]] : (dlGenreNom(nom) || null);
  }
  async function enregistrer(c, nom) {
    nom = propre(nom); if (!nom) return toast('Donnez un nom à la catégorie');
    if (nom !== c.nom) {
      var maj = { nom: nom, role: roleDe(nom) }, r = await sb.from('categories').update(maj).eq('id', c.id).select('id');
      if (r.error) return erreur(r.error);
      if (!r.data || !r.data.length) return toast('Non enregistré : reconnectez-vous à l\'admin');
      Object.assign(c, maj);
    }
    var rates = 0;
    for (var i = 0; i < prods.length; i++) { // seulement les pièces qui changent ; le stock n'est jamais touché
      var p = prods[i], dedans = brouillon.indexOf(p.db_id) >= 0; if (!p.db_id || dedans === mienne(p, c)) continue;
      var liste = dedans ? (p.cats || []).concat(c.id) : p.cats.filter(function (x) { return x !== c.id; });
      var q = await sb.from('produits').update({ categorie_ids: liste }).eq('id', p.db_id).select('id');
      if (q.error || !q.data || !q.data.length) rates++; else p.cats = liste;
    }
    fini(rates ? rates + ' pièce(s) non enregistrée(s), réessayez' : 'Catégorie enregistrée');
  }
  function fini(message) { edition = 0; setDB('dl_categories', cats); setDB('dl_prods', prods); majAdmin(); renderAll(); if (message) toast(message); }
  async function supprimer(c) {
    var n = pieces(c).length;
    if (!confirm('Supprimer la catégorie « ' + c.nom + ' » ?\n\n' + (n ? 'Ses ' + n + ' pièce(s) restent en vente, elles sont seulement retirées de cette catégorie.' : 'Aucune pièce n\'est dedans.'))) return;
    var r = await sb.from('categories').delete().eq('id', c.id).select('id');
    if (r.error) return erreur(r.error);
    if (!r.data || !r.data.length) return toast('Non supprimé : reconnectez-vous à l\'admin');
    cats = cats.filter(function (x) { return x.id !== c.id; }); choisies = choisies.filter(function (x) { return x !== c.id; });
    prods.forEach(function (p) { p.cats = (p.cats || []).filter(function (x) { return x !== c.id; }); });
    fini('Catégorie supprimée');
  }
  async function monter(c) {
    var i = cats.indexOf(c); if (i < 1) return;
    var l = cats.slice(); l.splice(i, 1); l.splice(i - 1, 0, c);
    for (var k = 0; k < l.length; k++) if (l[k].ordre !== k + 1) {
      var r = await sb.from('categories').update({ ordre: k + 1 }).eq('id', l[k].id); if (r.error) return erreur(r.error);
      l[k].ordre = k + 1;
    }
    cats = l; fini('');
  }
  async function agir(b) {
    var act = b.dataset.act, l = b.closest('.dl-cat-ligne'), c = l && cats.find(function (x) { return x.id === Number(l.dataset.id); });
    if (act === 'annuler') { edition = 0; majAdmin(); return; }
    if (!sb) return;
    if (act === 'creer') { edition = 0; var n = await creer($('dl-cat-nom').value); if (n) { $('dl-cat-nom').value = ''; ouvrir(n); } }
    else if (!c) return;
    else if (act === 'modifier') ouvrir(c);
    else if (act === 'enregistrer') await enregistrer(c, l.querySelector('input').value);
    else if (act === 'supprimer') { edition = 0; await supprimer(c); }
    else if (act === 'monter') { edition = 0; await monter(c); }
  }
  bloc.addEventListener('click', async function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.piece) {
      var id = Number(b.dataset.piece), i = brouillon.indexOf(id);
      if (i >= 0) brouillon.splice(i, 1); else brouillon.push(id);
      b.setAttribute('aria-pressed', i < 0); return;
    }
    if (occupee) return; // pas de double appui pendant l'enregistrement
    occupee = true; try { await agir(b); } catch (e) { toast('Connexion interrompue, réessayez'); } finally { occupee = false; }
  });
  bloc.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter' || ev.target.tagName !== 'INPUT') return; ev.preventDefault();
    var b = ev.target.id === 'dl-cat-nom' ? bloc.querySelector('[data-act=creer]') : bloc.querySelector('[data-act=enregistrer]'); if (b) b.click();
  });
  var refreshOrig = window.refreshAdmin;
  window.refreshAdmin = function () { var r = refreshOrig.apply(this, arguments); majAdmin(); return r; };

  majAdmin(); charger();
})();

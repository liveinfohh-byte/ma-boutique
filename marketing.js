/* =====================================================================
   DISCOUNT LIVE — marketing : avis clientes, newsletter, liens directs.
   Chargé après script.js. Nouveaux éléments uniquement (style existant intact).
   ===================================================================== */
(function () {
  function e(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, ''); }
  function client() { return (typeof sb !== 'undefined' && sb) ? sb : null; }

  var st = document.createElement('style');
  st.textContent =
    '#dl-avis{max-width:900px;margin:24px auto 0;padding:0 14px}' +
    '#dl-avis h2{text-align:center;margin-bottom:6px}' +
    '.dl-avis-moy{text-align:center;font-size:14px;color:#5b4a46;margin-bottom:14px}' +
    '.dl-etoiles{color:#c8a96e;letter-spacing:2px}' +
    '.dl-avis-liste{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}' +
    '.dl-avis-item p{font-style:italic;margin:6px 0;line-height:1.5}' +
    '.dl-avis-item small{color:#6b5a55;font-weight:700}' +
    '.dl-avis-form{margin-top:14px}' +
    '.dl-avis-form summary{cursor:pointer;font-weight:700;text-align:center;padding:10px}' +
    '.dl-news{max-width:520px;margin:18px auto 14px;padding:0 14px;text-align:center}' +
    '.dl-news p{font-size:13px;margin-bottom:8px}' +
    '.dl-news-row{display:flex;gap:8px}.dl-news-row .inp{margin:0;flex:1;min-width:0}' +
    '.dl-news small{display:block;font-size:11px;color:#6b5a55;margin-top:6px;line-height:1.4}';
  document.head.appendChild(st);

  /* ---------- 1. Liens directs : /?produit=REF et /#compte, #panier, #code ---------- */
  function routage() {
    var pages = { '#compte': 'p-client', '#panier': 'p-cart', '#code': 'p-code-live', '#collection': 'p-shop' };
    if (pages[location.hash] && typeof showPage === 'function') showPage(pages[location.hash]);
    var ref = new URLSearchParams(location.search).get('produit');
    if (!ref) return;
    var essais = 0;
    (function attendre() {
      if (typeof prods !== 'undefined' && prods.some(function (p) { return p.id === ref; }) && typeof openDetail === 'function') {
        if (!window.__dlOuvert) { window.__dlOuvert = true; openDetail(ref); }
      } else if (essais++ < 40) setTimeout(attendre, 250);
    })();
  }

  /* ---------- 2. Avis clientes ---------- */
  function sectionAvis() {
    if (document.getElementById('dl-avis')) return;
    var faq = Array.from(document.querySelectorAll('h2')).find(function (h) { return /Questions Fr/.test(h.textContent); });
    var ancre = faq ? faq.parentNode : document.querySelector('footer');
    if (!ancre) return;
    var s = document.createElement('section');
    s.id = 'dl-avis'; s.hidden = true; // caché tant qu'aucun avis n'est publié (sauf si une cliente vient en laisser un)
    s.innerHTML =
      '<h2>Vos avis</h2><div class="dl-avis-moy" id="dl-avis-moy"></div>' +
      '<div class="dl-avis-liste" id="dl-avis-liste"></div>' +
      '<details class="box dl-avis-form"><summary>Laisser un avis</summary>' +
      '<input id="av-pseudo" class="inp" maxlength="60" placeholder="Votre @pseudo TikTok ou prénom *">' +
      '<input id="av-cmd" class="inp" maxlength="30" placeholder="N° de commande (TIK-…) — facultatif, pour le badge « Achat vérifié »">' +
      '<label for="av-note" style="font-size:13px;font-weight:700">Note</label>' +
      '<select id="av-note" class="inp"><option value="5">★★★★★ — Parfait</option><option value="4">★★★★ — Très bien</option>' +
      '<option value="3">★★★ — Bien</option><option value="2">★★ — Moyen</option><option value="1">★ — Décevant</option></select>' +
      '<textarea id="av-txt" class="inp" rows="3" maxlength="1000" placeholder="Votre avis (qualité, taille, livraison…) *"></textarea>' +
      '<button class="btn" style="width:100%" type="button" onclick="dlEnvoyerAvis()">Envoyer mon avis</button>' +
      '<p style="font-size:11px;color:#6b5a55;margin-top:8px">Les avis sont publiés après vérification. Le badge « ✔ Achat vérifié » s\'affiche quand le n° de commande et le pseudo correspondent à une commande expédiée. Votre n° de commande n\'est jamais affiché.</p></details>';
    ancre.parentNode.insertBefore(s, ancre);
    // Lien reçu après livraison : /?avis=TIK-123456#dl-avis
    var m = location.search.match(/[?&]avis=(TIK-\d{6})/i);
    if (m) { s.hidden = false; var f = s.querySelector('.dl-avis-form'); f.open = true; s.querySelector('#av-cmd').value = m[1].toUpperCase(); setTimeout(function () { s.scrollIntoView({ behavior: 'smooth' }); }, 600); }
    chargerAvis();
  }
  async function chargerAvis() {
    var c = client(); if (!c) return;
    var r = await c.from('avis_clients').select('pseudo,note,commentaire,created_at,achat_verifie').eq('approuve', true).order('created_at', { ascending: false }).limit(9);
    var liste = document.getElementById('dl-avis-liste'), moy = document.getElementById('dl-avis-moy');
    var a = (r.data || []);
    if (!a.length) return;
    document.getElementById('dl-avis').hidden = false;
    document.querySelector('#dl-avis h2').textContent = 'Elles ont commandé en live';
    var m = a.reduce(function (s, x) { return s + (Number(x.note) || 0); }, 0) / a.length;
    var nv = a.filter(function (x) { return x.achat_verifie; }).length;
    moy.innerHTML = '<span class="dl-etoiles">' + '★'.repeat(Math.round(m)) + '</span> ' + m.toFixed(1).replace('.', ',') + '/5 • ' + a.length + ' avis' + (nv ? ' dont ' + nv + ' achat' + (nv > 1 ? 's' : '') + ' vérifié' + (nv > 1 ? 's' : '') : '');
    window.dlAvisResume = { moyenne: m, nombre: a.length };
    document.dispatchEvent(new Event('dl-avis-charges'));
    liste.innerHTML = a.map(function (x) {
      return '<div class="box dl-avis-item" style="margin:0"><span class="dl-etoiles">' + '★'.repeat(Math.max(1, Math.min(5, Number(x.note) || 5))) +
        '</span><p style="font-family:\'Playfair Display\',Georgia,serif;font-size:16px">« ' + e(x.commentaire) + ' »</p>' +
        '<small>' + e(x.pseudo || 'Cliente') + (x.achat_verifie ? ' • <span style="color:var(--rose,#9e4758)">commande vérifiée ✔</span>' : '') + '</small></div>';
    }).join('');
  }
  window.dlEnvoyerAvis = async function () {
    var c = client(); if (!c) return toast('Connexion impossible');
    var p = document.getElementById('av-pseudo').value.trim(), t = document.getElementById('av-txt').value.trim();
    var n = Number(document.getElementById('av-note').value);
    if (!p || t.length < 5) return toast('Indiquez votre pseudo et votre avis');
    var cmd = ((document.getElementById('av-cmd') || {}).value || '').trim();
    var r = await c.from('avis_clients').insert([{ pseudo: p, note: n, commentaire: t, approuve: false, numero_commande: cmd || null }]);
    if (r.error) return toast('⚠️ ' + r.error.message);
    document.querySelector('.dl-avis-form').innerHTML = '<summary>Laisser un avis</summary><p style="text-align:center;font-weight:700;padding:10px">Merci ! Votre avis sera publié après vérification 💗</p>';
  };

  /* ---------- 3. Newsletter (consentement RGPD) ---------- */
  function blocNewsletter() {
    var foot = document.querySelector('footer');
    if (!foot || document.getElementById('dl-news')) return;
    var d = document.createElement('div');
    d.className = 'dl-news'; d.id = 'dl-news';
    d.innerHTML = '<p><strong>Ne ratez aucun live</strong> — recevez l\'heure des lives et les pièces exclusives.</p>' +
      '<div class="dl-news-row"><input id="nl-mail" class="inp" type="email" placeholder="Votre e-mail" aria-label="Votre e-mail">' +
      '<button class="btn" type="button" onclick="dlNewsletter()">Je m\'inscris</button></div>' +
      '<small>En vous inscrivant, vous acceptez de recevoir nos e-mails. Désinscription en un clic depuis chaque e-mail.</small>';
    foot.insertBefore(d, foot.firstChild);
  }
  window.dlNewsletter = async function () {
    var c = client(); if (!c) return toast('Connexion impossible');
    var m = document.getElementById('nl-mail').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(m)) return toast('E-mail invalide');
    var r = await c.rpc('inscrire_newsletter', { p_email: m, p_source: 'site' });
    if (r.error) return toast('⚠️ ' + r.error.message);
    document.getElementById('dl-news').innerHTML = '<p><strong>C\'est noté ! 💗</strong> On vous prévient avant chaque live. Un e-mail de bienvenue arrive dans quelques instants (pensez à regarder vos spams).</p>';
  };

  /* ---------- 4. Admin : avis à valider + export newsletter ---------- */
  function blocAdmin() {
    var dash = document.getElementById('a-dash');
    if (!dash || document.getElementById('dl-admin-mkt')) return;
    var b = document.createElement('div');
    b.className = 'box'; b.id = 'dl-admin-mkt'; b.style.marginTop = '14px';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3>Avis & Newsletter</h3>' +
      '<div style="display:flex;gap:6px"><button class="btn" style="padding:6px 10px" onclick="dlAdminAvis()">Avis à valider</button>' +
      '<button class="btn" style="padding:6px 10px" onclick="dlExportNewsletter()">Export newsletter</button></div></div>' +
      '<div id="dl-admin-avis" style="margin-top:10px"></div>';
    dash.appendChild(b);
  }
  window.dlAdminAvis = async function () {
    var c = client(), box = document.getElementById('dl-admin-avis'); if (!c || !box) return;
    var r = await c.from('avis_clients').select('*').eq('approuve', false).order('created_at', { ascending: false }).limit(50);
    if (r.error) { box.textContent = r.error.message; return; }
    window._dlAvis = r.data || [];
    box.innerHTML = _dlAvis.length ? _dlAvis.map(function (x, i) {
      return '<div class="row" style="align-items:flex-start;gap:8px"><span style="flex:1;font-size:13px"><strong>' + e(x.pseudo) + '</strong> ' +
        '★'.repeat(Math.max(0, Math.min(5, Math.round(Number(x.note) || 0)))) + '<br>' + e(x.commentaire) + '</span>' +
        '<button class="btn" style="padding:4px 8px;background:#2e7d32;border-color:#2e7d32" onclick="dlValiderAvis(' + i + ',true)">✓</button>' +
        '<button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" onclick="dlValiderAvis(' + i + ',false)">✕</button></div>';
    }).join('') : '<p style="font-size:12px;color:#666">Aucun avis en attente.</p>';
  };
  var avisOccupe = false;
  window.dlValiderAvis = async function (i, ok) {
    var x = _dlAvis[i], c = client(); if (!x || !c || avisOccupe) return;
    if (!ok && !confirm('Supprimer définitivement l\'avis de ' + x.pseudo + ' ?')) return;
    avisOccupe = true;
    try {
      var r = ok ? await c.from('avis_clients').update({ approuve: true }).eq('id', x.id) : await c.from('avis_clients').delete().eq('id', x.id);
      toast(r.error ? 'Erreur : ' + r.error.message : (ok ? 'Avis publié' : 'Avis supprimé'));
    } catch (er) { toast('Connexion interrompue, réessayez'); } finally { avisOccupe = false; }
    dlAdminAvis();
  };
  window.dlExportNewsletter = async function () {
    var c = client(); if (!c) return;
    var r = await c.from('newsletter').select('email,source,consentement_le').eq('desinscrit', false).order('created_at');
    if (r.error) return toast('Erreur : ' + r.error.message);
    if (!r.data.length) return toast('Aucune inscrite pour le moment');
    telechargerCSV('newsletter-discount-live.csv', ['Email', 'Source', 'Consentement'], r.data.map(function (x) { return [x.email, x.source, x.consentement_le]; }));
    toast(r.data.length + ' inscrite(s) exportée(s)');
  };

  /* ---------- 5. Admin : annoncer un live / un nouvel arrivage aux inscrites ---------- */
  function blocAnnonce() {
    var dash = document.getElementById('a-dash');
    if (!dash || document.getElementById('dl-annonce')) return;
    var b = document.createElement('div');
    b.className = 'box'; b.id = 'dl-annonce'; b.style.marginTop = '14px';
    b.innerHTML = '<h3>📣 Annoncer aux inscrites</h3>' +
      '<p id="an-nb" style="font-size:12px;color:#666;margin:4px 0 10px">Inscrites : …</p>' +
      '<select id="an-type" class="inp" onchange="dlAnnonceModele()" aria-label="Type d\'annonce">' +
      '<option value="live">🔴 Live ce soir</option><option value="arrivage">✨ Nouvel arrivage</option><option value="autre">💬 Autre message</option></select>' +
      '<div id="an-heure-l" style="display:flex;gap:8px;align-items:center;margin-top:8px"><label for="an-heure" style="font-size:13px;white-space:nowrap">Heure du live</label>' +
      '<input id="an-heure" class="inp" type="time" value="20:30" style="margin:0" onchange="dlAnnonceModele()"></div>' +
      '<input id="an-titre" class="inp" style="margin-top:8px" maxlength="120" placeholder="Objet de l\'e-mail" aria-label="Objet de l\'e-mail">' +
      '<textarea id="an-msg" class="inp" style="margin-top:8px;min-height:110px" maxlength="2000" placeholder="Votre message" aria-label="Message"></textarea>' +
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' +
      '<button class="btn" type="button" style="flex:1;background:#fff;color:#111" onclick="dlAnnoncer(true)">Recevoir un essai</button>' +
      '<button class="btn" type="button" style="flex:2" onclick="dlAnnoncer(false)">Envoyer à toutes</button></div>' +
      '<div id="an-hist" style="margin-top:10px;font-size:12px;color:#555"></div>';
    var mkt = document.getElementById('dl-admin-mkt');
    if (mkt && mkt.nextSibling) dash.insertBefore(b, mkt.nextSibling); else dash.appendChild(b);
    dlAnnonceModele();
    // Ces chiffres sont réservés à l'admin : rien n'est demandé tant que personne n'est connecté
    var c0 = client(); if (c0) c0.auth.onAuthStateChange(function (ev, s) { if (s) setTimeout(dlAnnonceInfos, 0); });
  }
  window.dlAnnonceModele = function () {
    var t = document.getElementById('an-type').value, h = (document.getElementById('an-heure').value || '20:30').replace(/:00$/, 'h').replace(':', 'h');
    document.getElementById('an-heure-l').style.display = t === 'live' ? 'flex' : 'none';
    var titre = document.getElementById('an-titre'), msg = document.getElementById('an-msg'), avant = window._anModele;
    if (avant && (titre.value !== avant[0] || msg.value !== avant[1]) && (titre.value + msg.value).trim() && !confirm('Remplacer votre message par le modèle ?')) return;
    if (t === 'live') { titre.value = 'Live ce soir à ' + h + ' sur TikTok'; msg.value = 'On vous attend ce soir à ' + h + ' en live sur TikTok @discountlive.fr !\n\nNouvelles pièces, petites quantités et prix live.\nPendant le live, notez votre code puis tapez votre pseudo TikTok et votre code sur discount-live.fr : votre article est réservé 2 h.'; }
    else if (t === 'arrivage') { titre.value = 'Nouvel arrivage chez Discount Live'; msg.value = 'De nouvelles pièces viennent d\'arriver !\n\nElles seront présentées lors du prochain live sur TikTok @discountlive.fr. Les quantités sont limitées : soyez au rendez-vous.'; }
    else { titre.value = ''; msg.value = ''; }
    window._anModele = [titre.value, msg.value];
  };
  window.dlAnnonceInfos = async function () {
    var c = client(); if (!c) return;
    var n = await c.from('newsletter').select('id', { count: 'exact', head: true }).eq('desinscrit', false);
    var el = document.getElementById('an-nb'); if (el) el.textContent = 'Inscrites : ' + (n.count || 0);
    var h = await c.from('annonces').select('titre,statut,nb_envoyes,created_at,test_email').order('id', { ascending: false }).limit(5);
    var box = document.getElementById('an-hist');
    if (box && h.data && h.data.length) box.innerHTML = '<strong>Derniers envois</strong><br>' + h.data.map(function (x) {
      var st = { a_envoyer: '⏳ en attente', en_cours: '📤 en cours', envoyee: '✅ envoyé', erreur: '⚠️ erreur' }[x.statut] || x.statut;
      return new Date(x.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) + ' — ' + e(x.titre) + ' — ' + st + (x.test_email ? ' (essai)' : ' (' + x.nb_envoyes + ')');
    }).join('<br>');
  };
  var envoiEnCours = false;
  window.dlAnnoncer = async function (essai) { // un double appui n'envoie pas deux fois
    if (envoiEnCours) return; envoiEnCours = true;
    try { await annoncer(essai); } catch (er) { toast('Connexion interrompue : regardez « Derniers envois » avant de recommencer'); } finally { envoiEnCours = false; }
  };
  async function annoncer(essai) {
    var c = client(); if (!c) return toast('Connexion impossible');
    var titre = document.getElementById('an-titre').value.trim(), msg = document.getElementById('an-msg').value.trim();
    if (titre.length < 3 || msg.length < 3) return toast('Écrivez un objet et un message');
    var row = { type: document.getElementById('an-type').value, titre: titre, message: msg };
    if (essai) {
      var u = await c.auth.getUser(); var moi = u.data && u.data.user && u.data.user.email;
      var adr = prompt('Adresse qui reçoit l\'essai :', moi || '');
      if (!adr) return; row.test_email = adr.trim(); if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(row.test_email)) return toast('Adresse e-mail invalide');
    } else {
      var n = await c.from('newsletter').select('id', { count: 'exact', head: true }).eq('desinscrit', false);
      if (!n.count) return toast('Aucune inscrite pour le moment');
      if (window._anDernier === titre + '|' + msg && !confirm('Ce message a déjà été envoyé à toutes.\nL\'envoyer une deuxième fois ?')) return;
      if (!confirm('Envoyer à ' + n.count + ' inscrite(s) ? Cet envoi ne peut pas être annulé.\n\nObjet : ' + titre + '\n\n' + (msg.length > 400 ? msg.slice(0, 400) + '…' : msg))) return;
    }
    var r = await c.from('annonces').insert([row]);
    if (r.error) return toast('Erreur : ' + r.error.message);
    if (!essai) window._anDernier = titre + '|' + msg;
    toast(essai ? 'Essai envoyé à ' + row.test_email : 'Envoi lancé 📣 (vous recevrez un message Telegram à la fin)');
    setTimeout(dlAnnonceInfos, 4000); setTimeout(dlAnnonceInfos, 15000);
  }

  /* ---------- 5 bis. Admin : export comptable (pour le comptable) ---------- */
  function blocCompta() {
    var dash = document.getElementById('a-dash');
    if (!dash || document.getElementById('dl-compta')) return;
    var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
    var mois = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    var b = document.createElement('div');
    b.className = 'box'; b.id = 'dl-compta'; b.style.marginTop = '14px';
    b.innerHTML = '<h3>📊 Export pour le comptable</h3>' +
      '<p style="font-size:12px;color:#666;margin:4px 0 10px">Une ligne par commande : la commande (HT / TVA / TTC, frais de port, facture) et son encaissement (date, référence Stripe, frais, net reçu), plus les retours du mois. Fichiers lisibles dans Excel. Les commandes « Test » sont exclues.</p>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label for="cp-mois" style="font-size:13px">Mois</label>' +
      '<input id="cp-mois" class="inp" type="month" value="' + mois + '" style="margin:0;flex:1;min-width:140px">' +
      '<label style="font-size:13px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="cp-annee"> toute l\'année</label></div>' +
      '<button class="btn" type="button" style="width:100%;margin-top:8px" onclick="dlExportCompta()">📥 Télécharger commandes + encaissements</button>' +
      '<p id="cp-res" style="font-size:12px;color:#555;margin-top:8px"></p>';
    var ref = document.getElementById('dl-annonce') || document.getElementById('dl-admin-mkt');
    if (ref && ref.nextSibling) dash.insertBefore(b, ref.nextSibling); else dash.appendChild(b);
  }
  function telechargerCSV(nom, entetes, lignes) {
    var f = function (v) {
      if (v === null || v === undefined) return '';
      if (typeof v === 'number') return String(v.toFixed(2)).replace('.', ',');
      return '"' + String(v).replace(/^(?=[=+\-@\t])/, "'").replace(/"/g, '""').replace(/[\r\n]+/g, ' ') + '"';
    };
    var csv = '\uFEFF' + entetes.join(';') + '\n' + lignes.map(function (l) { return l.map(f).join(';'); }).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  }
  window.dlExportCompta = async function () {
    var c = client(); if (!c) return toast('Connexion impossible');
    var v = document.getElementById('cp-mois').value; if (!v) return toast('Choisissez un mois');
    var an = +v.slice(0, 4), m = +v.slice(5, 7), toute = document.getElementById('cp-annee').checked;
    var debut = toute ? an + '-01-01' : v + '-01';
    var fin = toute ? an + '-12-31' : new Date(Date.UTC(an, m, 0)).toISOString().slice(0, 10);
    var etiquette = toute ? String(an) : v;
    var res = document.getElementById('cp-res'); res.textContent = 'Préparation…';
    // la base donne 1 000 lignes à la fois : on lit toutes les pages, sinon une grosse année serait coupée
    async function complet(nom, tri) {
      var tout = [];
      for (var p = 0; p < 60; p++) {
        var r = await c.rpc(nom, { p_debut: debut, p_fin: fin }).order(tri[0]).order(tri[1]).range(p * 1000, p * 1000 + 999);
        if (r.error) return r; tout = tout.concat(r.data || []); if ((r.data || []).length < 1000) break;
      }
      return { data: tout };
    }
    var ve = await complet('export_comptable', ['date_commande', 'commande']);
    var re = await complet('export_retours', ['date_demande', 'retour']);
    if (ve.error || re.error) { res.textContent = 'Erreur : ' + ((ve.error || re.error).message); return; }
    var n = function (x) { return x === null || x === undefined || x === '' ? null : Number(x); };
    var tot = { art: 0, remise: 0, port: 0, ht: 0, tva: 0, ttc: 0, enc: 0, frais: 0, net: 0 }, add = function (k, v) { if (v !== null) tot[k] += v; };
    var lignes = (ve.data || []).map(function (x) {
      var payee = !!x.date_encaissement;
      if (payee) { add('art', n(x.articles_ttc)); add('remise', n(x.remise_ttc)); add('port', n(x.port_ttc)); add('ht', n(x.total_ht)); add('tva', n(x.tva_20)); add('ttc', n(x.total_ttc)); }
      add('enc', n(x.montant_encaisse)); add('frais', n(x.frais_paiement)); add('net', n(x.net_encaisse));
      return [x.date_commande, x.commande, x.client, x.email, x.pays, x.livraison, n(x.articles_ttc), x.code_promo || '', n(x.remise_ttc), n(x.port_ttc),
        n(x.total_ht), n(x.tva_20), n(x.total_ttc), x.statut, x.facture || '', x.date_facture || '',
        x.date_encaissement || '', x.moyen_paiement || '', x.ref_paiement || '', n(x.montant_encaisse), n(x.frais_paiement), n(x.net_encaisse), n(x.ecart)];
    });
    lignes.push(['', 'TOTAL ENCAISSÉ', '', '', '', '', tot.art, '', tot.remise, tot.port, tot.ht, tot.tva, tot.ttc, '', '', '', '', '', '', tot.enc, tot.frais, tot.net, null]);
    telechargerCSV('commandes-encaissements-discount-live-' + etiquette + '.csv',
      ['Date commande', 'N° commande', 'Client', 'E-mail', 'Pays', 'Livraison', 'Articles TTC', 'Code promo', 'Remise TTC', 'Frais de port TTC',
       'Total HT', 'TVA 20 %', 'Total TTC', 'Statut', 'N° facture', 'Date facture',
       'Date encaissement', 'Moyen de paiement', 'Référence paiement (Stripe)', 'Montant encaissé', 'Frais Stripe', 'Net reçu', 'Écart commande / encaissement'], lignes);
    setTimeout(function () {
      telechargerCSV('retours-discount-live-' + etiquette + '.csv',
        ['Date demande', 'N° retour', 'N° commande', 'N° facture', 'Client', 'E-mail', 'Articles', 'Motif', 'Statut'],
        (re.data || []).map(function (x) { return [x.date_demande, x.retour, x.commande, x.facture || '', x.client, x.email, x.articles, x.motif, x.statut]; }));
    }, 600);
    res.textContent = (ve.data || []).length + ' commande(s) — encaissé ' + tot.ttc.toFixed(2).replace('.', ',') + ' € TTC dont ' + tot.tva.toFixed(2).replace('.', ',') + ' € de TVA. ' + (re.data || []).length + ' retour(s).';
  };

  /* ---------- 6. Désinscription en un clic (lien des e-mails) ---------- */
  async function desinscription() {
    var j = new URLSearchParams(location.search).get('desinscription'); if (!j) return;
    var c = client(); if (!c) return;
    var r = await c.rpc('desinscrire_newsletter', { p_jeton: j });
    var ok = !r.error && r.data;
    var d = document.createElement('div');
    d.setAttribute('role', 'dialog');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    d.innerHTML = '<div class="box" style="max-width:380px;text-align:center"><h3 style="margin-bottom:8px">' + (ok ? 'Désinscription confirmée' : 'Lien invalide') + '</h3>' +
      '<p style="font-size:14px;color:#555">' + (ok ? 'Vous ne recevrez plus nos annonces par e-mail. Vous pouvez vous réinscrire à tout moment en bas de page.' : 'Ce lien de désinscription n\'est pas reconnu. Écrivez-nous à contact@discount-live.fr et nous vous retirons de la liste.') + '</p>' +
      '<button class="btn" style="margin-top:12px;width:100%" onclick="this.closest(\'[role=dialog]\').remove()">Fermer</button></div>';
    document.body.appendChild(d);
    history.replaceState(null, '', location.pathname);
  }

  function init() { sectionAvis(); blocNewsletter(); blocAdmin(); blocAnnonce(); blocCompta(); routage(); desinscription(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setTimeout(function () { blocAdmin(); blocAnnonce(); blocCompta(); }, 1500);
  setInterval(function () { var d = document.getElementById('a-dash'); if (d && d.offsetParent !== null && document.getElementById('dl-annonce')) dlAnnonceInfos(); }, 30000);
  document.addEventListener('click', function (ev) { if (ev.target && ev.target.closest && ev.target.closest('#dl-annonce') && !window._dlAnInfo) { window._dlAnInfo = 1; dlAnnonceInfos(); } });
})();

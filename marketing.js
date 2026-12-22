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
    s.id = 'dl-avis';
    s.innerHTML =
      '<h2>Elles ont commandé en live</h2><div class="dl-avis-moy" id="dl-avis-moy"></div>' +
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
    if (m) { var f = s.querySelector('.dl-avis-form'); f.open = true; s.querySelector('#av-cmd').value = m[1].toUpperCase(); setTimeout(function () { s.scrollIntoView({ behavior: 'smooth' }); }, 600); }
    chargerAvis();
  }
  async function chargerAvis() {
    var c = client(); if (!c) return;
    var r = await c.from('avis_clients').select('pseudo,note,commentaire,created_at,achat_verifie').eq('approuve', true).order('created_at', { ascending: false }).limit(9);
    var liste = document.getElementById('dl-avis-liste'), moy = document.getElementById('dl-avis-moy');
    var a = (r.data || []);
    if (!a.length) { liste.innerHTML = '<p style="text-align:center;color:#6b5a55;font-size:14px;grid-column:1/-1">Soyez la première à donner votre avis !</p>'; return; }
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
    document.querySelector('.dl-avis-form').innerHTML = '<p style="text-align:center;font-weight:700;padding:10px">Merci ! Votre avis sera publié après vérification 💗</p>';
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
      '<small>En vous inscrivant, vous acceptez de recevoir nos e-mails. Désinscription possible à tout moment en répondant « STOP » à un e-mail.</small>';
    foot.insertBefore(d, foot.firstChild);
  }
  window.dlNewsletter = async function () {
    var c = client(); if (!c) return toast('Connexion impossible');
    var m = document.getElementById('nl-mail').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(m)) return toast('E-mail invalide');
    var r = await c.rpc('inscrire_newsletter', { p_email: m, p_source: 'site' });
    if (r.error) return toast('⚠️ ' + r.error.message);
    document.getElementById('dl-news').innerHTML = '<p><strong>C\'est noté ! 💗</strong> On vous prévient avant chaque live.</p>';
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
        '★'.repeat(Number(x.note) || 0) + '<br>' + e(x.commentaire) + '</span>' +
        '<button class="btn" style="padding:4px 8px;background:#2e7d32;border-color:#2e7d32" onclick="dlValiderAvis(' + i + ',true)">✓</button>' +
        '<button class="btn" style="padding:4px 8px;background:var(--rose);border-color:var(--rose)" onclick="dlValiderAvis(' + i + ',false)">✕</button></div>';
    }).join('') : '<p style="font-size:12px;color:#666">Aucun avis en attente.</p>';
  };
  window.dlValiderAvis = async function (i, ok) {
    var x = _dlAvis[i], c = client(); if (!x || !c) return;
    var r = ok ? await c.from('avis_clients').update({ approuve: true }).eq('id', x.id) : await c.from('avis_clients').delete().eq('id', x.id);
    toast(r.error ? 'Erreur : ' + r.error.message : (ok ? 'Avis publié' : 'Avis supprimé'));
    dlAdminAvis();
  };
  window.dlExportNewsletter = async function () {
    var c = client(); if (!c) return;
    var r = await c.from('newsletter').select('email,source,consentement_le').eq('desinscrit', false).order('created_at');
    if (r.error) return toast('Erreur : ' + r.error.message);
    if (!r.data.length) return toast('Aucune inscrite pour le moment');
    var csv = '\uFEFFEmail;Source;Consentement\n' + r.data.map(function (x) { return [x.email, x.source, x.consentement_le].join(';'); }).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = 'newsletter-discount-live.csv'; a.click();
    toast(r.data.length + ' inscrite(s) exportée(s)');
  };

  function init() { sectionAvis(); blocNewsletter(); blocAdmin(); routage(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setTimeout(function () { blocAdmin(); }, 1500);
})();

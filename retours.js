/* =====================================================================
   DISCOUNT LIVE — module complémentaire (retours + codes live uniques)
   À charger APRÈS script.js :  <script src="retours.js"></script>
   N'utilise que les classes déjà existantes (.page, .box, .inp, .btn, .row, .tag)
   ===================================================================== */

/* ▼▼▼ À REMPLIR : ton adresse de retour (imprimée sur le bon de retour) ▼▼▼ */
const DL_ADRESSE_RETOUR = {
  nom: 'DISCOUNT LIVE — Service Retours',
  ligne1: 'Ton adresse',
  ligne2: '00000 Ta ville',
  pays: 'France'
};
/* ▲▲▲ ▲▲▲ */

(function () {
  function e(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s); }

  /* ---------- 1. Retire l'ancien texte « PIN par défaut 1234 » ---------- */
  function retirerTextePin() {
    document.querySelectorAll('p, small, span, div').forEach(function (el) {
      if (el.children.length === 0 && /1234/.test(el.textContent) && /pin/i.test(el.textContent)) el.remove();
    });
  }

  /* ---------- 2. Page cliente « Demander un retour » ---------- */
  function creerPageRetour() {
    if (document.getElementById('p-retour')) return;
    var ref = document.querySelector('.page');
    if (!ref) return;
    var page = document.createElement('div');
    page.className = 'page';
    page.id = 'p-retour';
    page.innerHTML =
      '<div class="box" style="max-width:560px;margin:20px auto">' +
      '<h2>Demander un retour</h2>' +
      '<p style="color:#555;font-size:13px;margin:8px 0 14px">Vous disposez de 14 jours après réception pour nous retourner un article. ' +
      'Indiquez votre numéro de commande (ex. TIK-123456) et l\'e-mail utilisé lors de l\'achat.</p>' +
      '<input id="rt-num" class="inp" placeholder="N° de commande *">' +
      '<input id="rt-mail" class="inp" type="email" placeholder="E-mail de la commande *">' +
      '<input id="rt-art" class="inp" placeholder="Article(s) à retourner *">' +
      '<select id="rt-motif" class="inp">' +
      '<option>Taille ne convient pas</option><option>Article ne me plaît pas</option>' +
      '<option>Article défectueux</option><option>Erreur dans la commande</option><option>Autre</option></select>' +
      '<button class="btn" style="width:100%" onclick="dlDemanderRetour()">Valider ma demande</button>' +
      '<div id="rt-res" style="margin-top:14px"></div>' +
      '</div>';
    var pages = document.querySelectorAll('.page');
    pages[pages.length - 1].insertAdjacentElement('afterend', page);

    // Lien dans le pied de page (même style que les autres liens légaux)
    var legal = Array.from(document.querySelectorAll('footer a, .contentinfo a, a')).find(function (a) {
      return /Livraison & Retours/.test(a.textContent);
    });
    if (legal && !document.getElementById('lnk-retour')) {
      var sep = document.createElement('span'); sep.textContent = ' • ';
      var a = legal.cloneNode(false);
      a.id = 'lnk-retour'; a.textContent = 'Demander un retour'; a.href = '#retour';
      a.removeAttribute('onclick');
      a.addEventListener('click', function (ev) { ev.preventDefault(); showPage('p-retour'); });
      legal.parentNode.insertBefore(sep, legal.nextSibling);
      legal.parentNode.insertBefore(a, sep.nextSibling);
    }
    if (location.hash === '#retour') showPage('p-retour');
  }

  window.dlDemanderRetour = async function () {
    var num = document.getElementById('rt-num').value.trim();
    var mail = document.getElementById('rt-mail').value.trim();
    var art = document.getElementById('rt-art').value.trim();
    var motif = document.getElementById('rt-motif').value;
    var res = document.getElementById('rt-res');
    if (!num || !mail || !art) return toast('Remplissez tous les champs');
    if (!sb) return toast('Erreur de connexion serveur');
    var r = await sb.rpc('demander_retour', { p_numero: num, p_email: mail, p_articles: art, p_motif: motif });
    if (r.error) { res.innerHTML = '<p style="color:#c62828">' + e(r.error.message) + '</p>'; return; }
    var n = r.data;
    if (!n) { res.innerHTML = '<p style="color:#c62828">Commande introuvable avec cet e-mail</p>'; return; }
    res.innerHTML =
      '<div class="box"><p><strong>Demande enregistrée : <span class="tag">' + e(n) + '</span></strong></p>' +
      '<p style="font-size:13px;margin-top:8px">Imprimez votre bon de retour, glissez-le dans le colis et envoyez-le à l\'adresse indiquée. ' +
      'Le remboursement est effectué sous 14 jours après réception.</p>' +
      '<button class="btn" style="width:100%;margin-top:10px" onclick="dlImprimerBonRetour(' +
      JSON.stringify({ n: n, c: num, art: art, motif: motif }).replace(/"/g, '&quot;') + ')">🖨️ Imprimer mon bon de retour</button></div>';
  };

  /* ---------- 3. Bon / étiquette de retour imprimable (format étiquette 100×150) ---------- */
  window.dlImprimerBonRetour = function (r) {
    var w = window.open('', '_blank', 'width=420,height=640');
    if (!w) return toast('Autorisez les pop-up pour imprimer');
    var A = DL_ADRESSE_RETOUR;
    var html =
      '<html><head><title>' + e(r.n) + '</title><style>@page{size:100mm 150mm;margin:4mm}body{font-family:sans-serif;margin:0}' +
      '.lbl{border:2px solid #111;padding:10px;height:138mm;box-sizing:border-box;display:flex;flex-direction:column;gap:8px}' +
      '.big{font-size:22px;font-weight:800;letter-spacing:1px}.dest{border:2px solid #111;padding:8px;font-size:15px;line-height:1.4}' +
      'small{color:#444}</style></head><body><div class="lbl">' +
      '<div class="big">RETOUR ' + e(r.n) + '</div>' +
      '<small>Commande ' + e(r.c) + (r.nom ? ' — ' + e(r.nom) : '') + '</small>' +
      '<div><small>DESTINATAIRE</small><div class="dest"><b>' + e(A.nom) + '</b><br>' + e(A.ligne1) + '<br>' + e(A.ligne2) + '<br>' + e(A.pays) + '</div></div>' +
      '<div><small>ARTICLE(S)</small><div>' + e(r.art || '') + '</div></div>' +
      '<div><small>MOTIF</small><div>' + e(r.motif || '') + '</div></div>' +
      '<div style="margin-top:auto;font-size:11px">À glisser dans le colis ou coller dessus. Conservez votre preuve de dépôt.</div>' +
      '</div><script>window.print();<\/script></body></html>';
    w.document.write(html); w.document.close();
  };

  /* ---------- 4. Onglet admin « Retours » ---------- */
  function creerBlocAdmin() {
    var dash = document.getElementById('a-dash');
    if (!dash || document.getElementById('dl-retours')) return;
    var box = document.createElement('div');
    box.className = 'box'; box.id = 'dl-retours'; box.style.marginTop = '14px';
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><h3>Retours</h3>' +
      '<button class="btn" style="padding:6px 10px" onclick="dlChargerRetours()">Actualiser</button></div>' +
      '<div id="dl-retours-list" style="margin-top:10px"><p style="font-size:12px;color:#666">Cliquez sur Actualiser.</p></div>';
    dash.appendChild(box);
  }

  window.dlChargerRetours = async function () {
    var list = document.getElementById('dl-retours-list');
    if (!sb || !list) return;
    var r = await sb.from('retours').select('*').order('created_at', { ascending: false }).limit(100);
    if (r.error) { list.innerHTML = '<p style="color:#c62828">' + e(r.error.message) + '</p>'; return; }
    window._dlRetours = r.data || [];
    list.innerHTML = _dlRetours.length ? _dlRetours.map(function (x, i) {
      return '<div class="box" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between">' +
        '<strong>' + e(x.numero_retour) + ' — ' + e(x.numero_commande) + '</strong><span class="tag">' + e(x.statut) + '</span></div>' +
        '<p style="font-size:12px;color:#555;margin:4px 0">' + e(x.client_nom) + ' • ' + e(x.email) + ' • ' + e(x.telephone) + '</p>' +
        '<p style="font-size:12px;color:#555">Articles : ' + e(x.articles) + ' — Motif : ' + e(x.motif) + '</p>' +
        '<div class="form-row-2" style="margin-top:6px">' +
        '<select class="inp" style="margin:0" onchange="dlStatutRetour(' + i + ', this.value)">' +
        ['Demandé', 'Reçu', 'Remboursé', 'Refusé'].map(function (s) {
          return '<option' + (s === x.statut ? ' selected' : '') + '>' + s + '</option>';
        }).join('') + '</select>' +
        '<input class="inp" style="margin:0" placeholder="N° suivi retour" value="' + e(x.tracking_retour || '') + '" onblur="dlSuiviRetour(' + i + ', this.value)">' +
        '</div><button class="btn" style="width:100%;margin-top:6px;padding:6px;font-size:11px" onclick="dlImprimerRetourAdmin(' + i + ')">🖨️ Étiquette de retour</button></div>';
    }).join('') : '<p style="font-size:12px;color:#666">Aucune demande de retour.</p>';
  };
  window.dlStatutRetour = async function (i, v) {
    var x = _dlRetours[i]; if (!x) return;
    var r = await sb.from('retours').update({ statut: v }).eq('id', x.id);
    toast(r.error ? 'Erreur : ' + r.error.message : 'Statut retour mis à jour');
  };
  window.dlSuiviRetour = async function (i, v) {
    var x = _dlRetours[i]; if (!x || (x.tracking_retour || '') === v.trim()) return;
    var r = await sb.from('retours').update({ tracking_retour: v.trim() }).eq('id', x.id);
    toast(r.error ? 'Erreur : ' + r.error.message : 'Suivi retour enregistré');
  };
  window.dlImprimerRetourAdmin = function (i) {
    var x = _dlRetours[i]; if (!x) return;
    dlImprimerBonRetour({ n: x.numero_retour, c: x.numero_commande, nom: x.client_nom, art: x.articles, motif: x.motif });
  };

  /* ---------- 5. Codes live uniques (MMJJ-001 au lieu de 001 chaque jour) ---------- */
  window.generateLiveCode = async function () {
    var pseudo = document.getElementById('lc-pseudo').value.trim();
    var prod = document.getElementById('lc-prod').value.trim();
    var size = document.getElementById('lc-size').value.trim() || 'Unique';
    var price = Number(document.getElementById('lc-price').value.trim().replace(',', '.'));
    if (!pseudo || !prod || !price) return toast('Remplissez pseudo, article et prix');
    var d = new Date();
    var jour = String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    var today = d.toISOString().slice(0, 10);
    var saved = JSON.parse(localStorage.getItem('dl_daily_seq') || '{}');
    var num = (saved.date === today && saved.num < 999) ? saved.num + 1 : 1;
    localStorage.setItem('dl_daily_seq', JSON.stringify({ date: today, num: num }));
    var code = jour + '-' + String(num).padStart(3, '0');
    var obj = { code: code, pseudo: pseudo, prod: prod, size: size, price: price };
    if (sb) {
      var r = await sb.from('codes_live').insert([{ code: code, pseudo_tiktok: pseudo, montant: price, description: prod, taille: size, utilise: false }]).select();
      if (r.error) return toast('Erreur : ' + r.error.message);
      if (r.data && r.data[0]) obj.db_id = r.data[0].id;
    }
    liveCodes.unshift(obj); setDB('dl_codes', liveCodes);
    document.getElementById('lc-result').textContent = code;
    ['lc-pseudo', 'lc-prod', 'lc-size', 'lc-price'].forEach(function (id) { document.getElementById(id).value = ''; });
    refreshAdmin(); toast('Code enregistré : ' + code);
  };

  /* ---------- 6. Message clair si la commande est refusée par le serveur ---------- */
  if (typeof window.checkout === 'function' && sb) {
    var origInsert = sb.from.bind(sb);
    sb.from = function (t) {
      var q = origInsert(t);
      if (t !== 'commandes') return q;
      var origI = q.insert.bind(q);
      q.insert = function (rows) {
        var b = origI(rows);
        var origSel = b.select.bind(b);
        b.select = function () {
          return origSel.apply(null, arguments).then(function (res) {
            if (res.error) { toast('⚠️ ' + res.error.message); throw new Error(res.error.message); }
            return res;
          });
        };
        return b;
      };
      return q;
    };
  }

  function init() { retirerTextePin(); creerPageRetour(); creerBlocAdmin(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setTimeout(init, 1500);
})();

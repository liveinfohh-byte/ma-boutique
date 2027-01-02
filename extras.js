/* =====================================================================
   DISCOUNT LIVE — extras : compresseur d'images,
   vitesse, anti-spam. Chargé après script.js. N'altère pas le style existant.
   ===================================================================== */
(function () {
  var T0 = Date.now();

  /* ---------- 1. Cookies : pas de bandeau ----------
     Le site n'enregistre que le nécessaire (panier, connexion…), exempté d'accord. À remettre si un outil de pub ou de mesure est ajouté un jour. */
  try { localStorage.removeItem('dl_cookies'); } catch (e) {}

  /* ---------- 2. Compresseur d'images (WebP, max 1200 px, envoi vers Supabase Storage) ---------- */
  function compresser(file, maxW) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onerror = reject;
      r.onload = function (e) {
        var im = new Image();
        im.onerror = reject;
        im.onload = function () {
          var w = Math.min(maxW, im.width), h = Math.round(im.height * w / im.width);
          var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(im, 0, 0, w, h);
          cv.toBlob(function (blob) {
            if (blob && blob.type === 'image/webp') return resolve({ blob: blob, ext: 'webp', canvas: cv });
            cv.toBlob(function (jb) { resolve({ blob: jb, ext: 'jpg', canvas: cv }); }, 'image/jpeg', 0.8); // Safari
          }, 'image/webp', 0.8);
        };
        im.src = e.target.result;
      };
      r.readAsDataURL(file);
    });
  }
  window.dlEnvois = 0; // photos en cours d'envoi : « Enregistrer » attend la fin
  async function envoyerPhoto(file) { dlEnvois++; try { return await envoyerPhotoVrai(file); } finally { dlEnvois--; } }
  async function envoyerPhotoVrai(file) {
    var c = await compresser(file, 1200);
    var kb = Math.round(c.blob.size / 1024);
    if (typeof sb !== 'undefined' && sb && sb.storage) {
      var path = new Date().toISOString().slice(0, 7) + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + c.ext;
      var up = await sb.storage.from('photos').upload(path, c.blob, { contentType: c.blob.type, cacheControl: '31536000' });
      if (!up.error) {
        var url = sb.storage.from('photos').getPublicUrl(path).data.publicUrl;
        toast('Photo optimisée (' + kb + ' Ko) et envoyée ✅');
        return url;
      }
      console.warn('Upload photo :', up.error.message);
    }
    toast('Photo optimisée (' + kb + ' Ko)');
    return c.canvas.toDataURL(c.ext === 'webp' ? 'image/webp' : 'image/jpeg', 0.8);
  }
  window.dlEnvoyerPhoto = envoyerPhoto; // utilisé par fiche.js
  window.compressPhoto = async function (inp, outId) {
    var f = inp.files && inp.files[0]; if (!f) return;
    toast('Optimisation de la photo…');
    try { document.getElementById(outId).value = await envoyerPhoto(f); } catch (e) { toast('Photo illisible'); }
  };
  window.compressColorPhoto = async function (inp) {
    var f = inp.files && inp.files[0]; if (!f) return;
    var row = inp.closest('.color-row');
    toast('Optimisation de la photo…');
    try {
      var url = await envoyerPhoto(f);
      if (url.indexOf('data:') === 0) { row.dataset.img = url; row.querySelector('.cr-img').value = ''; }
      else { row.dataset.img = ''; row.querySelector('.cr-img').value = url; }
      var prev = row.querySelector('.cr-prev'); prev.src = url; prev.style.display = '';
    } catch (e) { toast('Photo illisible'); }
  };

  // Petite photo d'une couleur : la pièce seule. Le vide autour du vêtement est coupé, pour qu'il remplisse la miniature
  function couperVide(file) {
    return new Promise(function (ok, ko) {
      var im = new Image(), u = URL.createObjectURL(file); im.onerror = ko;
      im.onload = function () {
        URL.revokeObjectURL(u);
        var e1 = Math.min(1, 700 / Math.max(im.width, im.height)), w = Math.round(im.width * e1), h = Math.round(im.height * e1);
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var x = cv.getContext('2d', { willReadFrequently: true });
        x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        var d = x.getImageData(0, 0, w, h).data, bande = Math.max(2, Math.round(w * 0.03));
        function cote(l, de) { var s = [0, 0, 0]; for (var a = de; a < de + bande; a++) for (var k = 0; k < 3; k++) s[k] += d[(l * w + a) * 4 + k]; return s.map(function (v) { return v / bande; }); }
        var lig = new Array(h).fill(0), col = new Array(w).fill(0), ecarts = new Uint16Array(w * h);
        for (var b = 0; b < h; b++) { // le fond est relu à chaque ligne, à gauche et à droite : un mur beige ou une ombre légère ne trompent plus
          var fg = cote(b, 0), fd = cote(b, w - bande);
          for (var a = 0; a < w; a++) { var i = (b * w + a) * 4, r = a / w, ec = 0; for (var k = 0; k < 3; k++) ec += Math.abs(d[i + k] - fg[k] * (1 - r) - fd[k] * r); ecarts[b * w + a] = ec; }
        }
        var seuil = Math.max(42, 0.35 * Array.from(ecarts).sort(function (u, v) { return u - v; })[Math.floor(w * h * 0.97)]); // pièce bien visible : les plis du mur ne comptent pas
        ecarts.forEach(function (v, n) { if (v > seuil) { lig[Math.floor(n / w)]++; col[n % w]++; } });
        var bord = function (t, n) { var s = n * 0.015, g = t.findIndex(function (v) { return v > s; }), f = t.length - 1; while (f > g && t[f] <= s) f--; return g < 0 ? [0, t.length - 1] : [g, f]; };
        var H = bord(lig, w), W = bord(col, h), pl = W[1] - W[0], ph = H[1] - H[0];
        if (pl < w * 0.15 || ph < h * 0.15) { W = [0, w - 1]; H = [0, h - 1]; pl = w; ph = h; } // pièce mal repérée : la photo reste entière
        // cadre à la forme exacte de la miniature, pièce au milieu ; s'il dépasse de la photo, le bord est prolongé
        var F = 0.76, ha = Math.round(Math.max(ph, pl / F) * 1.1), l = Math.round(ha * F), g = Math.round((W[0] + W[1] - l) / 2), t = Math.round((H[0] + H[1] - ha) / 2);
        if (l <= w) g = Math.min(Math.max(0, g), w - l); if (ha <= h) t = Math.min(Math.max(0, t), h - ha);
        var c1 = document.createElement('canvas'); c1.width = l; c1.height = h; var x1 = c1.getContext('2d');
        if (g < 0) x1.drawImage(cv, 0, 0, 2, h, 0, 0, -g + 1, h); if (g + l > w) x1.drawImage(cv, w - 2, 0, 2, h, w - g - 1, 0, g + l - w + 1, h);
        x1.drawImage(cv, -g, 0);
        var c2 = document.createElement('canvas'); c2.width = l; c2.height = ha; var x2 = c2.getContext('2d');
        if (t < 0) x2.drawImage(c1, 0, 0, l, 2, 0, 0, l, -t + 1); if (t + ha > h) x2.drawImage(c1, 0, h - 2, l, 2, 0, h - t - 1, l, t + ha - h + 1);
        x2.drawImage(c1, 0, -t);
        c2.toBlob(function (bl) { bl ? ok(bl) : ko(); }, 'image/jpeg', 0.92);
      };
      im.src = u;
    });
  }
  window.dlMiniPhoto = async function (el, retirer) {
    var row = el.closest('.color-row'), z = row.querySelector('.cr-mini'), im = z.querySelector('img'), x = z.querySelector('button');
    if (retirer) { row.dataset.mini = ''; im.removeAttribute('src'); im.style.display = 'none'; x.style.display = 'none'; z.querySelector('input').value = ''; return; }
    var f = el.files && el.files[0]; if (!f) return;
    toast('Préparation de la petite photo…');
    try { var u = await envoyerPhoto(await couperVide(f)); row.dataset.mini = u; im.src = u; im.style.display = ''; x.style.display = ''; }
    catch (e) { toast('Photo illisible'); }
  };

  /* ---------- 3. Vitesse ---------- */
  // Chargement différé des images
  function lazy(root) {
    (root.querySelectorAll ? root.querySelectorAll('img:not([loading])') : []).forEach(function (im) {
      im.loading = 'lazy'; im.decoding = 'async';
    });
  }
  lazy(document);
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.tagName === 'IMG' && !n.hasAttribute('loading')) { n.loading = 'lazy'; n.decoding = 'async'; } else lazy(n); } }); });
  }).observe(document.body, { childList: true, subtree: true });
  // Les compteurs admin ne tournent que si le back-office est ouvert
  function adminOuvert() { var d = document.getElementById('a-dash'); return d && d.style.display === 'block'; }
  ['updateKPIs', 'initProUI'].forEach(function (nom) {
    var orig = window[nom];
    if (typeof orig === 'function') window[nom] = function () { if (adminOuvert()) return orig.apply(this, arguments); };
  });

  /* ---------- 4. Anti-spam commande (le serveur limite aussi les envois) ---------- */
  var origCheckout = window.checkout;
  if (typeof origCheckout === 'function') {
    var pot = document.createElement('input');
    pot.type = 'text'; pot.id = 'o-website'; pot.name = 'website'; pot.tabIndex = -1; pot.autocomplete = 'off';
    pot.setAttribute('aria-hidden', 'true');
    pot.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    var cgv = document.getElementById('o-cgv');
    if (cgv && cgv.parentNode) cgv.parentNode.appendChild(pot);
    var enCours = false;
    window.checkout = async function () {
      if (pot.value) return; // robot
      if (Date.now() - T0 < 4000) return toast('Patientez une seconde…');
      if (enCours) return;
      enCours = true;
      try { return await origCheckout.apply(this, arguments); }
      catch (e) { /* message déjà affiché */ }
      finally { enCours = false; } // une correction du formulaire est reprise tout de suite
    };
  }


  /* ---------- 6. Codes live : il faut le code ET le pseudo TikTok ---------- */
  function e(x) { return (typeof esc === 'function') ? esc(x) : String(x == null ? '' : x); }
  async function recupererCode(code, pseudo, errEl) {
    if (typeof sb === 'undefined' || !sb) { errEl.textContent = 'Connexion impossible : rechargez la page et réessayez.'; return; }
    var r = await sb.rpc('recuperer_code_live', { p_code: code, p_pseudo: pseudo });
    if (r.error || !r.data || !r.data.length) { errEl.textContent = !r.error ? 'Code introuvable' : r.error.code === 'P0001' ? r.error.message : 'Connexion interrompue. Vérifiez votre réseau et réessayez.'; return; }
    // un code peut contenir plusieurs pièces ; celles déjà dans ce panier (double appui, retour en arrière…) ne sont pas ajoutées deux fois
    var neuves = r.data.filter(function (it) { return !cart.some(function (x) { return x.jeton ? x.jeton === it.jeton : String(x.id) === String(it.code) && x.expire; }); });
    if (!neuves.length) { showPage('p-cart'); toast(r.data.length > 1 ? 'Ces pièces sont déjà dans votre panier' : 'Cette pièce est déjà dans votre panier'); return; }
    neuves.forEach(function (it) { cart.push({ id: it.code, nom: it.description + ' (' + it.code + ')', prix: Number(it.montant), size: it.taille || 'Unique', qty: 1, expire: it.expire_le || null, jeton: it.jeton }); });
    setDB('dl_cart', cart);
    var ps = document.getElementById('o-pseudo'); if (ps) ps.value = r.data[0].pseudo;
    updateCartUI(); showPage('p-cart'); toast(neuves.length > 1 ? 'Vos ' + neuves.length + ' pièces du live sont dans votre panier !' : 'Article Live récupéré dans votre panier !');
  }
  window.dlRecupCode = function (ou) {
    var champ = document.getElementById('rc-saisie-' + ou), er = document.getElementById('rc-err-' + ou);
    var morceaux = String(champ.value || '').trim().replace(/(^|\s)(?:#|n°|n\s?o\s|code\s*:?)\s*(?=\d)/gi, '$1').split(/[\s,;:]+/).filter(Boolean);
    var code = '', reste = [];
    morceaux.forEach(function (m) { if (!code && /^\d{1,4}(-\d{1,3})?$/.test(m)) code = m; else reste.push(m); });
    var pseudo = reste.join(''), colle;
    if (!code && (colle = /^(.*[^\d@].*)(\d{3})$/.exec(pseudo))) { pseudo = colle[1].replace(/[-\/.]+$/, ''); code = colle[2]; } // « @sarah042 » sans espace : un code fait toujours 3 chiffres
    else if (!code && (colle = /^(\d{3})[-\/.]?(@.+)$/.exec(pseudo))) { code = colle[1]; pseudo = colle[2]; } // « 042@sarah »
    if (!pseudo || !code) { er.textContent = 'Tapez votre pseudo TikTok et votre code dans la même case, par exemple : @sarah 042'; return; }
    er.textContent = '';
    Promise.resolve(recupererCode(code, pseudo, er)).then(function () { setTimeout(function () { if (window.checkSameLiveFreeShipping) checkSameLiveFreeShipping(); }, 600); });
  };
  function formulaireCode(container, code, pseudo) {
    container.style.display = 'block';
    container.innerHTML =
      '<div class="box" style="margin-top:10px">' +
      '<p style="font-size:13px;margin-bottom:8px">Pour récupérer votre pièce, indiquez <strong>votre code live</strong> et <strong>votre pseudo TikTok</strong> (celui utilisé pendant le live).</p>' +
      '<input class="inp rc-code" aria-label="Code live" placeholder="Code live (ex. 042)" value="' + e(code) + '">' +
      '<input class="inp rc-pseudo" aria-label="Pseudo TikTok" placeholder="@pseudo TikTok" value="' + e(pseudo) + '">' +
      '<button type="button" class="btn rc-go" style="width:100%;margin-top:6px">Récupérer dans mon panier</button>' +
      '<p class="rc-err" style="color:#c62828;font-size:13px;margin-top:8px"></p></div>';
    var c = container.querySelector('.rc-code'), p = container.querySelector('.rc-pseudo');
    (code ? p : c).focus();
    container.querySelector('.rc-go').onclick = function () {
      recupererCode(c.value.trim(), p.value.trim(), container.querySelector('.rc-err'));
    };
  }
  var runPrecedent = window.runSearch;
  window.runSearch = async function (q, container) {
    q = (q || '').trim();
    if (!q) return runPrecedent(q, container);
    var estCode = /^\d{1,4}(-\d{1,3})?$/.test(q);
    var estSuivi = /^tik-/i.test(q) || /\d{8,}/.test(q) || /^[a-z]{2}\d{6,}/i.test(q);
    if (estSuivi && !estCode) return runPrecedent(q, container);
    if (estCode) return formulaireCode(container, q, '');
    return formulaireCode(container, '', q.replace(/^@/, ''));
  };
  window.addExpressItem = function () {
    var inp = document.getElementById('exp-ref');
    var zone = document.getElementById('exp-zone');
    if (!zone) { zone = document.createElement('div'); zone.id = 'exp-zone'; inp.parentNode.insertBefore(zone, inp.nextSibling); }
    formulaireCode(zone, inp.value.trim(), '');
  };

  /* ---------- 6 quinquies. Point rouge « live » : éteint, allumé depuis l'admin ---------- */
  window.dlMajBoutonLive = function () {
    document.body.classList.toggle('dl-en-direct', !!window.dlEnDirect);
    var b = document.getElementById('dl-live-admin');
    if (b) {
      b.querySelector('.etat').innerHTML = window.dlEnDirect ? '<span style="color:#e53935">● ALLUMÉ</span> — le point rouge clignote sur le site' : '<span style="color:#777">● ÉTEINT</span>';
      var bt = b.querySelector('button');
      bt.textContent = window.dlEnDirect ? '⏹ Éteindre (fin du live)' : '🔴 Allumer (le live commence)';
      bt.style.background = window.dlEnDirect ? '#161616' : '#e53935';
    }
  };
  async function lireEtatLive() {
    if (typeof sb === 'undefined' || !sb) return;
    var r = await sb.from('parametres').select('en_direct,en_direct_le').eq('id', 1).single();
    if (r.data) { window.dlEnDirect = !!r.data.en_direct && r.data.en_direct_le && (Date.now() - new Date(r.data.en_direct_le).getTime() < 5 * 3600e3); window.dlMajBoutonLive(); }
  }
  setInterval(lireEtatLive, 60000);
  function blocLiveAdmin() {
    var dash = document.getElementById('a-dash'); if (!dash || document.getElementById('dl-live-admin')) return;
    var b = document.createElement('div'); b.className = 'box'; b.id = 'dl-live-admin'; b.style.marginBottom = '14px';
    b.innerHTML = '<h3 style="margin-bottom:6px">Bouton « Rejoindre le Live »</h3><p class="etat" style="font-size:13px;margin-bottom:8px"></p>' +
      '<button type="button" class="btn" style="width:100%;color:#fff" onclick="dlBasculerLive()"></button>' +
      '<p style="font-size:11px;color:#777;margin-top:6px">S\'éteint tout seul 5 h après l\'allumage, si vous oubliez.</p>';
    dash.insertBefore(b, dash.firstChild); window.dlMajBoutonLive();
  }
  window.dlBasculerLive = async function () {
    var on = !window.dlEnDirect;
    var r = await sb.from('parametres').update({ en_direct: on, en_direct_le: on ? new Date().toISOString() : null }).eq('id', 1);
    if (r.error) return toast('Erreur : ' + r.error.message);
    window.dlEnDirect = on; window.dlMajBoutonLive();
    toast(on ? '🔴 Live allumé sur le site' : 'Live éteint');
  };
  setTimeout(blocLiveAdmin, 1500);

  /* ---------- 6 ter. Compte à rebours de la réservation (2 h) ---------- */
  function duree(ms) {
    var t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60;
    return (h ? h + ' h ' : '') + String(m).padStart(h ? 2 : 1, '0') + ' min ' + String(sec).padStart(2, '0') + ' s';
  }
  function boiteChrono(id, avant) {
    var b = document.getElementById(id);
    if (!b && avant) {
      b = document.createElement('div'); b.id = id; b.setAttribute('role', 'timer'); b.setAttribute('aria-live', 'off');
      b.style.cssText = 'border-radius:10px;padding:10px 12px;margin:10px 0;font-size:14px;line-height:1.4;text-align:center';
      avant.parentNode.insertBefore(b, avant);
    }
    return b;
  }
  function peindre(b, reste, texteFin) {
    if (reste <= 0) { b.style.background = '#fdecea'; b.style.color = '#b71c1c'; b.innerHTML = texteFin; return; }
    var urgent = reste < 15 * 60e3;
    b.style.background = urgent ? '#fdecea' : '#f6e3e6'; b.style.color = urgent ? '#b71c1c' : '#7a2e3b';
    b.innerHTML = '⏳ Vos pièces sont réservées encore <strong style="font-size:16px">' + duree(reste) + '</strong><br><span style="font-size:12px">Payez maintenant pour les garder.</span>';
  }
  function tictac() {
    // Panier : la réservation de chaque pièce live finit 2 h après le code
    var liste = document.getElementById('cart-items');
    var fins = (typeof cart !== 'undefined' ? cart : []).map(function (x) { return x.expire ? new Date(x.expire).getTime() : 0; }).filter(Boolean);
    var bc = boiteChrono('dl-chrono', liste);
    if (bc) {
      if (!fins.length) bc.style.display = 'none';
      else {
        bc.style.display = '';
        var reste = Math.min.apply(null, fins) - Date.now();
        if (reste <= 0) {
          var avant = cart.length;
          cart = cart.filter(function (x) { return !x.expire || new Date(x.expire).getTime() > Date.now(); });
          if (cart.length !== avant) { setDB('dl_cart', cart); updateCartUI(); toast('Réservation terminée : la pièce a été remise en vente.'); }
        } else peindre(bc, reste, '');
      }
    }
    // Après la commande : 2 h pour payer
    var d = window._dlPaiement, box = document.getElementById('pay-box');
    if (d && d.fin && box && box.style.display !== 'none') {
      var bp = boiteChrono('dl-chrono-pay', document.getElementById('btn-cb'));
      if (bp) peindre(bp, d.fin - Date.now(), 'La réservation de 2 h est terminée. Écrivez-nous à commandes@discount-live.fr si vous souhaitez toujours ces pièces.');
    }
  }
  setInterval(tictac, 1000);

  /* ---------- 6 quater. Se souvenir de la cliente sur ce téléphone ---------- */
  var CHAMPS = ['o-fname', 'o-lname', 'o-pseudo', 'o-phone', 'o-mail', 'o-addr', 'o-zip', 'o-city', 'o-country', 'o-relay'];
  function caseSouvenir() {
    var cgv = document.getElementById('o-cgv'); if (!cgv || document.getElementById('dl-souvenir')) return;
    var z = document.createElement('div'); z.style.cssText = 'font-size:13px;margin:10px 0 4px;display:flex;align-items:center;gap:8px;flex-wrap:wrap';
    var ok = true; try { ok = localStorage.getItem('dl_souvenir') !== 'non'; } catch (x) {}
    z.innerHTML = '<label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" id="dl-souvenir"' + (ok ? ' checked' : '') + '> Se souvenir de mes informations sur ce téléphone</label>' +
      '<a href="#" id="dl-oublier" style="font-size:12px;color:#7a2e3b">Effacer</a>';
    var bloc = cgv.closest('label, div') || cgv; bloc.parentNode.insertBefore(z, bloc);
    document.getElementById('dl-oublier').onclick = function (ev) {
      ev.preventDefault(); try { localStorage.removeItem('dl_cliente'); localStorage.removeItem('dl_paiement'); sessionStorage.removeItem('dl_brouillon'); } catch (x) {}
      window._dlPaiement = null;
      CHAMPS.forEach(function (id) { var el = document.getElementById(id); if (el && id !== 'o-country') el.value = ''; });
      toast('Vos informations ont été effacées de ce téléphone.');
    };
  }
  window.dlSeSouvenir = function () {
    var cb = document.getElementById('dl-souvenir');
    try {
      if (cb && !cb.checked) { localStorage.removeItem('dl_cliente'); localStorage.setItem('dl_souvenir', 'non'); return; }
      localStorage.setItem('dl_souvenir', 'oui');
      var o = {}; CHAMPS.forEach(function (id) { var el = document.getElementById(id); if (el) o[id] = el.value; });
      var sm = document.getElementById('ship-mode'); if (sm && sm.options[sm.selectedIndex]) o.mode = sm.options[sm.selectedIndex].getAttribute('data-label');
      localStorage.setItem('dl_cliente', JSON.stringify(o));
    } catch (x) {}
  };
  // Saisie en cours, gardée tant que l'onglet reste ouvert : recharger la page ne fait rien perdre
  function garderBrouillon() {
    var o = {}; CHAMPS.forEach(function (id) { var el = document.getElementById(id); if (el) o[id] = el.value; });
    var sm = document.getElementById('ship-mode'); if (sm && sm.options[sm.selectedIndex]) o.mode = sm.options[sm.selectedIndex].getAttribute('data-label');
    o.promo = (typeof activePromo !== 'undefined' && activePromo) ? activePromo.code : '';
    try { sessionStorage.setItem('dl_brouillon', JSON.stringify(o)); } catch (x) {}
  }
  var dejaRempli = false;
  window.addEventListener('pagehide', function () { if (dejaRempli) garderBrouillon(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && dejaRempli) garderBrouillon(); });
  function preRemplir() { // une seule fois par visite : ensuite, les choix de la cliente ne bougent plus
    if (dejaRempli) return; dejaRempli = true;
    var o, br = null; try { br = JSON.parse(sessionStorage.getItem('dl_brouillon') || 'null'); o = br || JSON.parse(localStorage.getItem('dl_cliente') || 'null'); } catch (x) { o = null; }
    if (!o) return;
    var pays = document.getElementById('o-country');
    if (pays && o['o-country'] && pays.value !== o['o-country'] && !pays.dataset.dlRempli) {
      pays.value = o['o-country']; pays.dataset.dlRempli = '1'; pays.dispatchEvent(new Event('change', { bubbles: true }));
    }
    CHAMPS.forEach(function (id) { var el = document.getElementById(id); if (el && id !== 'o-country' && !el.value && o[id] && (id !== 'o-relay' || !pays || pays.value === (o['o-country'] || 'France'))) el.value = o[id]; });
    if (br && br.promo && document.getElementById('promo-inp') && !activePromo) { document.getElementById('promo-inp').value = br.promo; applyPromo(); }
    var sm = document.getElementById('ship-mode');
    if (sm && o.mode) Array.from(sm.options).forEach(function (op, i) { if (op.getAttribute('data-label') === o.mode) sm.selectedIndex = i; });
    if (typeof updateCartUI === 'function') updateCartUI();
    if (window.checkSameLiveFreeShipping) setTimeout(checkSameLiveFreeShipping, 400);
  }
  // Page rechargée ou rouverte avant d'avoir payé : on remontre la commande et son numéro au lieu d'un panier vide
  function commandeGardee() {
    var g = dlPaiementGarde(); if (!g || !g.total || cart.length || typeof afficherCommande !== 'function') return;
    window._dlPaiement = g; afficherCommande(g);
  }
  var showPageOrig = window.showPage;
  if (typeof showPageOrig === 'function') {
    window.showPage = function (id) { var r = showPageOrig.apply(this, arguments); if (id === 'p-cart') { commandeGardee(); setTimeout(function () { caseSouvenir(); preRemplir(); }, 200); }
      if (id === 'p-client') { var g = dlPaiementGarde(), m = document.getElementById('c-mail'), n = document.getElementById('c-num'); if (g && m && n && !m.value && !n.value) { m.value = g.email; n.value = g.numero; } }
      return r; };
  }
  setTimeout(function () { caseSouvenir(); if (document.getElementById('p-cart') && document.getElementById('p-cart').offsetParent) preRemplir(); }, 1200);

  /* ---------- 6 bis. Paiement par carte (Stripe) ---------- */
  window.dlPaiementGarde = function () { var g = null; try { g = JSON.parse(localStorage.getItem('dl_paiement') || 'null'); } catch (x) {} return g && g.fin > Date.now() ? g : null; };
  window.dlPayer = async function (numero, email) {
    var d = window._dlPaiement || dlPaiementGarde() || {};
    numero = numero || d.numero; email = email || d.email;
    var btn = document.getElementById('btn-cb'), msg = document.getElementById('pay-msg');
    if (!numero || !email || typeof sb === 'undefined' || !sb) return;
    if (btn) { btn.disabled = true; btn.textContent = 'Ouverture du paiement sécurisé…'; }
    var r = await sb.functions.invoke('payer', { body: { numero: numero, email: email } });
    var url = r && r.data && r.data.url;
    if (url) { location.href = url; return; }
    var code = '';
    try { code = (r.data && r.data.erreur) || (r.error && r.error.context && (await r.error.context.json()).erreur) || ''; } catch (x) {}
    var txt = {
      paiement_non_configure: 'Le paiement par carte sera ouvert très bientôt. Votre commande est bien enregistrée et réservée 2 h.',
      deja_traitee: 'Cette commande est déjà payée ou n\'est plus en attente.',
      expiree: 'La réservation de 2 h est terminée : contactez-nous à commandes@discount-live.fr.'
    }[code] || 'Le paiement n\'a pas pu s\'ouvrir. Réessayez dans un instant.';
    if (msg && msg.offsetParent) msg.textContent = txt; else toast(txt); // depuis « Compte », la zone du panier est cachée
    if (btn) { btn.disabled = code !== 'paiement_non_configure' && code !== ''; btn.textContent = '💳 Payer par carte bancaire'; }
  };
  // Annuler une commande pas encore payée : les pièces reviennent tout de suite en vente (vérifié par le serveur)
  window.dlAnnulerCommande = function (numero, email) {
    var p = window._dlPaiement || {}, ecran = !numero; // ecran : bouton sous « Payer », juste après la commande
    numero = numero || p.numero; email = email || p.email;
    if (!numero || !email || typeof sb === 'undefined' || !sb) return;
    var d = document.createElement('div'); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'dl-annul-t');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    d.innerHTML = '<div class="box" style="max-width:380px;width:100%;margin:0;text-align:center"><h3 id="dl-annul-t" style="margin:0 0 8px">Annuler la commande ' + e(numero) + ' ?</h3>' +
      '<p style="font-size:15px;line-height:1.5;margin:0 0 16px">Vos pièces seront tout de suite remises en vente. Rien n\'a été débité.</p>' +
      '<button type="button" class="btn" data-r="" style="width:100%;min-height:46px">Garder ma commande</button><button type="button" class="btn" data-r="1" style="width:100%;min-height:46px;margin-top:8px;background:transparent;color:var(--dark)">Oui, annuler</button></div>';
    d.addEventListener('click', async function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (!b.dataset.r) { d.remove(); return; }
      d.querySelectorAll('button').forEach(function (x) { x.disabled = true; }); b.textContent = 'Annulation…';
      var r; try { r = await sb.rpc('annuler_ma_commande', { p_numero: numero, p_email: email }); } catch (x) { r = { error: { message: 'reseau' } }; }
      d.remove();
      if (r.error) { toast(/essais/.test(r.error.message || '') ? r.error.message : 'L\'annulation n\'a pas pu se faire. Vérifiez votre réseau et réessayez.'); return; }
      if (r.data === 'deja_payee') { toast('Cette commande est déjà payée. Écrivez-nous à sav@discount-live.fr.'); return; }
      if (r.data !== 'annulee' && r.data !== 'deja_annulee') { toast('Commande introuvable'); return; }
      toast('Commande ' + numero + ' annulée. Vos pièces sont remises en vente.');
      var o = typeof orders !== 'undefined' && orders.find(function (x) { return x.id === numero; }); if (o) o.status = 'Annulée';
      if (p.numero === numero) { window._dlPaiement = null; try { localStorage.removeItem('dl_paiement'); } catch (x) {} var z = document.getElementById('pay-box'); if (z) { z.style.display = 'none'; document.getElementById('p-cart').classList.remove('dl-confirmee'); } }
      if (ecran) showPage('p-live'); else loginClient();
      if (typeof syncFromSupabase === 'function') syncFromSupabase(true);
    });
    document.body.appendChild(d); dlModale(d, function () { d.remove(); });
  };
  // Erreur de saisie : la cliente corrige elle-même ses coordonnées tant que le colis n'est pas en préparation (vérifié par le serveur)
  window.dlCoordonnees = function (numero, email) {
    var d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'dl-co-t');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:20px;overflow:auto';
    var champ = function (k, nom, plus) { return '<label style="display:block;font-size:13px;font-weight:700;margin:0 0 8px">' + nom + '<input class="inp" data-k="' + k + '" style="width:100%;font-size:16px;font-weight:400;margin-top:4px" ' + plus + '></label>'; };
    d.innerHTML = '<form class="box" novalidate style="max-width:400px;width:100%;margin:auto"><h3 id="dl-co-t" style="margin:0 0 6px">Modifier mes coordonnées</h3>' +
      '<p style="font-size:14px;line-height:1.5;margin:0 0 14px;color:#555">Commande ' + e(numero) + '. Remplissez <strong>seulement ce qui est faux</strong> et laissez le reste vide.</p>' +
      champ('telephone', 'Téléphone', 'type="tel" inputmode="tel" autocomplete="tel" maxlength="30"') +
      champ('email', 'Adresse e-mail', 'type="email" inputmode="email" autocomplete="email" autocapitalize="none" maxlength="160"') +
      champ('nom', 'Prénom et nom', 'type="text" autocomplete="name" maxlength="120"') +
      champ('rue', 'Adresse (n° et rue)', 'type="text" autocomplete="street-address" maxlength="200"') +
      '<div class="form-row-2">' + champ('cp', 'Code postal', 'type="text" autocomplete="postal-code" maxlength="10"') + champ('ville', 'Ville', 'type="text" autocomplete="address-level2" maxlength="80"') + '</div>' +
      '<p style="font-size:12px;color:#666;margin:0 0 6px">Pour changer de point relais, de pays ou de mode de livraison, écrivez-nous à sav@discount-live.fr.</p>' +
      '<p data-err role="alert" style="color:#c62828;font-size:14px;margin:0 0 10px"></p>' +
      '<button type="submit" class="btn" style="width:100%;min-height:46px">Enregistrer</button><button type="button" class="btn" style="width:100%;min-height:46px;margin-top:8px;background:transparent;color:var(--dark)" onclick="dlFermerModale()">Fermer</button></form>';
    document.body.appendChild(d); dlModale(d, function () { d.remove(); });
    var er = d.querySelector('[data-err]'), ok = d.querySelector('[type=submit]'), lire = function (k) { return d.querySelector('[data-k=' + k + ']').value.trim(); };
    var faux = function (t, k) { er.textContent = t; if (k) d.querySelector('[data-k=' + k + ']').focus(); };
    d.querySelector('form').addEventListener('submit', async function (ev) {
      ev.preventDefault(); if (ok.disabled) return; er.textContent = '';
      var n = {}; ['telephone', 'email', 'nom', 'rue', 'cp', 'ville'].forEach(function (k) { var v = lire(k); if (v) n[k] = v; });
      if (!Object.keys(n).length) return faux('Remplissez au moins une case.', 'telephone');
      var f = n.email && typeof fauteEmail === 'function' ? fauteEmail(n.email) : ''; if (f) return faux('Vouliez-vous écrire ' + f + ' ?', 'email');
      if ((n.rue || n.cp || n.ville) && !(n.rue && n.cp && n.ville)) return faux('Pour changer l\'adresse, remplissez la rue, le code postal et la ville.', !n.rue ? 'rue' : !n.cp ? 'cp' : 'ville');
      ok.disabled = true; var r;
      try { r = await sb.rpc('modifier_mes_coordonnees', { p_numero: numero, p_email: email, p_nouveau: n }); } catch (x) { r = { error: { message: '' } }; }
      ok.disabled = false;
      if (r.error) return faux(/essais/.test(r.error.message || '') ? r.error.message : 'Connexion interrompue. Réessayez.');
      if (r.data !== 'ok') {
        var m = { telephone_invalide: ['Ce numéro est incomplet : vérifiez les chiffres.', 'telephone'], email_invalide: ['Vérifiez votre adresse e-mail.', 'email'], nom_invalide: ['Vérifiez votre nom.', 'nom'],
          adresse_invalide: ['Vérifiez la rue, le code postal et la ville.', 'rue'], rien: ['Ces informations sont déjà celles de votre commande.'],
          trop_tard: ['Votre colis est déjà en préparation. Écrivez-nous vite à sav@discount-live.fr.'], trop_de_changements: ['Cette commande a déjà été modifiée plusieurs fois. Écrivez-nous à sav@discount-live.fr.'],
          regroupee: ['Deux de vos commandes partent dans le même colis. Pour changer l\'adresse ou l\'e-mail, écrivez-nous à sav@discount-live.fr.'] }[r.data] || ['Commande introuvable.'];
        return faux(m[0], m[1]);
      }
      // les bonnes informations sont reprises pour la prochaine commande
      var vers = { telephone: 'o-phone', email: 'o-mail', rue: 'o-addr', cp: 'o-zip', ville: 'o-city' };
      try { var g = JSON.parse(localStorage.getItem('dl_cliente') || 'null'); if (g) { Object.keys(vers).forEach(function (k) { if (n[k]) g[vers[k]] = n[k]; }); localStorage.setItem('dl_cliente', JSON.stringify(g)); } } catch (x) {}
      Object.keys(vers).forEach(function (k) { var c = document.getElementById(vers[k]); if (n[k] && c && c.value) c.value = n[k]; });
      if (n.email) { // la commande se retrouve maintenant avec le nouvel e-mail
        n.email = n.email.toLowerCase();
        try { var pg = JSON.parse(localStorage.getItem('dl_paiement') || 'null'); if (pg && pg.numero === numero) { pg.email = n.email; localStorage.setItem('dl_paiement', JSON.stringify(pg)); } } catch (x) {}
        if (window._dlPaiement && window._dlPaiement.numero === numero) window._dlPaiement.email = n.email;
        var cm = document.getElementById('c-mail'); if (cm) cm.value = n.email;
      }
      window._dlCorrige = { numero: numero, n: n };
      dlFermerModale(); toast(n.email ? 'C\'est corrigé. Votre e-mail de commande repart vers ' + n.email + '.' : 'C\'est corrigé, merci !');
      var cn = document.getElementById('c-num'); if (cn && cn.value) loginClient(); // la commande se réaffiche avec les nouvelles coordonnées
    });
  };
  // Lien « Payer maintenant » de l'e-mail de rappel : ?payer=<jeton>
  async function payerParLien() {
    var j = new URLSearchParams(location.search).get('payer'); if (!j || !/^[0-9a-f-]{36}$/i.test(j)) return;
    history.replaceState(null, '', location.pathname);
    if (typeof sb === 'undefined' || !sb) return;
    toast('Ouverture du paiement sécurisé…');
    var r = await sb.functions.invoke('payer', { body: { jeton: j } });
    if (r && r.data && r.data.url) { location.href = r.data.url; return; }
    var code = ''; try { code = (r.data && r.data.erreur) || (r.error && r.error.context && (await r.error.context.json()).erreur) || ''; } catch (x) {}
    var txt = { paiement_non_configure: 'Le paiement par carte sera ouvert très bientôt. Votre commande reste réservée.',
      deja_traitee: 'Cette commande est déjà payée ou n\'est plus en attente. Merci !',
      expiree: 'La réservation de 2 h est terminée : les pièces ont été remises en vente. Écrivez-nous à commandes@discount-live.fr.',
      introuvable: 'Ce lien de paiement n\'est pas reconnu. Écrivez-nous à commandes@discount-live.fr.' }[code] || 'Le paiement n\'a pas pu s\'ouvrir. Réessayez dans un instant.';
    var d = document.createElement('div'); d.setAttribute('role', 'dialog');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    d.innerHTML = '<div class="box" style="max-width:380px;text-align:center"><p style="font-size:15px">' + txt + '</p><button type="button" class="btn" style="margin-top:12px;width:100%;min-height:46px" onclick="dlFermerModale()">Fermer</button></div>';
    document.body.appendChild(d); dlModale(d, function () { d.remove(); });
  }
  setTimeout(payerParLien, 600);
  function retourPaiement() {
    var q = new URLSearchParams(location.search), etat = q.get('paiement'); if (!etat || etat === 'essai') return; // « essai » : lien donné aux proches avant l'ouverture
    var num = (q.get('cmd') || '').replace(/[^A-Z0-9-]/gi, '');
    var ok = etat === 'ok';
    var d = document.createElement('div'); d.setAttribute('role', 'dialog');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    d.innerHTML = '<div class="box" style="max-width:380px;text-align:center"><h3 style="margin-bottom:8px">' + (ok ? 'Merci, paiement reçu ! 💗' : 'Paiement non effectué') + '</h3>' +
      '<p style="font-size:14px;color:#555">' + (ok ? 'Votre commande ' + num + ' est confirmée. Votre facture arrive par e-mail dans quelques instants, et votre colis part sous 24 h.'
        : 'Votre commande ' + num + ' reste réservée 2 h. Vous pouvez la payer ou l\'annuler depuis « Compte » (votre e-mail + ' + num + ').') + '</p>' +
      (!ok && dlPaiementGarde() && dlPaiementGarde().numero === num ? '<button type="button" class="btn" style="margin-top:12px;width:100%;min-height:46px" onclick="this.closest(\'[role=dialog]\').remove();dlPayer()">Réessayer le paiement</button>' : '') +
      '<button type="button" class="btn" style="margin-top:8px;width:100%;min-height:46px;background:transparent;color:var(--dark)" onclick="this.closest(\'[role=dialog]\').remove()">Fermer</button></div>';
    document.body.appendChild(d); dlModale(d, function () { d.remove(); });
    if (ok) { try { localStorage.removeItem('dl_paiement'); } catch (x) {} window._dlPaiementOk = true; try { localStorage.removeItem('dl_cart'); } catch (x) {} }
    history.replaceState(null, '', location.pathname);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', retourPaiement); else retourPaiement();

  /* ---------- 7. Port offert si même live (vérifié par le serveur, sans révéler d'info) ---------- */
  window._dlPortLive = 0;
  window.checkSameLiveFreeShipping = async function () {
    var pseudo = ((document.getElementById('o-pseudo') || {}).value || '').trim();
    var mail = ((document.getElementById('o-mail') || {}).value || '').trim();
    if (!pseudo || !mail || typeof sb === 'undefined' || !sb) return;
    var pays = ((document.getElementById('o-country') || {}).value || 'France');
    var g = function (id) { return ((document.getElementById(id) || {}).value || '').trim(); };
    // le port « déjà réglé » ne vaut que vers la même adresse : on l'envoie dès qu'elle est complète
    var adr = g('o-addr') && g('o-zip') && g('o-city') ? g('o-addr') + ', ' + g('o-zip') + ' ' + g('o-city') + ' (' + pays + ')' : null;
    var r = pays === 'France' ? await sb.rpc('port_deja_regle', { p_pseudo: pseudo, p_email: mail, p_adresse: adr }) : { data: null };
    var deja = Number(r.data) || 0, found = deja > 0, avant = window._dlPortLive; // port déjà réglé sur ce live
    window._dlPortLive = deja;
    var badge = document.getElementById('same-live-badge');
    if (badge) badge.style.display = found ? 'block' : 'none';
    if (found && !avant) toast('🎁 Frais de port offerts : vous avez déjà commandé sur ce live !');
    updateCartUI();
  };
  document.addEventListener('change', function (ev) {
    if (ev.target && ['o-country', 'o-addr', 'o-zip', 'o-city'].indexOf(ev.target.id) >= 0) setTimeout(function () { if (window.checkSameLiveFreeShipping) checkSameLiveFreeShipping(); }, 300);
  });


  /* ---------- 8. Admin : colis regroupés (même cliente, même jour) ---------- */
  function cleCliente(o) { return ((o.pseudo || '').replace(/[@\s]/g, '').toLowerCase()) || (o.mail || '').toLowerCase(); }
  function memeColis(o) {
    if (typeof orders === 'undefined') return [];
    var k = cleCliente(o);
    if (!k) return [];
    return orders.filter(function (x) {
      return x !== o && x.date === o.date && cleCliente(x) === k && !/annul/i.test(x.status || '');
    });
  }
  var refreshOrig = window.refreshAdmin;
  if (typeof refreshOrig === 'function') {
    window.refreshAdmin = function () {
      refreshOrig.apply(this, arguments);
      var zone = document.getElementById('a-orders');
      if (!zone || typeof orders === 'undefined') return;
      zone.querySelectorAll(':scope > .box').forEach(function (card) {
        var st = card.querySelector('strong');
        if (!st || card.querySelector('.dl-colis')) return;
        var id = (st.textContent || '').split(' — ')[0].trim();
        var o = orders.find(function (x) { return x.id === id; });
        if (!o) return;
        var mates = memeColis(o);
        if (!mates.length) return;
        var b = document.createElement('div');
        b.className = 'dl-colis';
        b.style.cssText = 'margin:6px 0;padding:6px 10px;border-radius:8px;background:#fff4d6;color:#7a5200;font-size:12px;font-weight:700';
        b.textContent = '📦 Même colis que ' + mates.map(function (m) { return m.id + (commandeEncaissee(m.status) ? '' : ' (non payée)'); }).join(', ');
        st.parentNode.insertAdjacentElement('afterend', b);
      });
    };
  }
  // Un numéro de suivi saisi sur une commande s'applique à tout le colis regroupé
  var suiviOrig = window.setTracking;
  if (typeof suiviOrig === 'function') {
    window.setTracking = async function (i, val) {
      if (await suiviOrig(i, val) === false) return false;
      if (window.boAller) return; // le back-office réunit déjà les commandes d'un même colis : on ne touche pas à celles qui ne sont pas prêtes
      var o = orders[i]; if (!o || !String(val || '').trim()) return;
      var mates = memeColis(o).filter(function (m) { return !m.tracking && /pay/i.test((m.status || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')); });
      for (var j = 0; j < mates.length; j++) await suiviOrig(orders.indexOf(mates[j]), val);
      if (mates.length) toast('Suivi appliqué au colis regroupé (' + (mates.length + 1) + ' commandes)');
    };
  }


  /* ---------- 9. MODE LIVE : produit / couleur / taille -> code + pièce réservée dans le stock ---------- */
  var ml = { ref: '', couleur: '', taille: '' }, mlLot = [], mlQte = 1, mlAttente = false; // mlLot : pièces déjà choisies pour ce code ; mlAttente : on attend le choix de la suivante
  function mlProduit() { return (typeof prods !== 'undefined' ? prods : []).find(function (p) { return p.id === ml.ref; }); }
  function mlStock(p, couleur, taille) {
    var cols = p.couleurs || [];
    if (!cols.length) return Number(p.stock) || 0;
    var c = cols.find(function (x) { return x.nom === couleur; }); if (!c) return 0;
    return (typeof stockTaille === 'function') ? stockTaille(c, taille) : (Number(c.stock) || 0);
  }
  function mlPris(p, couleur, taille) { // déjà choisi pour ce code : ce n'est plus disponible
    return mlLot.reduce(function (s, l) { return s + (l.ref === p.id && (couleur == null || l.couleur === couleur) && (taille == null || l.taille === taille) ? l.quantite : 0); }, 0);
  }
  function mlLibre(p, couleur, taille) { var cols = p.couleurs || []; return Math.max(0, mlStock(p, couleur, taille) - (cols.length ? mlPris(p, couleur, (cols.find(function (x) { return x.nom === couleur; }) || {}).tailles ? taille : null) : mlPris(p))); }
  function mlEuros(n) { return Number(n).toFixed(2).replace('.', ',') + '\u00a0€'; }
  function mlEnCours() { // la pièce choisie à l'écran, pas encore ajoutée à la liste
    var box = document.getElementById('dl-mode-live'), p = mlProduit();
    if (!p || mlAttente || !ml.taille || !(mlLibre(p, ml.couleur, ml.taille) > 0)) return null;
    return { ref: p.id, nom: p.nom, couleur: ml.couleur || '', taille: ml.taille, prix: Number(String(box.querySelector('.ml-prix').value).replace(',', '.')) || 0, quantite: mlQte, risque: box.querySelector('.ml-go').dataset.risque === '1' };
  }
  function mlCompte() { // récapitulatif, quantité et texte du bouton
    var box = document.getElementById('dl-mode-live'); if (!box) return;
    var c = mlEnCours(), p = mlProduit(), max = c ? Math.min(10, mlLibre(p, c.couleur, c.taille)) : 1;
    if (mlQte > max) { mlQte = max; c = mlEnCours(); }
    var tout = mlLot.concat(c || []), n = tout.reduce(function (s, l) { return s + l.quantite; }, 0), total = tout.reduce(function (s, l) { return s + l.quantite * l.prix; }, 0);
    box.querySelector('.ml-n').textContent = mlQte;
    box.querySelector('.ml-moins').disabled = !c || mlQte < 2; box.querySelector('.ml-plus').disabled = !c || mlQte >= max;
    box.querySelector('.ml-qte').hidden = box.querySelector('.ml-autre').hidden = !c;
    var z = box.querySelector('.ml-lot'); z.hidden = !mlLot.length; z.innerHTML = '';
    if (mlLot.length) {
      var t = document.createElement('strong'); t.textContent = 'Dans ce code : ' + n + (n > 1 ? ' pièces' : ' pièce'); z.appendChild(t);
      tout.forEach(function (l, i) {
        var d = document.createElement('div'), x = document.createElement('button'); d.className = 'ml-ligne';
        d.innerHTML = '<span>' + (l.quantite > 1 ? '<b>' + l.quantite + ' × </b>' : '') + e(l.nom) + (l.couleur ? ' – <b>' + e(l.couleur) + '</b>' : '') + ' · ' + e(l.taille) + '</span><span class="p">' + mlEuros(l.quantite * l.prix) + '</span>';
        x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'Enlever ' + l.nom + ' ' + l.couleur + ' ' + l.taille);
        x.onclick = function () { if (i < mlLot.length) mlLot.splice(i, 1); else { ml.couleur = ''; ml.taille = ''; mlAttente = true; } if (!mlLot.length) mlAttente = false; mlRendu(); };
        d.appendChild(x); z.appendChild(d);
      });
      if (!c) { var a = document.createElement('small'); a.textContent = 'Touchez une autre couleur ou taille, choisissez une autre pièce, ou créez le code.'; z.appendChild(a); }
    }
    var cle = mlCle(box.querySelector('.ml-pseudo').value), deja = cle.length > 1 && typeof liveCodes !== 'undefined' ? liveCodes.filter(function (k) { return mlCle(k.pseudo) === cle && k.cree && Date.now() - new Date(k.cree).getTime() < 7200000; }) : [];
    var nb = deja.filter(function (k) { return k.code === deja[0].code; }).length, h = box.querySelector('.ml-deja');
    h.textContent = deja.length ? 'Elle a déjà le code ' + deja[0].code + ' (' + nb + (nb > 1 ? ' pièces' : ' pièce') + ') : tout sera mis dans ce même code.' : '';
    var go = box.querySelector('.ml-go');
    if (go.dataset.confirme !== '1') go.textContent = (deja.length ? 'Ajouter au code ' + deja[0].code : 'Créer le code live') + (n > 1 ? ' · ' + n + ' pièces · ' + mlEuros(total) : '');
  }
  function mlCle(p) { return typeof pseudoSimple === 'function' ? pseudoSimple(p) : String(p || '').toLowerCase().replace(/[@\s]/g, ''); }
  function mlAutre() { // garde la pièce choisie et attend la suivante
    var c = mlEnCours(); if (!c) return;
    if (!(c.prix > 0)) return toast('Indiquez le prix du live');
    if (mlLot.reduce(function (s, l) { return s + l.quantite; }, c.quantite) > 20) return toast('20 pièces au maximum dans un code');
    var meme = mlLot.find(function (l) { return l.ref === c.ref && l.couleur === c.couleur && l.taille === c.taille && l.prix === c.prix && l.quantite + c.quantite <= 10; });
    if (meme) meme.quantite += c.quantite; else mlLot.push(c);
    ml.couleur = ''; ml.taille = ''; mlQte = 1; mlAttente = true; mlRendu();
  }
  function mlBouton(txt, actif, dispo, onclick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn'; b.textContent = txt; b.disabled = !dispo;
    b.style.cssText = 'padding:10px 12px;font-size:13px;min-width:48px;' + (actif ? '' : 'background:#fff;color:#161616;') + (dispo ? '' : 'opacity:.35;text-decoration:line-through;');
    b.onclick = onclick; return b;
  }
  function mlRendu() {
    var box = document.getElementById('dl-mode-live'); if (!box) return;
    var sel = box.querySelector('.ml-prod');
    var liste = (typeof prods !== 'undefined' ? prods : []);
    if (sel.options.length !== liste.length + 1) {
      sel.innerHTML = '<option value="">— Choisir la pièce présentée —</option>' + liste.map(function (p) {
        return '<option value="' + e(p.id) + '">' + e(p.nom) + ' — ' + Number(p.prix).toFixed(2) + ' € (stock ' + (typeof totalStock === 'function' ? totalStock(p) : p.stock) + ')</option>';
      }).join('');
      sel.value = ml.ref;
    }
    var p = mlProduit();
    var zc = box.querySelector('.ml-couleurs'), zt = box.querySelector('.ml-tailles');
    zc.innerHTML = ''; zt.innerHTML = '';
    if (!p) return mlCompte();
    var cols = p.couleurs || [];
    cols.forEach(function (c) {
      var q = Math.max(0, (Number(c.stock) || 0) - mlPris(p, c.nom)); zc.appendChild(mlBouton(c.nom + ' (' + q + ')', ml.couleur === c.nom, q > 0, function () { ml.couleur = c.nom; ml.taille = ''; mlQte = 1; mlAttente = false; mlRendu(); }));
    });
    if (cols.length && !ml.couleur && !mlAttente) { var dispo = cols.find(function (c) { return Number(c.stock) - mlPris(p, c.nom) > 0; }); if (dispo) { ml.couleur = dispo.nom; return mlRendu(); } }
    var tailles = (p.tailles || 'Unique').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    if (!(cols.length && !ml.couleur)) tailles.forEach(function (t) {
      var q = mlLibre(p, ml.couleur, t);
      zt.appendChild(mlBouton(t + ' (' + q + ')', ml.taille === t, q > 0, function () { ml.taille = t; mlQte = 1; mlAttente = false; mlRendu(); }));
    });
    if (!ml.taille && !mlAttente) { var t1 = tailles.find(function (t) { return mlLibre(p, ml.couleur, t) > 0; }); if (t1) { ml.taille = t1; return mlRendu(); } }
    var prix = box.querySelector('.ml-prix'); if (!prix.dataset.touche) mlAppliquerRemise(true);
    mlVoyant();
  }
  function mlAppliquerRemise(silencieux) {
    var box = document.getElementById('dl-mode-live'), p = mlProduit(); if (!box || !p) return;
    var r = Number(String(box.querySelector('.ml-remise').value).replace(',', '.')) || 0;
    if (r < 0) r = 0; if (r > 90) r = 90;
    var prix = box.querySelector('.ml-prix');
    prix.value = (Math.round(Number(p.prix) * (1 - r / 100) * 100) / 100).toFixed(2);
    if (!silencieux) prix.dataset.touche = r ? '1' : '';
    mlVoyant();
  }
  function mlVoyant() {
    var box = document.getElementById('dl-mode-live'); if (!box) return;
    var z = box.querySelector('.ml-voyant'), chips = box.querySelector('.ml-chips'), go = box.querySelector('.ml-go');
    var p = mlProduit(); go.dataset.confirme = ''; go.style.background = '';
    if (!p) { z.innerHTML = ''; chips.innerHTML = ''; go.dataset.risque = ''; return mlCompte(); }
    mlVoyantPrix(box, z, chips, go, p); mlCompte();
    if (mlAttente) { go.dataset.risque = ''; go.style.background = ''; }
  }
  function mlVoyantPrix(box, z, chips, go, p) {
    var prix = Number(String(box.querySelector('.ml-prix').value).replace(',', '.')) || 0;
    var m = prix > 0 && typeof window.dlMarge === 'function' ? window.dlMarge(p.id, prix) : null;
    // boutons de remise rapide
    var pcts = [10, 20, 30];
    chips.innerHTML = '';
    pcts.concat(m && !m.inconnu && m.promoMaxCatalogue > 0 ? ['max'] : []).forEach(function (v) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn';
      b.style.cssText = 'padding:6px 9px;font-size:12px;background:#fff;color:#161616';
      b.textContent = v === 'max' ? 'Max −' + m.promoMaxCatalogue + ' %' : '−' + v + ' %';
      b.onclick = function () { box.querySelector('.ml-remise').value = v === 'max' ? m.promoMaxCatalogue : v; mlAppliquerRemise(); };
      chips.appendChild(b);
    });
    var rem = Number(String(box.querySelector('.ml-remise').value).replace(',', '.')) || 0;
    if (!(prix > 0)) { z.innerHTML = '<span style="color:#c62828">Indiquez un prix.</span>'; go.dataset.risque = ''; return; }
    if (!m) { z.innerHTML = '<span style="color:#777">Chargement du voyant de marge…</span>'; return; }
    if (m.inconnu) { z.innerHTML = '<span style="color:#777">⚪ Prix d\'achat non renseigné pour cette pièce : ajoutez-le dans Produits pour voir la marge.</span>'; return; }
    var rond = { bon: '🟢', correct: '🟡', sous_min: '🟠', perte: '🔴' }[m.niveau];
    var txt = { bon: 'Bonne marge', correct: 'Marge correcte', sous_min: 'Remise exceptionnelle, sous votre marge mini (' + m.R.marge_min_pct + ' %)', perte: 'VENTE À PERTE' }[m.niveau];
    z.innerHTML = '<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:#fff;border:2px solid ' + m.couleur + '">' +
      '<span style="font-size:22px;line-height:1">' + rond + '</span><div><div style="font-weight:800;color:' + m.couleur + '">' + txt + ' : ' + m.eur(m.marge) + ' (' + m.taux.toFixed(0) + ' %)</div>' +
      '<div style="font-size:11px;color:#666">' + (rem ? 'Remise −' + String(rem).replace('.', ',') + ' % · ' : '') + 'max conseillé −' + m.promoMaxCatalogue + ' % · à perte au-delà de −' + m.promoPerteCatalogue + ' %</div></div></div>';
    if (m.niveau === 'perte') { go.style.background = m.couleur; go.dataset.risque = '1'; } else go.dataset.risque = '';
  }
  var mlOccupe = false;
  async function mlCreer() { // un double appui ne crée pas deux codes
    if (mlOccupe) return; mlOccupe = true;
    var go = document.querySelector('#dl-mode-live .ml-go'); go.disabled = true;
    try { await mlCreerVrai(); } catch (er) { toast('Connexion interrompue. Regardez la liste des codes avant de recommencer.'); } finally { mlOccupe = false; go.disabled = false; }
  }
  async function mlCreerVrai() {
    var box = document.getElementById('dl-mode-live');
    var pseudo = box.querySelector('.ml-pseudo').value.trim();
    var prix = Number(String(box.querySelector('.ml-prix').value).replace(',', '.'));
    var res = box.querySelector('.ml-res');
    var c0 = mlEnCours(), lignes = mlLot.concat(c0 || []);
    if (!lignes.length) return toast(ml.ref ? 'Cette pièce est épuisée' : 'Choisissez la pièce');
    if (!pseudo) return toast('Pseudo TikTok obligatoire');
    if (c0 && !(prix > 0)) return toast('Indiquez le prix du live');
    var risque = lignes.some(function (l) { return l.risque; });
    var go = box.querySelector('.ml-go');
    if (risque && go.dataset.confirme !== '1') {
      go.dataset.arme = Date.now(); go.dataset.confirme = '1'; go.textContent = '🔴 Vente à perte — toucher encore pour confirmer';
      setTimeout(function () { if (go.dataset.confirme === '1') mlVoyant(); }, 5000);
      return;
    }
    if (risque && Date.now() - Number(go.dataset.arme || 0) < 900) return; // double appui trop rapide : le message n'a pas pu être lu
    var r = await sb.rpc('creer_code_live_lot', { p_pseudo: pseudo, p_lignes: lignes.map(function (l) { return { ref: l.ref, couleur: l.couleur, taille: l.taille, prix: l.prix, quantite: l.quantite }; }) });
    if (r.error) { if (!r.error.code && typeof syncFromSupabase === 'function') await syncFromSupabase(); res.innerHTML = '<p style="color:#c62828;font-weight:700">' + (r.error.code ? e(r.error.message) : 'Connexion coupée. Le code est peut-être déjà créé : regardez la liste ci-dessous avant de recommencer.') + '</p>'; return; }
    var c = r.data[0];
    if (typeof syncFromSupabase === 'function') await syncFromSupabase();
    var nouvelles = lignes.reduce(function (s, l) { return s + l.quantite; }, 0), ajout = c.pieces > nouvelles;
    // ce que contient le code en entier, avec les pièces ajoutées plus tôt
    var toutes = function () { return (typeof liveCodes !== 'undefined' ? liveCodes : []).filter(function (k) { return k.code === c.code && mlCle(k.pseudo) === mlCle(c.pseudo); }).sort(function (a, b) { return a.db_id - b.db_id; }); };
    var liste = toutes(); if (!liste.length) lignes.forEach(function (l) { for (var i = 0; i < l.quantite; i++) liste.push({ prod: l.nom + (l.couleur ? ' – ' + l.couleur : ''), size: l.taille, price: l.prix }); });
    var qui = '@' + c.pseudo.replace(/^@/, ''), n = c.pieces;
    res.innerHTML = '<div style="text-align:center;padding:12px;border:2px dashed #161616;border-radius:12px;margin-top:10px">' +
      '<div style="font-size:12px;font-weight:700">' + (ajout ? 'AJOUTÉ AU CODE DE ' : 'CODE POUR ') + e(qui) + '</div>' +
      '<div style="font-size:38px;font-weight:900;letter-spacing:2px">' + e(c.code) + '</div>' +
      '<div style="font-size:14px;line-height:1.5">' + liste.map(function (k) { return e(k.prod) + ' · ' + e(k.size) + ' · ' + mlEuros(k.price); }).join('<br>') + (n > 1 ? '<br><strong>' + n + ' pièces · ' + mlEuros(c.total) + '</strong>' : '') + '</div>' +
      '<div style="font-size:12px;color:#6b6460;margin-top:4px">' + (n > 1 ? 'Pièces réservées' : 'Pièce réservée') + ' 2 h dans le stock</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px"><button type="button" class="btn ml-print" style="flex:1">🖨️ Étiquette</button>' +
      '<button type="button" class="btn ml-copy" style="flex:1;background:#fff;color:#161616">📋 Copier l\'annonce</button></div></div>';
    res.querySelector('.ml-print').onclick = function () { var l = toutes(); if (l.length) window.boEtiquettes(l[0].db_id); else toast('Code introuvable dans la liste : touchez Actualiser'); };
    res.querySelector('.ml-copy').onclick = function () {
      var txt = qui + ' votre code : ' + c.code + ' (' + liste.map(function (k) {
        var pc = (typeof prods !== 'undefined' ? prods : []).find(function (p) { return p.id === k.ref; }), plein = pc ? Number(pc.prix) : 0;
        return k.prod + ', ' + k.size + ', ' + mlEuros(k.price) + (plein > Number(k.price) ? ' au lieu de ' + mlEuros(plein) : '');
      }).join(' + ') + (n > 1 ? ' = ' + n + ' pièces, ' + mlEuros(c.total) : '') + ') → discount-live.fr — ' + (n > 1 ? 'réservées' : 'réservé') + ' 2 h !';
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast('Annonce copiée'); });
    };
    box.querySelector('.ml-pseudo').value = ''; mlLot = []; mlQte = 1; mlAttente = false;
    mlRendu();
    toast(ajout ? 'Ajouté au code ' + c.code + ' (' + n + ' pièces) ✅' : 'Code ' + c.code + ' créé, ' + (n > 1 ? n + ' pièces réservées' : 'pièce réservée') + ' ✅');
  }
  function creerModeLive() {
    var dash = document.getElementById('a-dash');
    if (!dash || document.getElementById('dl-mode-live')) return;
    var box = document.createElement('div');
    box.className = 'box'; box.id = 'dl-mode-live'; box.style.marginBottom = '14px';
    box.innerHTML = '<h3>🎥 Mode live</h3><p style="font-size:12px;color:#666;margin:4px 0 10px">Choisissez la pièce, la couleur et la taille. Pour plusieurs pièces (une rouge, une bleue…), touchez « + Ajouter une autre pièce ». Un seul code pour tout ; les pièces sont retirées du stock et rendues si elles ne sont pas payées en 2 h.</p>' +
      '<select class="inp ml-prod" aria-label="Pièce présentée"></select>' +
      '<div class="ml-couleurs" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0"></div>' +
      '<div class="ml-tailles" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0"></div>' +
      '<div class="ml-qte"><span>Quantité</span><button type="button" class="ml-moins" aria-label="Une de moins">−</button><b class="ml-n" aria-live="polite">1</b><button type="button" class="ml-plus" aria-label="Une de plus">+</button></div>' +
      '<div style="display:flex;gap:6px"><input class="inp ml-pseudo" aria-label="Pseudo TikTok" placeholder="@pseudo TikTok *" style="flex:2;margin:0">' +
      '<label style="flex:1;display:flex;align-items:center;gap:4px;margin:0"><input class="inp ml-prix" aria-label="Prix en euros" inputmode="decimal" placeholder="Prix" style="flex:1;margin:0;min-width:0"><strong>€</strong></label></div>' +
      '<div style="display:flex;gap:6px;margin-top:6px;align-items:center;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:4px;margin:0;font-size:13px">Remise <input class="inp ml-remise" aria-label="Remise en %" inputmode="decimal" placeholder="0" style="width:70px;margin:0"><strong>%</strong></label>' +
      '<span class="ml-chips" style="display:flex;gap:5px;flex-wrap:wrap"></span></div>' +
      '<div class="ml-voyant" style="margin-top:6px;font-size:13px"></div>' +
      '<style>.ml-qte{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:14px;font-weight:600}.ml-qte[hidden],.ml-autre[hidden],.ml-lot[hidden]{display:none!important}.ml-qte button{width:46px;height:46px;border:1px solid #d9cec7;border-radius:10px;background:#fff;color:#161616;font-size:22px;cursor:pointer}.ml-qte button:disabled{opacity:.35}.ml-qte b{min-width:26px;text-align:center;font-size:19px}' +
      '.ml-autre{width:100%;min-height:48px;margin-top:10px;border:1.5px solid #7a2e3b;border-radius:10px;background:#fff;color:#7a2e3b;font:inherit;font-size:15px;font-weight:700;cursor:pointer}.ml-lot{margin-top:10px;padding:10px 12px;border-radius:12px;background:#f6e3e6;font-size:14px;color:#161616}.ml-lot>strong{color:#7a2e3b}.ml-lot small{display:block;font-size:13px;color:#4c413d;margin-top:4px}.ml-ligne{display:flex;align-items:center;gap:8px;border-top:1px solid #e5c9ce;margin-top:6px;padding-top:6px;line-height:1.35}.ml-ligne span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.ml-ligne .p{white-space:nowrap}.ml-ligne button{width:44px;height:44px;flex:none;border:0;border-radius:10px;background:#fff;color:#b3261e;font-size:16px;cursor:pointer}.ml-deja{font-size:13.5px;font-weight:600;color:#24602a;margin-top:8px}.ml-deja:empty{display:none}</style>' +
      '<button type="button" class="ml-autre" hidden>+ Ajouter une autre pièce</button><div class="ml-lot" hidden></div><div class="ml-deja" aria-live="polite"></div>' +
      '<button type="button" class="btn ml-go" style="width:100%;margin-top:8px;padding:14px;font-size:15px">Créer le code live</button><div class="ml-res"></div>';
    var zone = document.getElementById('dl-mode-live-zone');
    if (zone) { box.className = ''; box.style.marginBottom = '6px'; zone.appendChild(box); } else dash.insertBefore(box, dash.firstChild);
    box.querySelector('.ml-prod').onchange = function () { ml = { ref: this.value, couleur: '', taille: '' }; mlQte = 1; mlAttente = false; box.querySelector('.ml-prix').dataset.touche = ''; box.querySelector('.ml-remise').value = ''; mlRendu(); };
    box.querySelector('.ml-prix').oninput = function () {
      this.dataset.touche = '1'; var p = mlProduit(), v = Number(String(this.value).replace(',', '.'));
      box.querySelector('.ml-remise').value = p && v && v < Number(p.prix) ? String(Math.round((1 - v / Number(p.prix)) * 1000) / 10).replace('.', ',') : '';
      mlVoyant();
    };
    box.querySelector('.ml-remise').oninput = function () { mlAppliquerRemise(); };
    box.querySelector('.ml-pseudo').onkeydown = function (ev) { if (ev.key === 'Enter') mlCreer(); };
    box.querySelector('.ml-go').onclick = mlCreer;
    box.querySelector('.ml-pseudo').oninput = mlCompte;
    box.querySelector('.ml-autre').onclick = mlAutre;
    box.querySelector('.ml-moins').onclick = function () { if (mlQte > 1) mlQte--; mlCompte(); };
    box.querySelector('.ml-plus').onclick = function () { mlQte++; mlCompte(); };
    window.dlAjouterAuCode = function (id) { // depuis la liste : même cliente, même code
      var k = liveCodes.find(function (x) { return x.db_id === id; }); if (!k) return;
      box.querySelector('.ml-pseudo').value = k.pseudo; box.querySelector('.ml-res').innerHTML = ''; mlCompte();
      box.scrollIntoView({ behavior: 'smooth', block: 'start' }); toast('Choisissez la pièce à ajouter au code ' + k.code);
    };
    mlRendu();
  }
  setInterval(function () { if (adminOuvert()) creerModeLive(); }, 1500);
  document.addEventListener('dl-marges-pretes', function () { mlVoyant(); });


  /* ---------- 10. Espace client sécurisé (e-mail + n° de commande) ---------- */
  // Ce qui est enregistré pour la livraison (en partie caché), et en vert ce que la cliente vient de corriger
  function coordonneesVues(o) {
    var c = o.coordonnees, v = window._dlCorrige && window._dlCorrige.numero === o.numero_commande ? window._dlCorrige.n : null, h = '';
    if (v) h += '<div style="background:#e8f5e9;color:#1b5e20;border-radius:8px;padding:10px 12px;margin:8px 0;font-size:14px;line-height:1.6"><strong>✓ C\'est bien enregistré</strong>' +
      [['Téléphone', v.telephone], ['E-mail', v.email], ['Nom', v.nom], ['Adresse', v.rue ? v.rue + ', ' + v.cp + ' ' + v.ville : '']].filter(function (x) { return x[1]; }).map(function (x) { return '<br>' + x[0] + ' : ' + e(x[1]); }).join('') + '</div>';
    if (c) h += '<div style="border-top:1px solid var(--border);margin-top:8px;padding-top:8px;font-size:13px;line-height:1.6;overflow-wrap:anywhere"><strong>Mes coordonnées pour cette commande</strong>' +
      [['Nom', c.nom], ['Téléphone', c.telephone], ['Adresse', c.adresse], ['Point relais', c.relais]].filter(function (x) { return x[1]; }).map(function (x) { return '<br>' + x[0] + ' : ' + e(x[1]); }).join('') +
      (c.modifie_le ? '<br><span style="color:#666">Modifiées le ' + new Date(c.modifie_le).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '</span>' : '') +
      // sans bouton « Modifier », on explique pourquoi
      (c.modifiable || /^(annul|test)/i.test(o.statut || '') ? '' : '<p style="margin:8px 0;padding:8px 11px;border-radius:8px;background:#fff4d6;color:#7a5200;line-height:1.5">' +
        (/^(exp|livr)/i.test(o.statut || '') || o.tracking ? 'Votre colis est parti : ces informations ne peuvent plus être modifiées.' : 'Votre colis est en préparation : ces informations ne peuvent plus être modifiées ici.') +
        ' Une erreur ? Écrivez-nous vite à <a href="mailto:sav@discount-live.fr?subject=' + encodeURIComponent('Commande ' + o.numero_commande) + '" style="color:inherit;font-weight:700">sav@discount-live.fr</a>.</p>') + '</div>';
    return h;
  }
  window.loginClient = async function () {
    var mail = (document.getElementById('c-mail').value || '').trim();
    var numEl = document.getElementById('c-num');
    var num = numEl ? numCommande(numEl.value) : '';
    if (!mail || !num) return toast('Entrez votre e-mail et un numéro de commande');
    var ferr = typeof fauteEmail === 'function' ? fauteEmail(mail) : ''; if (ferr) return toast('Vérifiez votre e-mail : vouliez-vous écrire ' + ferr + ' ?');
    var r = await sb.rpc('mes_commandes', { p_email: mail, p_numero: num });
    if (r.error) return toast(r.error.message);
    if (!r.data || !r.data.length) return toast('Commande introuvable. Vérifiez le numéro (TIK- et 6 chiffres) et l\'e-mail utilisé pour commander.');
    document.getElementById('c-login').style.display = 'none';
    document.getElementById('c-dash').style.display = 'block';
    document.getElementById('c-user-mail').textContent = mail;
    var liste = r.data || [];
    document.getElementById('c-orders').innerHTML = liste.length ? liste.map(function (o) {
      var arts = (Array.isArray(o.articles) ? o.articles : []).map(function (a) { return (a.qty || 1) + ' × ' + e(a.nom || a.prod || 'Article') + ' (' + e(a.size || 'Unique') + (a.color ? ' / ' + e(a.color) : '') + ')'; }).join('<br>');
      return '<div class="box" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong>' + e(o.numero_commande) + '</strong><span class="tag">' + e(statutClair(o.statut)) + '</span></div>' +
        '<p style="font-size:12px;color:#555;margin:4px 0">' + new Date(o.created_at).toLocaleDateString('fr-FR') + ' — ' + Number(o.total).toFixed(2).replace('.', ',') + ' € — ' + e(o.livraison_mode || '') + '</p>' +
        '<p style="font-size:13px;margin:6px 0">' + arts + '</p>' +
        (/^en attente/i.test(o.statut || '') ? '<button class="btn" style="width:100%;margin:6px 0" onclick="dlPayer(\'' + e(o.numero_commande) + '\', \'' + e(mail) + '\')">💳 Payer cette commande par carte</button><button type="button" style="display:block;width:100%;min-height:44px;margin-top:4px;background:none;border:0;font:inherit;font-size:14px;font-weight:700;color:var(--rose);text-decoration:underline;cursor:pointer" onclick="dlAnnulerCommande(\'' + e(o.numero_commande) + '\', \'' + e(mail) + '\')">Annuler cette commande</button>' : '') +
        coordonneesVues(o) +
        ((o.coordonnees ? o.coordonnees.modifiable : /^(en attente|payée)/i.test(o.statut || '')) ? '<button type="button" style="display:block;width:100%;min-height:44px;background:none;border:0;font:inherit;font-size:14px;font-weight:700;color:var(--rose);text-decoration:underline;cursor:pointer" onclick="dlCoordonnees(\'' + e(o.numero_commande) + '\', \'' + e(mail) + '\')">Modifier mes coordonnées</button>' : '') +
        (o.tracking ? '<p style="font-size:13px">📦 Suivi : <strong>' + e(o.tracking) + '</strong></p>' : '') +
        (o.facture_num ? '<p style="font-size:12px;color:#555">🧾 Facture ' + e(o.facture_num) + ' (envoyée par e-mail)</p>' : '') +
        (o.retour ? '<p style="font-size:12px">↩️ Retour ' + e(o.retour) + '</p>' : (/pay|exp|livr/i.test((o.statut || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')) ? '<a href="#retour" onclick="showPage(\'p-retour\');return false;" style="font-size:12px;font-weight:700;color:inherit">Demander un retour</a>' : '')) +
        '</div>';
    }).join('') : '<p style="color:#666">Aucune commande.</p>';
  };


  /* ---------- 11. Admin : liste des codes promo ---------- */
  window.dlListePromos = async function () {
    var z = document.getElementById('pr-liste'); if (!z || !sb) return;
    var r = await sb.from('codes_promo').select('*').order('cree_le', { ascending: false }).limit(50);
    if (r.error) return;
    z.innerHTML = (r.data || []).map(function (p) {
      var etat = !p.actif ? 'désactivé' : (p.expire_le && new Date(p.expire_le) < new Date() ? 'expiré' : (p.usages_max && p.usages >= p.usages_max ? 'épuisé' : 'actif'));
      return '<div class="row" style="font-size:12px"><span><strong>' + e(p.code) + '</strong> −' + e(p.pct) + ' % • ' + e(p.usages) + (p.usages_max ? '/' + e(p.usages_max) : '') + ' ' + (p.usages > 1 ? 'utilisations' : 'utilisation') +
        (p.expire_le ? ' • jusqu\'au ' + new Date(p.expire_le).toLocaleDateString('fr-FR') : '') + (p.email_reserve ? ' • réservé ' + e(p.email_reserve) : '') + ' • <em>' + etat + '</em></span>' +
        (p.actif ? '<button type="button" class="btn" style="padding:4px 8px;font-size:11px" onclick="dlStopPromo(\'' + e(p.code) + '\')">Désactiver</button>' : '') + '</div>';
    }).join('') || '<p style="font-size:12px;color:#666">Aucun code.</p>';
  };
  window.dlStopPromo = async function (code) { await sb.from('codes_promo').update({ actif: false }).eq('code', code); toast('Code ' + code + ' désactivé'); dlListePromos(); };
  setInterval(function () { var z = document.getElementById('pr-liste'); if (z && adminOuvert() && !z.dataset.ok) { z.dataset.ok = '1'; dlListePromos(); } }, 2000);


  /* ---------- 12. « Prévenez-moi » quand une couleur / taille revient ---------- */
  function taillesEpuisees() { // tailles qu'on ne peut plus commander dans la couleur affichée ; [''] = l'article entier
    var p = currentProd, cols = p.couleurs || [], c = cols[selectedColorIdx];
    if (!cols.length) return Number(p.stock) <= 0 ? [''] : [];
    if (!c) return [];
    if (!c.tailles) return Number(c.stock) <= 0 ? [''] : [];
    return couperTailles(p.tailles).filter(function (t) { return stockTaille(c, t) <= 0; });
  }
  function zoneAlerte() {
    var zone = document.getElementById('dl-alerte'); if (zone) zone.remove();
    if (typeof currentProd === 'undefined' || !currentProd || !document.querySelector('#prod-detail-box .prod-detail')) return;
    var l = taillesEpuisees(), p = currentProd, col = (p.couleurs || [])[selectedColorIdx] || {}; if (!l.length) return;
    var apres = document.getElementById('color-stock') || document.querySelector('#prod-detail-box .size-group') || document.getElementById('btn-add-cart'); if (!apres) return;
    zone = document.createElement('div'); zone.id = 'dl-alerte'; zone.style.margin = '6px 0 10px';
    zone.innerHTML = '<button type="button" class="btn" style="width:100%;background:#fff;color:#161616;text-transform:none">' + (l[0] ? 'Taille ' + e(l.join(', ')) + ' épuisée ? ' : '') + 'Prévenez-moi de son retour</button>';
    apres.insertAdjacentElement('afterend', zone);
    zone.querySelector('button').onclick = function () {
      zone.innerHTML = (l.length > 1 ? '<select class="inp" aria-label="Votre taille" style="margin:0 0 6px;width:100%">' + l.map(function (t) { return '<option>' + e(t) + '</option>'; }).join('') + '</select>' : '') +
        '<div style="display:flex;gap:6px"><input type="email" class="inp" autocomplete="email" aria-label="Votre e-mail" placeholder="Votre e-mail" style="margin:0;flex:1;min-width:0"><button type="button" class="btn">OK</button></div>' +
        '<p style="font-size:12px;color:#5b4a46;margin-top:4px">Un seul e-mail, uniquement pour cette pièce.</p>';
      var inp = zone.querySelector('input'), sel = zone.querySelector('select'), ok = zone.querySelector('button'); inp.focus();
      ok.onclick = async function () {
        var m = inp.value.trim(), f = fauteEmail(m);
        if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(m)) { inp.focus(); return toast('Vérifiez votre adresse e-mail'); }
        if (f) { inp.focus(); return toast('Vérifiez votre e-mail : vouliez-vous écrire ' + f + ' ?'); }
        ok.disabled = true;
        var r; try { r = await sb.rpc('demander_alerte_stock', { p_email: m, p_ref: p.id, p_couleur: col.nom || '', p_taille: sel ? sel.value : l[0] }); } catch (x) { r = { error: { message: 'Connexion interrompue, réessayez' } }; }
        ok.disabled = false;
        if (r.error) return toast(r.error.message);
        zone.innerHTML = '<p style="font-size:14px;font-weight:700;color:#24602a">C\'est noté. Vous recevrez un e-mail dès son retour.</p>';
      };
    };
  }
  ['updateColorUI', 'openDetail'].forEach(function (nom) {
    var orig = window[nom]; if (typeof orig !== 'function') return;
    window[nom] = function () {
      var ouvert = nom === 'updateColorUI' && document.querySelector('#dl-alerte input'), r = orig.apply(this, arguments);
      if (!ouvert || !ouvert.isConnected || !document.activeElement || !ouvert.closest('#dl-alerte').contains(document.activeElement)) zoneAlerte(); // ne pas effacer un e-mail en cours de saisie
      return r;
    };
  });


  /* ---------- 12 bis. Déconnexion de l'admin (efface aussi les commandes gardées sur cet appareil) ---------- */
  window.dlDeconnexionAdmin = async function () {
    try { await sb.auth.signOut(); } catch (er) {}
    ['dl_orders', 'dl_codes'].forEach(function (k) { try { localStorage.removeItem(k); } catch (er) {} });
    location.reload();
  };
  setInterval(function () {
    var dash = document.getElementById('a-dash'); if (!dash || dash.style.display !== 'block' || document.getElementById('dl-deconnexion')) return;
    var b = document.createElement('button'); b.id = 'dl-deconnexion'; b.type = 'button'; b.className = 'btn';
    b.style.cssText = 'width:100%;margin:14px 0 0;background:#fff;color:#161616;font-size:12px';
    b.textContent = 'Se déconnecter de l\'admin'; b.onclick = window.dlDeconnexionAdmin; dash.appendChild(b);
  }, 1500);

  /* ---------- 13. Double authentification (code à 6 chiffres) sur l'admin ---------- */
  function afficherDashboard() {
    document.getElementById('a-login').style.display = 'none';
    document.getElementById('a-dash').style.display = 'block';
    Promise.resolve(typeof syncFromSupabase === 'function' ? syncFromSupabase() : null).then(function () {
      if (typeof refreshAdmin === 'function') refreshAdmin();
      if (typeof window.updateKPIs === 'function') window.updateKPIs();
      proposerA2F();
    });
  }
  function zoneCode(titre, aide, valider) {
    var box = document.getElementById('a-login');
    var z = document.getElementById('a-2fa'); if (z) z.remove();
    z = document.createElement('div'); z.id = 'a-2fa'; z.style.marginTop = '12px';
    z.innerHTML = '<p style="font-weight:700">' + titre + '</p><p style="font-size:12px;color:#666;margin:4px 0 8px">' + aide + '</p>' +
      '<input class="inp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="Code à 6 chiffres" placeholder="123456" style="font-size:22px;letter-spacing:6px;text-align:center">' +
      '<button type="button" class="btn" style="width:100%;margin-top:8px">Valider</button><p class="a2f-err" style="color:#c62828;font-size:13px;margin-top:6px"></p>';
    box.appendChild(z);
    var inp = z.querySelector('input'); inp.focus();
    var go = function () { valider(inp.value.replace(/\D/g, ''), z.querySelector('.a2f-err')); };
    z.querySelector('button').onclick = go;
    inp.onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
    return z;
  }
  var connexionEnCours = false;
  window.loginAdmin = async function () {
    var email = ((document.getElementById('a-email') || {}).value || '').trim();
    var pass = (document.getElementById('a-pass').value || '').trim();
    if (!email || !pass) return toast('Saisissez votre e-mail et votre mot de passe');
    if (connexionEnCours) return; connexionEnCours = true;
    var r;
    try {
      var jeton = typeof window.dlHumain === 'function' ? await window.dlHumain('connexion', document.querySelector('#a-login button[onclick="loginAdmin()"]')) : '';
      r = await sb.auth.signInWithPassword({ email: email, password: pass, options: jeton ? { captchaToken: jeton } : {} });
    } catch (x) { return toast('Connexion interrompue, réessayez'); }
    finally { connexionEnCours = false; }
    if (r.error && /captcha/i.test((r.error.code || '') + ' ' + r.error.message)) return toast('La vérification anti-robot n\'a pas abouti, réessayez');
    if (r.error || !r.data.user) return toast('❌ Identifiants incorrects');
    var aal = (await sb.auth.mfa.getAuthenticatorAssuranceLevel()).data || {};
    if (aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      var f = ((await sb.auth.mfa.listFactors()).data || {}).totp || [];
      var facteur = f.find(function (x) { return x.status === 'verified'; });
      if (!facteur) return afficherDashboard();
      zoneCode('Code de sécurité', 'Ouvrez votre application d\'authentification et tapez le code à 6 chiffres « Discount Live ».', async function (code, err) {
        var v = await sb.auth.mfa.challengeAndVerify({ factorId: facteur.id, code: code });
        if (v.error) { err.textContent = 'Code incorrect ou expiré, réessaie.'; return; }
        document.getElementById('a-2fa').remove();
        toast('Connexion sécurisée réussie 🔒'); afficherDashboard();
      });
      return;
    }
    toast('Connexion réussie'); afficherDashboard();
  };
  async function proposerA2F() {
    var dash = document.getElementById('a-dash');
    if (!dash || document.getElementById('a-2fa-offre')) return;
    var f = ((await sb.auth.mfa.listFactors()).data || {}).totp || [];
    if (f.some(function (x) { return x.status === 'verified'; })) return;
    try { if (localStorage.getItem('dl_a2f_plus_tard')) return; } catch (er) {}
    var b = document.createElement('div'); b.id = 'a-2fa-offre'; b.className = 'box'; b.style.cssText = 'margin-bottom:14px;border:2px solid #9e4758';
    b.innerHTML = '<p style="font-weight:700">🔐 Protégez votre admin avec un code à 6 chiffres</p><p style="font-size:12px;color:#555;margin:4px 0 8px">Même si votre mot de passe fuite, personne ne pourra entrer sans votre téléphone. Il vous faut une app comme « Authenticator » de Google ou Microsoft (gratuite).</p>' +
      '<button type="button" class="btn" style="width:100%">Activer la double authentification</button>' +
      '<button type="button" class="btn a2f-non" style="width:100%;margin-top:6px;background:#fff;color:#161616">Pas maintenant</button><div class="a2f-zone"></div>';
    dash.insertBefore(b, dash.firstChild);
    b.querySelector('.a2f-non').onclick = function () { try { localStorage.setItem('dl_a2f_plus_tard', '1'); } catch (er) {} b.remove(); };
    b.querySelector('button').onclick = async function () {
      (((await sb.auth.mfa.listFactors()).data || {}).all || []).forEach(function (x) { if (x.status !== 'verified') sb.auth.mfa.unenroll({ factorId: x.id }); });
      var en = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Discount Live ' + Date.now() });
      if (en.error) return toast(en.error.message);
      var z = b.querySelector('.a2f-zone');
      z.innerHTML = '<p style="font-size:13px;margin-top:10px"><strong>1.</strong> Dans votre app d\'authentification, ajoutez un compte en scannant ce QR code' +
        ' <em>(sur le même iPhone : copie plutôt la clé ci-dessous et colle-la dans l\'app)</em> :</p>' +
        '<img alt="QR code de double authentification" src="' + en.data.totp.qr_code + '" style="width:190px;height:190px;display:block;margin:8px auto;background:#fff;padding:6px;border-radius:8px">' +
        '<p style="font-size:12px;text-align:center;word-break:break-all">Clé : <strong>' + e(en.data.totp.secret) + '</strong></p>' +
        '<p style="font-size:13px;margin-top:8px"><strong>2.</strong> Tapez le code à 6 chiffres affiché par l\'app :</p>' +
        '<input class="inp" inputmode="numeric" maxlength="6" aria-label="Code à 6 chiffres" placeholder="123456" style="font-size:22px;letter-spacing:6px;text-align:center">' +
        '<button type="button" class="btn" style="width:100%;margin-top:8px">Confirmer</button><p class="a2f-err" style="color:#c62828;font-size:13px"></p>';
      z.querySelector('button').onclick = async function () {
        var v = await sb.auth.mfa.challengeAndVerify({ factorId: en.data.id, code: z.querySelector('input').value.replace(/\D/g, '') });
        if (v.error) { z.querySelector('.a2f-err').textContent = 'Code incorrect, réessaie avec le code actuel.'; return; }
        b.innerHTML = '<p style="font-weight:700;color:#2e7d32">✅ Double authentification activée. Le code te sera demandé à chaque connexion.</p>';
      };
    };
  }


  /* ---------- 14. Temps réel : stock, codes live et commandes mis à jour instantanément ---------- */
  var tDirect = null, dernierGeste = 0;
  // Coupure possible : lien avec ?direct=0 (ex. page utilisée par un agent) ou bouton dans l'admin
  try { if (/[?&]direct=0/.test(location.search)) localStorage.setItem('dl_direct_off', '1'); if (/[?&]direct=1/.test(location.search)) localStorage.removeItem('dl_direct_off'); } catch (er) {}
  function directCoupe() { try { return localStorage.getItem('dl_direct_off') === '1'; } catch (er) { return false; } }
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) { document.addEventListener(ev, function () { dernierGeste = Date.now(); }, { passive: true, capture: true }); });
  function occupe() {
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.id !== 'adm-order-search') return true;      // en train de taper / choisir
    if (Date.now() - dernierGeste < (adminOuvert() ? 900 : 2500)) return true;                          // vient de cliquer / défiler
    if (document.querySelector('.modal.active, .modal.show, dialog[open]')) return true;
    if (document.querySelector('#p-admin [data-dl-modifie]')) return true;      // un champ admin modifié pas encore enregistré
    return false;
  }
  document.addEventListener('input', function (ev) { var t = ev.target; if (t && t.closest && t.closest('#p-admin') && t.id !== 'adm-order-search' && !t.closest('#t-orders .bo-sortir, .bo-etape')) t.setAttribute('data-dl-modifie', '1'); }, true);
  document.addEventListener('click', function (ev) { var t = ev.target; if (t && t.closest && t.closest('#p-admin button')) setTimeout(function () { document.querySelectorAll('#p-admin [data-dl-modifie]').forEach(function (x) { x.removeAttribute('data-dl-modifie'); }); }, 1500); }, true);
  function rafraichirDirect() {
    if (directCoupe()) return;
    clearTimeout(tDirect);
    tDirect = setTimeout(async function () {
      if (occupe()) { rafraichirDirect(); return; }                               // on attend que tu aies fini
      var y = window.scrollY;
      if (typeof syncFromSupabase === 'function') await syncFromSupabase();
      if (typeof mlRendu === 'function' && document.getElementById('dl-mode-live')) mlRendu();
      var det = document.getElementById('p-detail');
      if (det && det.classList.contains('active') && typeof currentProd !== 'undefined' && currentProd && typeof prods !== 'undefined') {
        var np = prods.find(function (x) { return x.id === currentProd.id; });
        if (np) { currentProd = np; if ((np.couleurs || []).length && typeof updateColorUI === 'function') updateColorUI(); }
      }
      if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);               // on ne bouge jamais la page
    }, adminOuvert() ? 150 : 400);
  }
  window.dlDirectRecu = rafraichirDirect;
  // Liaison permanente réservée à l'équipe : l'offre de la base en accepte 200 en tout, les visiteuses n'en prennent donc aucune.
  // La boutique, elle, relit les articles toutes les 30 à 50 s ; le stock exact est toujours revérifié à la commande.
  async function brancherDirect() {
    if (directCoupe() || typeof sb === 'undefined' || !sb || !sb.channel || window._dlDirect) return;
    if (!(await estEquipe()) || window._dlDirect) return;
    window._dlDirect = sb.channel('dl-direct')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'produits' }, rafraichirDirect)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'codes_live' }, rafraichirDirect)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, function (ch) {
        if (ch.eventType === 'INSERT' && adminOuvert()) toast('🛍️ Nouvelle commande ' + ((ch.new || {}).numero_commande || '') + ' !');
        var avant = orders.find(function (o) { return o.db_id === (ch.new || {}).id; });
        if (ch.eventType === 'UPDATE' && adminOuvert() && commandeEncaissee((ch.new || {}).statut) && avant && /attente/i.test(avant.status || '')) toast('💰 Paiement reçu : ' + (ch.new.numero_commande || ''));
        rafraichirDirect();
      })
      .subscribe(function (etat, err) {
        window._dlDirectEtat = etat;
        if (/debugdirect/.test(location.search)) {
          var d = document.getElementById('dl-debug-direct') || document.body.appendChild(Object.assign(document.createElement('p'), { id: 'dl-debug-direct' }));
          d.textContent = 'Direct : ' + etat + (err ? ' — ' + (err.message || err) : '');
        }
      });
  }
  brancherDirect();
  try { sb.auth.onAuthStateChange(function (ev, s) { if (s) setTimeout(brancherDirect, 0); }); } catch (er) {}
  // Au chargement : on remplace tout de suite les données en cache par les vraies
  setTimeout(rafraichirDirect, 1200);
  // Si la liaison tombe, on revérifie toutes les 10 s dans l'admin ; 30 à 50 s côté boutique (au hasard, pour que toutes ne demandent pas en même temps)
  var secours = 0, rythme = 30 + Math.random() * 20;
  setInterval(function () {
    if (document.hidden) return;
    var ok = window._dlDirect && window._dlDirect.state === 'joined';
    if (ok) { secours = 0; return; }
    secours += 10; if (!adminOuvert() && secours < rythme) return;
    var refaire = secours >= 30 || !adminOuvert(); // la liaison a le temps de se rétablir seule avant d'en ouvrir une autre
    if (refaire) { secours = 0; if (window._dlDirect) { try { sb.removeChannel(window._dlDirect); } catch (er) {} window._dlDirect = null; } brancherDirect(); }
    rafraichirDirect();
  }, 10000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) rafraichirDirect(); });
  setInterval(function () {
    var dash = document.getElementById('a-dash'); if (!dash || dash.style.display !== 'block' || document.getElementById('dl-direct-btn')) return;
    var b = document.createElement('button'); b.id = 'dl-direct-btn'; b.type = 'button'; b.className = 'btn';
    b.style.cssText = 'width:100%;margin:0 0 10px;background:#fff;color:#161616;font-size:12px';
    function maj() { b.textContent = directCoupe() ? 'Commandes et stock en direct : arrêté. Relancer' : 'Commandes et stock en direct : allumé. Arrêter'; }
    b.onclick = function () { try { directCoupe() ? localStorage.removeItem('dl_direct_off') : localStorage.setItem('dl_direct_off', '1'); } catch (er) {} maj(); if (!directCoupe()) { brancherDirect(); rafraichirDirect(); } else if (window._dlDirect) { try { sb.removeChannel(window._dlDirect); } catch (er) {} window._dlDirect = null; } };
    maj(); dash.insertBefore(b, dash.firstChild);
  }, 1500);

  /* ---------- 15. Livraison par pays (tarifs modifiables ici) ---------- */
  var LIVRAISON = {
    France:     { code: 'FR', cp: '75001', seuil: 100, modes: [
      ['4.90', 'Mondial Relay — Point Relais ou consigne'], ['6.00', 'Chronopost — Relais Standard'], ['6.90', 'Chronopost — Relais Express'],
      ['7.90', 'Colissimo — Domicile']] },
    Belgique:   { code: 'BE', cp: '1000',  seuil: 150, modes: [['5.90', 'Mondial Relay — Point Relais ou consigne (Belgique)']] },
    Luxembourg: { code: 'LU', cp: '1611',  seuil: 150, modes: [['5.90', 'Mondial Relay — Point Relais ou consigne (Luxembourg)']] },
    Allemagne:  { code: 'DE', cp: '10115', seuil: 150, modes: [['7.90', 'Mondial Relay — Point Relais ou consigne (Allemagne)']] },
    Espagne:    { code: 'ES', cp: '28001', seuil: 150, modes: [['7.90', 'Mondial Relay — Point Relais ou consigne (Espagne)']] },
    Suisse:     { code: 'CH', cp: '',      seuil: null, modes: [['19.90', 'Colissimo — Domicile (Suisse)']] }
  };
  window.dlTarifFrance = { mini: Math.min.apply(null, LIVRAISON.France.modes.map(function (m) { return Number(m[0]); })), seuil: LIVRAISON.France.seuil }; // affiché sur la fiche
  function paysChoisi() { var s = document.getElementById('o-country'); return LIVRAISON[s && s.value] ? s.value : 'France'; }
  var dernierPays = null;
  function majModesLivraison() {
    var sel = document.getElementById('ship-mode'); if (!sel) return;
    var rel = document.getElementById('o-relay'); // un relais français n'est pas valable pour un autre pays
    if (rel && dernierPays && dernierPays !== paysChoisi()) rel.value = '';
    dernierPays = paysChoisi();
    var pays = LIVRAISON[paysChoisi()], ancien = (sel.options[sel.selectedIndex] || {}).text || '';
    var choisi = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].getAttribute('data-label') : ''; // gardé quand on tape le code postal
    sel.innerHTML = pays.modes.map(function (m) {
      return '<option value="' + m[0] + '" data-label="' + e(m[1]) + '">' + e(m[1]) + ' (' + Number(m[0]).toFixed(2).replace('.', ',') + ' €' + (m[0] === '0' ? ' — offert' : '') + ')</option>';
    }).join('');
    Array.from(sel.options).forEach(function (o, i) { if (o.getAttribute('data-label') === choisi) sel.selectedIndex = i; });
    var memeLive = /même Live/.test(ancien);
    Array.from(sel.options).forEach(function (o, i) { if (memeLive && /même Live/.test(o.text)) sel.selectedIndex = i; });
    var info = document.getElementById('dl-seuil-info');
    if (!info) { info = document.createElement('p'); info.id = 'dl-seuil-info'; info.style.cssText = 'font-size:12px;color:#5b4a46;margin:6px 0 12px'; sel.insertAdjacentElement('afterend', info); }
    info.textContent = pays.seuil ? '🚚 Point relais offert dès ' + pays.seuil + ' € d\'achat (' + paysChoisi() + ').' + (pays.modes.length > 1 ? ' Pour un autre mode, vous payez seulement la différence.' : '') : 'Livraison en Suisse : frais de douane éventuels à la charge du destinataire.';
    if (typeof updateCartUI === 'function') updateCartUI();
    // Carte Mondial Relay sur le bon pays
    var mr = window.jQuery && window.jQuery('#mr-widget-zone');
    if (mr && mr.length && pays.code !== 'CH') {
      var cp = ((document.getElementById('o-zip') || {}).value || '').trim() || pays.cp;
      try { mr.trigger('MR_SetParams', { Country: pays.code }); mr.trigger('MR_DoSearch', [cp, pays.code]); } catch (er) {}
    }
  }
  var majPanierOrig = window.updateCartUI;
  if (typeof majPanierOrig === 'function') {
    window.updateCartUI = function () {
      majPanierOrig.apply(this, arguments);
      var sel = document.getElementById('ship-mode'), totEl = document.getElementById('cart-tot'), shipEl = document.getElementById('cart-ship');
      if (!sel || !totEl || !shipEl || typeof cart === 'undefined') return;
      var sub = cart.reduce(function (s2, it) { return s2 + Number(it.prix); }, 0);
      var disc = remisePromo(sub);
      var pays = LIVRAISON[paysChoisi()], ship = Number(sel.value) || 0;
      // Même calcul que le serveur (frais_port) : le mode le moins cher est offert dès le seuil, sinon on paie la différence
      var offert = pays.seuil && sub - disc >= pays.seuil ? Math.min.apply(null, pays.modes.map(function (m) { return Number(m[0]); })) : 0;
      if (paysChoisi() === 'France') offert = Math.max(offert, window._dlPortLive || 0);
      function reste(prix) { return Math.max(0, Math.round((Number(prix) - offert) * 100) / 100); }
      ship = cart.length ? reste(ship) : 0; window._dlPortOffert = offert;
      Array.from(sel.options).forEach(function (o) {
        var r = reste(o.value), t = o.getAttribute('data-label') + ' (' + (r ? (offert ? '+ ' : '') + r.toFixed(2).replace('.', ',') + ' €' : 'offert') + ')';
        if (o.textContent !== t) o.textContent = t;
      });
      var tot = Math.max(0, sub - disc + ship);
      shipEl.textContent = ship.toFixed(2).replace('.', ',');
      totEl.dataset.v = tot.toFixed(2);
      totEl.textContent = tot.toFixed(2).replace('.', ',');
      ['cart-sub', 'cart-disc'].forEach(function (id) { var el = document.getElementById(id); if (el) el.textContent = String(el.textContent).replace('.', ','); });
      var aide = document.getElementById('relay-helper'), lib = (sel.options[sel.selectedIndex] || {}).text || '';
      if (aide) aide.style.display = /Mondial Relay/.test(lib) ? '' : 'none';
      var pk = document.getElementById('dl-pickup');
      if (!pk && aide) {
        pk = document.createElement('div'); pk.id = 'dl-pickup';
        pk.innerHTML = '<input type="text" id="o-pickup" class="inp" maxlength="120" aria-label="Relais Pickup souhaité (facultatif)" placeholder="Relais Pickup souhaité (facultatif)">' +
          '<p style="font-size:12px;color:#5b4a46;margin:4px 0 8px">Sans précision, votre colis est envoyé au relais Pickup le plus proche de votre adresse.</p>';
        aide.insertAdjacentElement('afterend', pk);
      }
      if (pk) pk.style.display = /Chronopost.*Relais/.test(lib) ? '' : 'none';
    };
  }
  /* Remplissage automatique du téléphone, bon clavier, et nom de chaque champ pour les lecteurs d'écran */
  function champsFaciles() {
    var c = { 'o-fname': 'given-name', 'o-lname': 'family-name', 'o-phone': 'tel', 'o-mail': 'email', 'o-addr': 'street-address', 'o-zip': 'postal-code', 'o-city': 'address-level2', 'c-mail': 'email', 'rt-mail': 'email', 'o-pseudo': 'off', 'promo-inp': 'off' };
    Object.keys(c).forEach(function (id) { var el = document.getElementById(id); if (el) el.setAttribute('autocomplete', c[id]); });
    var z = document.getElementById('o-zip'); if (z) { z.setAttribute('inputmode', 'numeric'); z.maxLength = 10; }
    document.querySelectorAll('input.inp, textarea.inp, select.inp').forEach(function (el) {
      if (el.getAttribute('aria-label') || (el.id && document.querySelector('label[for="' + el.id + '"]'))) return;
      var t = el.getAttribute('placeholder'); if (t) el.setAttribute('aria-label', t.replace(/\s*\*$/, ' (obligatoire)'));
    });
  }
  function brancherLivraison() {
    setTimeout(champsFaciles, 1600);
    var c = document.getElementById('o-country'); if (!c || c.dataset.dlLiv) return;
    c.dataset.dlLiv = '1';
    c.addEventListener('change', majModesLivraison);
    var z = document.getElementById('o-zip'); if (z) z.addEventListener('change', majModesLivraison);
    majModesLivraison();
  }

  /* ---------- 16. Engagements visibles (confiance) — 4 cartes alignées, couleurs du site ---------- */
  function icone(chemins) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + chemins + '</svg>';
  }
  var IC = {
    camion: icone('<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>'),
    retour: icone('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
    bulle: icone('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'),
    etoile: icone('<path d="M12 2.5l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.35 6.2 20.4l1.1-6.45-4.7-4.6 6.5-.95z"/>'),
    cadenas: icone('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    cadeau: icone('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>')
  };
  window.dlIcones = IC; // utilisés par rapide.js
  function bandeauConfiance() {
    if (document.getElementById('dl-confiance')) return;
    var st = document.createElement('style');
    st.textContent =
      '.dl-confiance{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;' +
        'scrollbar-width:none;max-width:760px;margin:14px auto 18px;padding:2px 0 4px}' +
      '.dl-confiance::-webkit-scrollbar{display:none}' +
      '.dl-confiance>a,.dl-confiance>div{flex:0 0 calc((100% - 16px) / 3);scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;' +
        'background:var(--card,#faf2ef);border:1px solid var(--border,#dec8c1);border-radius:14px;padding:12px 4px;min-height:84px;' +
        'font-size:12px;line-height:1.25;font-weight:700;color:var(--text,#161616);text-decoration:none;box-shadow:0 2px 8px rgba(22,22,22,.04)}' +
      '.dl-confiance svg{color:var(--rose,#9e4758);flex-shrink:0}' +
      '.dl-confiance span{display:block}.dl-confiance small{display:block;font-weight:400;color:#6b5a55;font-size:11px}' +
      '.dl-confiance .dl-c-note{color:var(--gold,#c8a96e)}' +
      '.dl-points{display:flex;justify-content:center;margin:-16px 0 10px}' +
      '.dl-points button{min-width:24px;height:24px;border:0;padding:0 3px;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center}' + // zone à toucher assez grande
      '.dl-points button::before{content:"";width:8px;height:8px;border-radius:8px;background:var(--border,#dec8c1);transition:width .25s,background .25s}' +
      '.dl-points button.on::before{width:20px;background:var(--rose,#9e4758)}' +
      '@media(max-width:380px){.dl-confiance>a,.dl-confiance>div{font-size:11px;padding:10px 2px}}';
    document.head.appendChild(st);
    var b = document.createElement('div'); b.id = 'dl-confiance'; b.className = 'dl-confiance';
    b.innerHTML =
      '<div>' + IC.camion + '<span>Expédié<br>sous 24 h</span></div>' +
      '<a href="#retour" onclick="if(window.showPage){showPage(\'p-retour\');return false;}">' + IC.retour + '<span>Retours<br>14 jours</span></a>' +
      '<a href="mailto:sav@discount-live.fr">' + IC.bulle + '<span>Réponse<br>sous 24 h</span></a>' +
      '<a href="#dl-avis" id="dl-confiance-avis">' + IC.etoile + '<span>Avis<br>clientes</span></a>' +
      '<div>' + IC.cadenas + '<span>Paiement<br>sécurisé</span></div>' +
      '<a href="#livraison-retours" onclick="if(window.openLegal){openLegal(\'retours\');return false;}">' + IC.cadeau + '<span>Point relais<br>offert dès 100 €</span><small>en France</small></a>';
    var titre = Array.from(document.querySelectorAll('#p-live h2')).find(function (h) { return /Pi.ces Pr.sent.es/i.test(h.textContent); });
    if (titre) titre.parentNode.insertBefore(b, titre); else { var live = document.getElementById('p-live'); if (live) live.appendChild(b); }
    defilement(b);
    // Rappel dans le panier, juste avant la validation
    var cgv = document.getElementById('o-cgv');
    if (cgv && !document.getElementById('dl-confiance-panier')) {
      var p = document.createElement('p'); p.id = 'dl-confiance-panier'; p.style.cssText = 'font-size:12px;color:#5b4a46;margin:10px 0';
      p.textContent = '📦 Expédié sous 24 h • ↩️ Retours 14 jours • 🔒 Paiement sécurisé • 💬 Réponse sous 24 h';
      var bloc = cgv.closest('label') || cgv.parentNode; bloc.parentNode.insertBefore(p, bloc);
    }
    majAvisConfiance();
  }
  function defilement(b) {
    // Petits points sous la bande : montrent qu'on peut faire glisser, et suivent la position
    var pts = document.createElement('div'); pts.className = 'dl-points'; pts.setAttribute('aria-label', 'Faire défiler les engagements');
    b.insertAdjacentElement('afterend', pts);
    function pas() { var c = b.firstElementChild; return c ? c.getBoundingClientRect().width + 8 : 1; }
    function nbPositions() { return Math.max(1, Math.round((b.scrollWidth - b.clientWidth) / pas()) + 1); }
    function dessinerPoints() {
      var n = nbPositions(), cur = Math.round(b.scrollLeft / pas());
      if (pts.children.length !== n) {
        pts.innerHTML = '';
        for (var i = 0; i < n; i++) (function (k) {
          var d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', 'Position ' + (k + 1));
          d.onclick = function () { pauseJusqua = Date.now() + 6000; b.scrollTo({ left: k * pas(), behavior: 'smooth' }); };
          pts.appendChild(d);
        })(i);
      }
      Array.from(pts.children).forEach(function (d, i) { d.classList.toggle('on', i === Math.min(cur, n - 1)); });
    }
    b.addEventListener('scroll', function () { window.requestAnimationFrame(dessinerPoints); }, { passive: true });
    window.addEventListener('resize', dessinerPoints);
    setTimeout(dessinerPoints, 50);
    var pauseJusqua = 0;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ['touchstart', 'pointerdown', 'wheel', 'mouseenter'].forEach(function (ev) { b.addEventListener(ev, function () { pauseJusqua = Date.now() + 6000; }, { passive: true }); });
    setInterval(function () {
      if (Date.now() < pauseJusqua || document.hidden || !b.isConnected || !b.offsetParent) return;
      var carte = b.firstElementChild; if (!carte) return;
      var pas = carte.getBoundingClientRect().width + 8;
      if (b.scrollLeft + b.clientWidth >= b.scrollWidth - 4) b.scrollTo({ left: 0, behavior: 'smooth' });
      else b.scrollBy({ left: pas, behavior: 'smooth' });
    }, 3000);
  }
  function majAvisConfiance() {
    var z = document.getElementById('dl-confiance-avis'), r = window.dlAvisResume; if (!z || !r || !r.nombre) return;
    z.innerHTML = IC.etoile + '<span class="dl-c-note">' + r.moyenne.toFixed(1).replace('.', ',') + '/5</span><small>' + r.nombre + ' avis</small>';
  }
  document.addEventListener('dl-avis-charges', majAvisConfiance);

  /* ---------- 17. Guide des tailles (mesures indicatives, modifiables ici) ---------- */
  var GUIDE_TAILLES = [
    ['XS', '34', '80–84', '62–66', '88–92'], ['S', '36', '84–88', '66–70', '92–96'], ['M', '38', '88–92', '70–74', '96–100'],
    ['L', '40', '92–96', '74–78', '100–104'], ['XL', '42', '96–100', '78–82', '104–108'], ['XXL', '44', '100–104', '82–86', '108–112'],
    ['3XL', '46', '104–110', '86–92', '112–118'], ['4XL', '48', '110–116', '92–98', '118–124']
  ];
  window.dlTableTailles = GUIDE_TAILLES; // utilisé par « Quelle est ma taille ? »
  window.dlGuideTailles = function () {
    var f = document.getElementById('dl-guide'); if (f) { f.style.display = 'flex'; dlModale(f, function () { f.style.display = 'none'; }); return; }
    f = document.createElement('div'); f.id = 'dl-guide'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', 'Guide des tailles');
    f.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:14px';
    f.innerHTML = '<div style="background:#fff;border-radius:14px;max-width:520px;width:100%;max-height:90vh;overflow:auto;padding:16px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">📏 Guide des tailles</h3>' +
      '<button type="button" class="btn" style="padding:6px 10px" aria-label="Fermer">✕</button></div>' +
      '<p style="font-size:12px;color:#5b4a46;margin:8px 0">Mesures du corps en cm. Entre deux tailles, prenez la plus grande. Chaque pièce est essayée en live : écoutez nos conseils de taille pendant le direct.</p>' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;text-align:center"><thead><tr style="background:#f3e7e3">' +
      '<th style="padding:6px">Taille</th><th>FR</th><th>Poitrine</th><th>Tour de taille</th><th>Hanches</th></tr></thead><tbody>' +
      GUIDE_TAILLES.map(function (l) { return '<tr style="border-bottom:1px solid #eee"><td style="padding:6px;font-weight:700">' + l.join('</td><td>') + '</td></tr>'; }).join('') +
      '</tbody></table><p style="font-size:12px;color:#5b4a46;margin-top:10px"><strong>Comment mesurer ?</strong> Poitrine : à l\'endroit le plus fort. Tour de taille : au creux, au-dessus du nombril. Hanches : à l\'endroit le plus large.</p>' +
      '<p style="font-size:12px;color:#5b4a46">Taille unique : convient généralement du 36 au 42, selon la coupe indiquée dans la description.</p></div>';
    document.body.appendChild(f);
    f.addEventListener('click', function (ev) { if (ev.target === f || ev.target.closest('button[aria-label="Fermer"]')) dlFermerModale(); });
    dlModale(f, function () { f.style.display = 'none'; });
  };
  var ouvrirFicheOrig = window.openDetail;
  if (typeof ouvrirFicheOrig === 'function') {
    window.openDetail = function () {
      ouvrirFicheOrig.apply(this, arguments);
      var g = document.querySelector('#prod-detail-box .size-group'); if (!g || document.getElementById('dl-lien-guide')) return;
      if (!document.getElementById('dl-guide-style')) {
        var st2 = document.createElement('style'); st2.id = 'dl-guide-style';
        st2.textContent = '.dl-taille-ligne{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
          '#dl-lien-guide{display:inline-flex;align-items:center;gap:5px;background:transparent;border:1px solid var(--border,#dec8c1);' +
          'color:var(--rose,#9e4758);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;line-height:1}' +
          '#dl-lien-guide:hover,#dl-lien-guide:focus-visible{border-color:var(--rose,#9e4758);background:#fff}' +
          '#dl-lien-guide svg{flex-shrink:0}';
        document.head.appendChild(st2);
      }
      var a = document.createElement('button'); a.type = 'button'; a.id = 'dl-lien-guide';
      a.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/>' +
        '<path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/></svg>Guide des tailles';
      a.onclick = window.dlGuideTailles;
      // Sur la même ligne que « Choisir la taille : », à droite
      var lib = g.previousElementSibling;
      if (lib && /taille/i.test(lib.textContent) && lib.tagName === 'P') { lib.classList.add('dl-taille-ligne'); lib.appendChild(a); }
      else g.insertAdjacentElement('beforebegin', a);
    };
  }

  /* ---------- 5. Liens directs vers les pages légales (#cgv, #mentions-legales…) ---------- */
  function ouvrirLegalDepuisLien() {
    var m = { '#mentions-legales': 'mentions', '#cgv': 'cgv', '#confidentialite': 'rgpd', '#livraison-retours': 'retours' };
    if (m[location.hash] && typeof openLegal === 'function') openLegal(m[location.hash]);
  }
  window.addEventListener('hashchange', ouvrirLegalDepuisLien);

  function init() { ouvrirLegalDepuisLien(); brancherLivraison(); bandeauConfiance(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

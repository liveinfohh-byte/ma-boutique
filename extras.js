/* =====================================================================
   DISCOUNT LIVE — extras : bannière cookies, compresseur d'images,
   vitesse, anti-spam. Chargé après script.js. N'altère pas le style existant.
   ===================================================================== */
(function () {
  var T0 = Date.now();

  /* ---------- 1. Bannière cookies (CNIL) ---------- */
  function bannerCookies() {
    var choix = null;
    try { choix = localStorage.getItem('dl_cookies'); } catch (e) {}
    if (choix || document.getElementById('dl-cookies')) return;
    var st = document.createElement('style');
    st.textContent =
      '#dl-cookies{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:560px;margin:0 auto;' +
      'background:#fff;border:1px solid #EAE3DA;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.15);padding:14px 16px;' +
      'font-size:13px;line-height:1.5;color:#333}' +
      '#dl-cookies p{margin:0 0 10px}#dl-cookies a{color:inherit;font-weight:700;text-decoration:underline;cursor:pointer}' +
      '#dl-cookies .dl-ck-row{display:flex;gap:8px}#dl-cookies button{flex:1;padding:10px;border-radius:10px;font-weight:700;' +
      'font-size:13px;cursor:pointer;border:1px solid #161616}' +
      '#dl-cookies .dl-ck-ok{background:#161616;color:#fff}#dl-cookies .dl-ck-no{background:#fff;color:#161616}';
    document.head.appendChild(st);
    var b = document.createElement('div');
    b.id = 'dl-cookies';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-label', 'Cookies');
    b.innerHTML =
      '<p>🍪 Nous utilisons uniquement les cookies et le stockage nécessaires au fonctionnement du site ' +
      '(panier, connexion, choix du point relais). Aucun traceur publicitaire. ' +
      '<a id="dl-ck-more">En savoir plus</a></p>' +
      '<div class="dl-ck-row"><button class="dl-ck-no" type="button">Refuser</button>' +
      '<button class="dl-ck-ok" type="button">Accepter</button></div>';
    document.body.appendChild(b);
    function fermer(v) { try { localStorage.setItem('dl_cookies', v + '|' + new Date().toISOString()); } catch (e) {} b.remove(); }
    b.querySelector('.dl-ck-ok').onclick = function () { fermer('ok'); };
    b.querySelector('.dl-ck-no').onclick = function () { fermer('refus'); };
    b.querySelector('#dl-ck-more').onclick = function () { if (typeof openLegal === 'function') openLegal('rgpd'); };
  }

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
  async function envoyerPhoto(file) {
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
      finally { setTimeout(function () { enCours = false; }, 3000); }
    };
  }

  /* ---------- 5. Liens directs vers les pages légales (#cgv, #mentions-legales…) ---------- */
  function ouvrirLegalDepuisLien() {
    var m = { '#mentions-legales': 'mentions', '#cgv': 'cgv', '#confidentialite': 'rgpd', '#livraison-retours': 'retours' };
    if (m[location.hash] && typeof openLegal === 'function') openLegal(m[location.hash]);
  }
  window.addEventListener('hashchange', ouvrirLegalDepuisLien);

  function init() { bannerCookies(); ouvrirLegalDepuisLien(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

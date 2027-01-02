/* DISCOUNT LIVE — inviter les clientes à garder la boutique sur leur téléphone (icône sur l'écran d'accueil) */
(function () {
  var ua = navigator.userAgent, installe = null;
  var iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  var dansAppli = /musical_ly|Bytedance|BytedanceWebview|TikTok|trill_|Instagram|FBAN|FBAV|Snapchat/i.test(ua); // navigateur interne de TikTok, Instagram…
  // ouverte depuis l'icône (adresse de départ du manifeste) : c'est donc déjà ajouté
  if (/[?&]appli=1(&|$)/.test(location.search)) {
    try { localStorage.setItem('dl_appli', '1'); } catch (e) {}
    // on retire la marque de l'adresse, pour qu'un lien partagé ne la transmette pas
    window.addEventListener('load', function () { setTimeout(function () {
      if (/[?&]appli=1/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash);
    }, 900); });
  }
  function dejaFait() {
    try { if (localStorage.getItem('dl_appli') === '1') return true; } catch (e) {}
    return navigator.standalone === true || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches));
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installe = e; });
  window.addEventListener('appinstalled', function () { try { localStorage.setItem('dl_appli', '1'); } catch (e) {} enlever(); });
  // fermé avec la croix : on ne le repropose pas avant 30 jours
  function fermeRecemment() { try { return Date.now() - Number(localStorage.getItem('dl_appli_ferme') || 0) < 30 * 864e5; } catch (e) { return false; } }
  // l'iPhone ne dit pas quand l'icône est ajoutée, mais il quitte la page pour montrer l'écran d'accueil :
  // si la page est quittée peu après le guide, on retire la barre (30 jours, au cas où l'ajout n'aurait pas été fait)
  var guideVu = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden' || !guideVu || Date.now() - guideVu > 3 * 6e4) return;
    guideVu = 0;
    try { localStorage.setItem('dl_appli_ferme', String(Date.now())); } catch (e) {}
    enlever();
    document.querySelectorAll('.dl-appli-etapes').forEach(function (x) { var d = x.closest('[role=dialog]'); if (d) d.remove(); });
  });
  function enlever() { document.querySelectorAll('.dl-appli-haut,.dl-appli-lien').forEach(function (x) { x.remove(); }); }

  var st = document.createElement('style');
  st.textContent =
    '.dl-appli-haut{position:sticky;top:0;z-index:101;height:56px;box-sizing:border-box;display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.6);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-bottom:1px solid var(--border);padding:6px 12px 6px 4px}' +
    '@media (max-width:360px){.dl-appli-haut span{display:none!important}}' +
    'body:not(:has(#p-cart.active)):not(:has(#p-admin.active)):has(.dl-appli-haut){--dl-appli:56px}' +
    '.dl-appli-haut img{width:42px;height:42px;border-radius:10px;flex:none}' +
    '.dl-appli-haut div{flex:1;min-width:0}' +
    '.dl-appli-haut strong{display:block;font-size:14px;line-height:1.25;color:#161616}' +
    '.dl-appli-haut span{display:block;font-size:12px;line-height:1.3;color:#5b4a46;margin-top:1px}' +
    '.dl-appli-haut .btn{flex:none;padding:14px 16px;min-height:48px}' +
    '.dl-appli-haut .x{flex:none;width:40px;height:44px;background:none;border:0;padding:0;color:#161616;cursor:pointer;display:flex;align-items:center;justify-content:center}' +
    '.dl-appli-haut .x svg{width:16px;height:16px}' +
    'body:has(#p-cart.active) .dl-appli-haut,body:has(#p-admin.active) .dl-appli-haut{display:none}' +
    '.dl-appli-etapes{list-style:none;padding:0;margin:14px 0 0;text-align:left}' +
    '.dl-appli-etapes li{display:flex;align-items:center;gap:12px;font-size:15px;line-height:1.4;color:#161616;padding:10px 0;border-top:1px solid var(--border)}' +
    '.dl-appli-etapes b.n{flex:none;width:28px;height:28px;border-radius:50%;background:#161616;color:#faf2ef;display:flex;align-items:center;justify-content:center;font-size:14px}' +
    '.dl-appli-etapes svg{width:20px;height:20px;vertical-align:-4px;margin:0 2px}';
  document.head.appendChild(st);

  var PARTAGER = '<svg viewBox="0 0 24 24" fill="none" stroke="#3478f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
  function etapes() {
    if (dansAppli) return ['Touchez les <b>trois points</b> (•••) en haut de l\'écran.', 'Choisissez <b>Ouvrir dans le navigateur</b>.', 'Sur la boutique, touchez à nouveau <b>Ajouter</b>.'];
    if (iphone) return ['Touchez <b>Partager</b> ' + PARTAGER + ' dans votre navigateur (parfois rangé derrière les trois points •••).', 'Faites défiler et choisissez <b>Sur l\'écran d\'accueil</b>.', 'Touchez <b>Ajouter</b>, en haut à droite.'];
    if (/EdgA\//.test(ua)) return ['Touchez les <b>trois points</b> (•••), en bas de l\'écran.', 'Choisissez <b>Ajouter au téléphone</b> (glissez le menu vers la gauche s\'il n\'apparaît pas).', 'Confirmez avec <b>Ajouter</b>.'];
    if (/SamsungBrowser/i.test(ua)) return ['Touchez le <b>menu ☰</b>, en bas à droite de l\'écran.', 'Choisissez <b>Ajouter la page à</b>, puis <b>Écran d\'accueil</b>.', 'Confirmez avec <b>Ajouter</b>.'];
    return ['Touchez le <b>menu ⋮</b> de votre navigateur.', 'Choisissez <b>Ajouter à l\'écran d\'accueil</b>.', 'Confirmez avec <b>Ajouter</b>.'];
  }
  window.dlAppli = function () {
    if (installe) { var p = installe; installe = null; p.prompt(); return; }
    var d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Ajouter la boutique à votre téléphone');
    d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px';
    d.innerHTML = '<div class="box" style="max-width:380px;width:100%;margin:0;text-align:center"><h3>Discount Live sur votre téléphone</h3><ol class="dl-appli-etapes">' +
      etapes().map(function (t, i) { return '<li><b class="n">' + (i + 1) + '</b><span>' + t + '</span></li>'; }).join('') +
      '</ol><button type="button" class="btn" style="margin-top:14px;width:100%">J\'ai compris</button></div>';
    function fermer() { d.remove(); }
    d.addEventListener('click', function (e) { if (e.target === d) fermer(); });
    d.querySelector('button').onclick = fermer;
    document.body.appendChild(d); d.querySelector('button').focus();
    if (!dansAppli) guideVu = Date.now();
  };

  function poser() {
    if (dejaFait() || !(iphone || android)) return;
    if (!fermeRecemment() && !document.querySelector('.dl-appli-haut')) {
      var c = document.createElement('div'); c.className = 'dl-appli-haut';
      c.innerHTML = '<button type="button" class="x" aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg></button><img src="/apple-touch-icon.png" alt="" width="42" height="42"><div><strong>Discount Live</strong><span>La boutique sur votre téléphone</span></div><button type="button" class="btn">Ajouter</button>';
      c.querySelector('.btn').onclick = window.dlAppli;
      c.querySelector('.x').onclick = function () { try { localStorage.setItem('dl_appli_ferme', String(Date.now())); } catch (e) {} c.remove(); };
      document.body.insertBefore(c, document.body.firstChild);
    }
    // après un paiement réussi : le bon moment pour le proposer
    if (window._dlPaiementOk) {
      var b = document.querySelector('[role=dialog] .box');
      if (b && !b.querySelector('.dl-appli-lien')) {
        var l = document.createElement('button'); l.type = 'button'; l.className = 'dl-appli-lien';
        l.style.cssText = 'background:none;border:0;margin-top:12px;padding:8px;font:inherit;font-size:14px;font-weight:700;color:var(--rose);text-decoration:underline;cursor:pointer';
        l.textContent = 'Ajouter la boutique à mon téléphone'; l.onclick = window.dlAppli; b.appendChild(l);
      }
    }
  }
  poser(); // tout de suite, pour que la page ne saute pas après coup
  window.addEventListener('load', poser);
})();

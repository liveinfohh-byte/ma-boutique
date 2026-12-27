/* DISCOUNT LIVE — inviter les clientes à garder la boutique sur leur téléphone (icône sur l'écran d'accueil) */
(function () {
  var ua = navigator.userAgent, installe = null;
  var iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  var dansAppli = /musical_ly|Bytedance|BytedanceWebview|TikTok|trill_|Instagram|FBAN|FBAV|Snapchat/i.test(ua); // navigateur interne de TikTok, Instagram…
  function dejaFait() {
    try { if (localStorage.getItem('dl_appli') === '1') return true; } catch (e) {}
    return navigator.standalone === true || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches));
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installe = e; });
  window.addEventListener('appinstalled', function () { try { localStorage.setItem('dl_appli', '1'); } catch (e) {} enlever(); });
  function enlever() { document.querySelectorAll('.dl-appli-carte,.dl-appli-lien').forEach(function (x) { x.remove(); }); }

  var st = document.createElement('style');
  st.textContent =
    '.dl-appli-carte{display:flex;align-items:center;gap:14px;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px;margin:24px 0 4px}' +
    '.dl-appli-carte img{width:54px;height:54px;border-radius:12px;flex:none}' +
    '.dl-appli-carte strong{display:block;font-size:15px;color:#161616}' +
    '.dl-appli-carte span{display:block;font-size:13px;line-height:1.4;color:#5b4a46;margin-top:2px}' +
    '.dl-appli-carte div{flex:1;min-width:0}' +
    '.dl-appli-carte .btn{flex:none;padding:12px 16px}' +
    '.dl-appli-etapes{list-style:none;padding:0;margin:14px 0 0;text-align:left}' +
    '.dl-appli-etapes li{display:flex;align-items:center;gap:12px;font-size:15px;line-height:1.4;color:#161616;padding:10px 0;border-top:1px solid var(--border)}' +
    '.dl-appli-etapes b.n{flex:none;width:28px;height:28px;border-radius:50%;background:#161616;color:#faf2ef;display:flex;align-items:center;justify-content:center;font-size:14px}' +
    '.dl-appli-etapes svg{width:20px;height:20px;vertical-align:-4px;margin:0 2px}';
  document.head.appendChild(st);

  var PARTAGER = '<svg viewBox="0 0 24 24" fill="none" stroke="#3478f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
  function etapes() {
    if (dansAppli) return ['Touchez les <b>trois points</b> (•••) en haut de l\'écran.', 'Choisissez <b>Ouvrir dans le navigateur</b>.', 'Sur la boutique, touchez à nouveau <b>Ajouter</b>.'];
    if (iphone) return ['Touchez <b>Partager</b> ' + PARTAGER + ' dans votre navigateur (parfois rangé derrière les trois points •••).', 'Faites défiler et choisissez <b>Sur l\'écran d\'accueil</b>.', 'Touchez <b>Ajouter</b>, en haut à droite.'];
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
  };

  function poser() {
    if (dejaFait() || !(iphone || android)) return;
    var accueil = document.getElementById('p-live');
    if (accueil && !accueil.querySelector('.dl-appli-carte')) {
      var c = document.createElement('div'); c.className = 'dl-appli-carte';
      c.innerHTML = '<img src="/apple-touch-icon.png" alt="" width="54" height="54" loading="lazy"><div><strong>La boutique sur votre téléphone</strong><span>Retrouvez les lives et les nouveautés en un geste.</span></div><button type="button" class="btn">Ajouter</button>';
      c.querySelector('button').onclick = window.dlAppli;
      accueil.appendChild(c);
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
  if (document.readyState === 'complete') poser(); else window.addEventListener('load', poser);
})();

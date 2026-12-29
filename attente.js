/* =====================================================================
   DISCOUNT LIVE — page d'attente avant l'ouverture de la boutique.
   POUR OUVRIR LA BOUTIQUE : remplacer « false » par « true » ci-dessous.
   Entrée de l'équipe : toucher 5 fois le nom DISCOUNT LIVE.
   ===================================================================== */
(function () {
  var BOUTIQUE_OUVERTE = false;

  if (BOUTIQUE_OUVERTE) return;
  var q = new URLSearchParams(location.search), acces = false;
  try { acces = localStorage.getItem('dl_acces') === '1'; } catch (e) {}
  // Lien d'essai donné aux proches (?paiement=essai) : l'accès est gardé sur leur téléphone, même en rechargeant la page
  if (q.get('paiement') === 'essai') { try { localStorage.setItem('dl_acces', '1'); } catch (e) {} return; }
  // Les liens reçus par e-mail (paiement, désinscription, avis) continuent de marcher
  if (acces || q.has('payer') || q.has('paiement') || q.has('avis') || q.has('desinscription')) return;
  // Collection, lives et fiches produits : retour à la page d'attente
  if (!/^\/(index\.html)?$/.test(location.pathname)) { location.replace('/'); return; }

  var API = 'https://gkubrzlkurovvrhjsbwt.supabase.co/rest/v1/rpc/inscrire_newsletter';
  var CLE = 'sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG';
  var st = document.createElement('style');
  st.textContent =
    'html.dl-attente body>*:not(#dl-attente):not(.toast-notif){display:none!important}' +
    'html.dl-attente,html.dl-attente body{background:#161616}' +
    '#dl-attente{min-height:100vh;box-sizing:border-box;padding:34px 20px 28px;color:#f3e7e3;text-align:center;font-family:Lato,Arial,sans-serif}' +
    '#dl-attente .da-c{max-width:480px;margin:0 auto}' +
    '#dl-attente .da-logo{background:none;border:0;padding:6px;color:#f3e7e3;font:800 24px "Playfair Display",Georgia,serif;letter-spacing:5px;white-space:nowrap;-webkit-tap-highlight-color:transparent;touch-action:manipulation}' +
    '#dl-attente .da-sous{color:#e9a6b2;font-weight:700;font-size:13px;margin:2px 0 40px}' +
    '#dl-attente h1{font:800 40px/1.1 "Playfair Display",Georgia,serif;margin:0 0 14px;color:#f3e7e3}' +
    '#dl-attente .da-intro{font-size:16px;line-height:1.55;margin:0 0 26px}' +
    '#dl-attente .da-carte{background:#faf2ef;color:#161616;border-radius:14px;padding:20px 18px;margin:0 0 14px;text-align:left}' +
    '#dl-attente h2{font:700 20px/1.25 "Playfair Display",Georgia,serif;margin:0 0 8px;color:#161616}' +
    '#dl-attente .da-carte p{font-size:14px;line-height:1.5;margin:0 0 12px}' +
    '#dl-attente form{display:flex;flex-direction:column;gap:10px}' +
    '#dl-attente input{width:100%;box-sizing:border-box;height:48px;padding:0 14px;border:1px solid #b9a29b;border-radius:8px;background:#fff;color:#161616;font:400 16px Lato,Arial,sans-serif}' +
    '#dl-attente .da-b{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:8px;border:0;background:#9e4758;color:#fff;font:700 16px Lato,Arial,sans-serif;text-decoration:none;cursor:pointer}' +
    '#dl-attente .da-t{background:#f3e7e3;color:#161616;margin:0 0 30px}' +
    '#dl-attente .da-b:focus-visible,#dl-attente input:focus-visible,#dl-attente a:focus-visible{outline:3px solid #e9a6b2;outline-offset:2px}' +
    '#dl-attente .da-carte .da-note{font-size:12px;color:#5b4a46;margin:10px 0 0}' +
    '#dl-attente .da-carte .da-msg{margin:10px 0 0;font-weight:700}#dl-attente .da-msg:empty{display:none}' +
    '#dl-attente ol{margin:0;padding-left:20px;font-size:15px;line-height:1.5}#dl-attente li{margin:0 0 6px}' +
    '#dl-attente .da-pied{font-size:13px;line-height:1.7;color:#d9c9c4}#dl-attente .da-pied a{color:#f3e7e3}';
  document.head.appendChild(st);
  document.documentElement.classList.add('dl-attente');

  function construire() {
    var d = document.createElement('main'); d.id = 'dl-attente';
    d.innerHTML = '<div class="da-c">' +
      '<button type="button" class="da-logo">DISCOUNT LIVE</button><p class="da-sous">Mode femme à petits prix</p>' +
      '<h1>La boutique ouvre fin janvier 2027</h1>' +
      '<p class="da-intro">Robes, tops, pantalons, vestes : nos pièces seront présentées et essayées en direct sur TikTok.</p>' +
      '<div class="da-carte"><h2>Soyez prévenue de l\'ouverture</h2><p>Laissez votre e-mail : nous vous écrirons pour le premier live et l\'ouverture de la boutique.</p>' +
      '<form novalidate><input type="email" autocomplete="email" placeholder="Votre e-mail" aria-label="Votre e-mail"><button class="da-b" type="submit">Prévenez-moi</button></form>' +
      '<p class="da-msg" role="status"></p><p class="da-note">Votre e-mail sert uniquement à recevoir nos annonces. Désinscription en un clic dans chaque message.</p></div>' +
      '<div class="da-carte"><h2>Comment ça se passera ?</h2><ol><li>Vous regardez le live et choisissez votre pièce.</li><li>Nous vous donnons un code.</li><li>Vous payez en ligne par carte bancaire.</li><li>Votre colis part sous 24 h après le paiement, hors dimanches et jours fériés.</li></ol></div>' +
      '<a class="da-b da-t" href="https://www.tiktok.com/@discountlive.fr" target="_blank" rel="noopener">Suivre @discountlive.fr sur TikTok</a>' +
      '<p class="da-pied">Une question ? <a href="mailto:contact@discount-live.fr">contact@discount-live.fr</a><br><a href="/conseils/">Conseils mode</a> • <a href="/legal.html#mentions-legales">Mentions légales</a> • <a href="/legal.html#confidentialite">Confidentialité</a><br>© Discount Live</p></div>';
    document.body.insertBefore(d, document.body.firstChild);
    var n = 0, t;
    d.querySelector('.da-logo').onclick = function () {
      n++; clearTimeout(t); t = setTimeout(function () { n = 0; }, 900);
      if (n < 5) return;
      try { localStorage.setItem('dl_acces', '1'); } catch (e) {}
      document.documentElement.classList.remove('dl-attente'); d.remove();
      if (typeof showPage === 'function') showPage('p-admin');
    };
    var f = d.querySelector('form'), m = d.querySelector('.da-msg');
    f.onsubmit = async function (ev) {
      ev.preventDefault();
      var i = f.querySelector('input'), b = f.querySelector('button'), mail = i.value.trim();
      function dire(x, ok) { m.textContent = x; m.style.color = ok ? '#2e7d32' : '#c62828'; }
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(mail)) { dire('Vérifiez votre adresse e-mail.'); i.focus(); return; }
      b.disabled = true;
      try {
        var r = await fetch(API, { method: 'POST', headers: { apikey: CLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_email: mail, p_source: 'attente' }) });
        if (!r.ok) throw new Error((await r.json().catch(function () { return {}; })).message || '');
        f.remove(); dire('C\'est noté ! Un e-mail de bienvenue arrive dans quelques minutes. Pensez à regarder vos spams.', true);
      } catch (e) { b.disabled = false; dire(e.message && !/fetch|load|network/i.test(e.message) ? e.message : 'L\'inscription n\'a pas marché. Réessayez dans un instant.'); }
    };
  }
  if (document.body) construire(); else document.addEventListener('DOMContentLoaded', construire);
})();

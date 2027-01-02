/* DISCOUNT LIVE — bandeau noir : un seul texte pour tout le site, écrit dans le back-office (Réglages). */
(function () {
  var b = document.querySelector('.banner,body>.bar'); if (!b) return;
  function ecrire(t) { if (t && b.textContent !== t) b.textContent = t; }
  window.dlBandeau = function (t) { ecrire(t); try { localStorage.setItem('dl_bandeau', t); } catch (e) {} };
  try { ecrire(localStorage.getItem('dl_bandeau')); } catch (e) {} // tout de suite, sans attendre la réponse
  fetch('https://gkubrzlkurovvrhjsbwt.supabase.co/rest/v1/parametres?select=bandeau&id=eq.1', { headers: { apikey: 'sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG' } })
    .then(function (r) { return r.ok ? r.json() : []; }).then(function (l) { if (l[0] && l[0].bandeau) { window.dlBandeauLu = l[0].bandeau; window.dlBandeau(l[0].bandeau); document.dispatchEvent(new Event('dl-bandeau')); } }).catch(function () {});
})();

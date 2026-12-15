function imprimerTicket(texte) {
  const w = window.open('', '_blank', 'width=380,height=420');
  if (!w) return alert('Autorisez les pop-up pour imprimer');
  w.document.write('<div style="font-family:sans-serif;padding:15px;border:2px dashed #000">' + texte + '</div><script>window.print();<\/script>');
  w.document.close();
}

// 1. Impression automatique quand un code Live est généré
const ancienGenere = generateLiveCode;
generateLiveCode = async function() {
  await ancienGenere();
  const code = document.getElementById('lc-result').textContent;
  if (code && code !== '—') imprimerTicket('<h2>' + code + '</h2><p>Code Live généré</p>');
};

// 2. Bouton Imprimer sur chaque commande (uniquement quand l'admin est ouvert)
setInterval(function() {
  const dash = document.getElementById('a-dash');
  if (!dash || dash.style.display !== 'block') return;
  document.querySelectorAll('#a-orders .box').forEach(function(card) {
    if (card.querySelector('.btn-print-cmd')) return;
    const btn = document.createElement('button');
    btn.className = 'btn btn-print-cmd';
    btn.style.cssText = 'background:#111;color:#fff;margin-top:6px;width:100%;font-size:12px;padding:8px';
    btn.innerHTML = '🖨 Imprimer Étiquette Commande';
    btn.onclick = function() { imprimerTicket('<pre style="white-space:pre-wrap;font-family:sans-serif">' + card.innerText.split('En attente')[0] + '</pre>'); };
    card.appendChild(btn);
  });
}, 1500);

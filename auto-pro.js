const prevSync = syncFromSupabase;
syncFromSupabase = async function() {
  if (document.getElementById('a-dash')?.style.display === 'block') return prevSync();
  const { data } = await sb.from('produits').select('*').order('created_at', { ascending: false });
  if (data) { prods = data.map(p => ({ db_id: p.id, id: p.ref_code || 'PRD-' + p.id, nom: p.nom, prix: p.prix, image: p.image_url || PROD_DEF, tailles: p.tailles || 'S,M,L', stock: p.stock || 0, en_live: !!p.en_vedette, desc: p.description || '' })); renderAll(); }
};
document.addEventListener('click', function(e) {
  if (e.target && e.target.closest('button')?.textContent.includes('Marquer Payée')) {
    setTimeout(async function() { await prevSync(); if (typeof refreshAdmin === 'function') refreshAdmin(); }, 600);
  }
});
const fullSync = window.syncFromSupabase;
window.syncFromSupabase = async function() {
  if (document.getElementById('a-dash')?.style.display === 'block') { await fullSync(); if (typeof refreshAdmin === 'function') refreshAdmin(); return; }
  const { data } = await sb.from('produits').select('*').order('created_at', { ascending: false });
  if (data) { prods = data.map(p => ({ db_id: p.id, id: p.ref_code || 'PRD-' + p.id, nom: p.nom, prix: p.prix, image: p.image_url || PROD_DEF, tailles: p.tailles || 'S,M,L', stock: p.stock || 0, en_live: !!p.en_vedette, desc: p.description || '' })); renderAll(); }
};

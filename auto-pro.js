const fullSync = window.syncFromSupabase;
window.syncFromSupabase = async function() {
  const isAdm = document.getElementById('a-dash')?.style.display === 'block';
  if (isAdm && typeof fullSync === 'function') return fullSync();
};

const CONFIG = { p1Url: 'https://feoalohcptktytoasbfl.supabase.co', p1Key: '...', p2Url: 'https://djvhlpydpecytltwrmeg.supabase.co', p2Key: '...' };
const origFetch = window.fetch;
window.fetch = async (...args) => {
  const now = Date.now();
  const last = parseInt(localStorage.getItem('as_last_health_check') || '0');
  if (now - last > 1800000) {
    const h = await origFetch(`${CONFIG.p1Url}/auth/v1/health`).catch(() => ({ status: 500 }));
    if (h.status === 200) {
       localStorage.setItem('as_last_health_check', now);
       origFetch(`${CONFIG.p2Url}/functions/v1/sync-back-to-p1`);
    }
  }
  return origFetch(...args);
};
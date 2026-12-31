const CONFIG = {
  p1Url: 'https://feoalohcptktytoasbfl.supabase.co',
  p2Url: 'https://djvhlpydpecytltwrmeg.supabase.co',
  healthCheckInterval: 1800000 // 30 minit
};

async function checkHealth() {
  const lastCheck = localStorage.getItem('as_last_health_check');
  const now = Date.now();
  
  if (lastCheck && (now - parseInt(lastCheck) < CONFIG.healthCheckInterval)) return;

  try {
    const res = await fetch(`${CONFIG.p1Url}/rest/v1/`, { method: 'HEAD' });
    if (res.ok) {
      localStorage.setItem('as_last_health_check', now.toString());
      // Trigger sync if needed
      fetch(`${CONFIG.p2Url}/functions/v1/sync-back-to-p1`, { method: 'POST' }).catch(() => {});
    }
  } catch (e) {
    console.error('P1 Down, routing to P2');
  }
}
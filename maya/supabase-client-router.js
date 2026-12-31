/**
 * AS SHOP Supabase Client Router & Failover Interceptor
 * Projek 1: feoalohcptktytoasbfl (Primary)
 * Projek 2: djvhlpydpecytltwrmeg (Failover / Sync Target)
 */

const CONFIG = {
  p1Url: 'https://feoalohcptktytoasbfl.supabase.co',
  p1AnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlb2Fsb2hjcHRrdHl0b2FzYmZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc3NzAyNzYsImV4cCI6MjA4MzM0NjI3Nn0.feoalohcptktytoasbfl_placeholder_key',
  p2Url: 'https://djvhlpydpecytltwrmeg.supabase.co',
  p2AnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRqdmhscHlkcGVjeXRsdHdybWVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc3NzAyNzYsImV4cCI6MjA4MzM0NjI3Nn0.djvhlpydpecytltwrmeg_placeholder_key',
  healthCheckIntervalMs: 1800000 // 30 minit
};

let activeUrl = CONFIG.p1Url;
let activeKey = CONFIG.p1AnonKey;

async function checkProject1HealthAndSync() {
  const lastCheck = localStorage.getItem('as_last_health_check');
  const now = Date.now();
  if (lastCheck && now - parseInt(lastCheck) < CONFIG.healthCheckIntervalMs) {
    return;
  }

  try {
    const res = await fetch(`${CONFIG.p1Url}/auth/v1/health`, {
      headers: { 'apikey': CONFIG.p1AnonKey }
    });

    if (res.ok) {
      activeUrl = CONFIG.p1Url;
      activeKey = CONFIG.p1AnonKey;
      localStorage.setItem('as_last_health_check', now.toString());

      // Panggil sync-back-to-p1 apabila Project 1 kembali sihat
      fetch(`${CONFIG.p2Url}/functions/v1/sync-back-to-p1`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${CONFIG.p2AnonKey}` }
      }).catch(() => {});
    } else {
      activeUrl = CONFIG.p2Url;
      activeKey = CONFIG.p2AnonKey;
    }
  } catch (_err) {
    activeUrl = CONFIG.p2Url;
    activeKey = CONFIG.p2AnonKey;
  }
}

// Interceptor window.fetch untuk auto-failover
const originalFetch = window.fetch;
window.fetch = async function (input, init) {
  let url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
  
  if (url.includes(CONFIG.p1Url)) {
    url = url.replace(CONFIG.p1Url, activeUrl);
  }

  let response;
  try {
    response = await originalFetch(url, init);
    if ((response.status === 402 || response.status >= 500) && activeUrl === CONFIG.p1Url) {
      activeUrl = CONFIG.p2Url;
      activeKey = CONFIG.p2AnonKey;
      const fallbackUrl = (typeof input === 'string' ? input : input instanceof Request ? input.url : String(input)).replace(CONFIG.p1Url, CONFIG.p2Url);
      response = await originalFetch(fallbackUrl, init);
    }
  } catch (err) {
    if (activeUrl === CONFIG.p1Url) {
      activeUrl = CONFIG.p2Url;
      activeKey = CONFIG.p2AnonKey;
      const fallbackUrl = (typeof input === 'string' ? input : input instanceof Request ? input.url : String(input)).replace(CONFIG.p1Url, CONFIG.p2Url);
      response = await originalFetch(fallbackUrl, init);
    } else {
      throw err;
    }
  }

  return response;
};

// Jalankan semakan kesihatan berkala
setInterval(checkProject1HealthAndSync, CONFIG.healthCheckIntervalMs);
checkProject1HealthAndSync();

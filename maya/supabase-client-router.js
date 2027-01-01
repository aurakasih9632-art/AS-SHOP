(function() {
  const nodes = [
    { name: 'project_2', url: 'https://djvhlpydpecytltwrmeg.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRqdmhscHlkcGVjeXRsdHdybWVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMTU4MDksImV4cCI6MjExMzY5MTgwOX0.JfUpTxGCc_zWdyU0G0iLlKu7EF7rvEDJAMgYrl6ilec' },
    { name: 'project_1', url: 'https://feoalohcptktytoasbfl.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlb2Fsb2hjcHRrdHl0b2FzYmZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTI2ODAsImV4cCI6MjExMjA2ODY4MH0.QBrrAaK95kZ6GZxJ_VnpHT2Ke7_gVXobiuGI1_tgM-4' },
    { name: 'project_3', url: 'https://bmnigjlxkcysinbyxmui.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbmlnamx4a2N5c2luYnl4bXVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg3MDE3NzcsImV4cCI6MjExNDI3Nzc3N30.MCigu0jk7aj9EiAnhZN_iCQMjsaQMLJE4iHzuVeQl88' }
  ];
  const COOLDOWN_MS = 60000;
  const TIMEOUT_MS = 4500;
  const SYNC_THROTTLE_MS = 900000;
  function getCooldowns() { try { return JSON.parse(sessionStorage.getItem('as_node_cooldowns') || '{}'); } catch { return {}; } }
  function setCooldown(name, untilMs) { try { const c = getCooldowns(); if (untilMs > 0) c[name] = untilMs; else delete c[name]; sessionStorage.setItem('as_node_cooldowns', JSON.stringify(c)); } catch {} }
  function triggerSyncThrottled() {
    try { const last = Number(sessionStorage.getItem('as_last_sync_ts') || '0'); if (Date.now() - last < SYNC_THROTTLE_MS) return; sessionStorage.setItem('as_last_sync_ts', String(Date.now())); } catch {}
    fetch(`${nodes[0].url}/functions/v1/rolling-sync`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${nodes[0].key}` }, body: JSON.stringify({ triggeredBy: 'router_failover', timestamp: new Date().toISOString() }) }).catch(() => {});
  }
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    const rawUrl = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
    if (!rawUrl.includes('.supabase.co')) return originalFetch.apply(this, args);
    const baseOptions = args[1] || {};
    const now = Date.now();
    const cooldowns = getCooldowns();
    let lastError = null, lastResponse = null;
    const buildRequest = (node) => {
      const targetUrl = rawUrl.replace(/https:\/\/[^.]+\.supabase\.co/, node.url);
      const headers = new Headers(baseOptions.headers || (args[0] instanceof Request ? args[0].headers : undefined));
      headers.set('apikey', node.key);
      if (!headers.has('Authorization') || headers.get('Authorization')?.startsWith('Bearer eyJ')) headers.set('Authorization', `Bearer ${node.key}`);
      return { targetUrl, targetOptions: { ...baseOptions, headers } };
    };
    for (const node of nodes) {
      if (cooldowns[node.name] && now < cooldowns[node.name]) continue;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const { targetUrl, targetOptions } = buildRequest(node);
        const response = await originalFetch(targetUrl, { ...targetOptions, signal: controller.signal });
        clearTimeout(timer);
        if (response.status === 402 || (response.status >= 500 && response.status <= 599)) { lastResponse = response; setCooldown(node.name, Date.now() + COOLDOWN_MS); if (node.name !== 'project_2') triggerSyncThrottled(); continue; }
        setCooldown(node.name, 0);
        return response;
      } catch (err) { clearTimeout(timer); lastError = err; setCooldown(node.name, Date.now() + COOLDOWN_MS); triggerSyncThrottled(); }
    }
    try { sessionStorage.removeItem('as_node_cooldowns'); } catch {}
    for (const node of [nodes[0], nodes[2]]) {
      try { const { targetUrl, targetOptions } = buildRequest(node); const response = await originalFetch(targetUrl, targetOptions); if (response.status !== 402 && response.status < 500) return response; lastResponse = response; } catch (err) { lastError = err; }
    }
    if (lastResponse) return lastResponse;
    throw lastError || new Error('Semua nod pelayan sedang diselenggara.');
  };
})();
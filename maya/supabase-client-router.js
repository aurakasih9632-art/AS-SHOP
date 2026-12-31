(function() {
  const nodes = [
    { url: 'https://feoalohcptktytoasbfl.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlb2Fsb2hjcHRrdHl0b2FzYmZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTI2ODAsImV4cCI6MjExMjA2ODY4MH0.QBrrAaK95kZ6GZxJ_VnpHT2Ke7_gVXobiuGI1_tgM-4' },
    { url: 'https://djvhlpydpecytltwrmeg.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRqdmhscHlkcGVjeXRsdHdybWVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMTU4MDksImV4cCI6MjExMzY5MTgwOX0.JfUpTxGCc_zWdyU0G0iLlKu7EF7rvEDJAMgYrl6ilec' },
    { url: 'https://bmnigjlxkcysinbyxmui.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbmlnamx4a2N5c2luYnl4bXVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg3MDE3NzcsImV4cCI6MjExNDI3Nzc3N30.MCigu0jk7aj9EiAnhZN_iCQMjsaQMLJE4iHzuVeQl88' }
  ];
  let currentIndex = parseInt(localStorage.getItem('as_node_idx') || '0');
  const HEALTH_TTL = 1800000;

  async function triggerSync() {
    fetch(`${nodes[1].url}/functions/v1/rolling-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${nodes[1].key}` },
      body: JSON.stringify({ triggeredBy: 'router_failover', timestamp: new Date().toISOString() })
    }).catch(() => {});
  }

  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    let url = typeof args[0] === 'string' ? args[0] : args[0].url;
    let options = args[1] || {};

    const intercept = (node) => {
      if (url.includes('.supabase.co')) {
        url = url.replace(/https:\/\/[^.]+\.supabase\.co/, node.url);
        options.headers = { ...options.headers, 'apikey': node.key, 'Authorization': options.headers?.Authorization || `Bearer ${node.key}` };
      }
      return { url, options };
    };

    try {
      const { url: newUrl, options: newOptions } = intercept(nodes[currentIndex]);
      const response = await originalFetch(newUrl, newOptions);
      if (response.status === 402 || (response.status >= 500 && response.status <= 599)) {
        throw new Error('Node Failure');
      }
      return response;
    } catch (err) {
      currentIndex = (currentIndex + 1) % nodes.length;
      localStorage.setItem('as_node_idx', currentIndex);
      localStorage.setItem('as_last_health_check', Date.now());
      triggerSync();
      const { url: retryUrl, options: retryOptions } = intercept(nodes[currentIndex]);
      return originalFetch(retryUrl, retryOptions);
    }
  };

  const lastCheck = localStorage.getItem('as_last_health_check');
  if (!lastCheck || Date.now() - parseInt(lastCheck) > HEALTH_TTL) {
    localStorage.setItem('as_last_health_check', Date.now());
    triggerSync();
  }
})();
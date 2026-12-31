/**
 * AS SHOP Advanced Supabase Client Smart Router
 * Menguruskan Failover PANTAS (Primary <-> Backup Project 2), Pengekalan Sesi, & Auto-Sync Delta.
 */
(function(window) {
  const CONFIG = {
    p1Url: "https://your-project1.supabase.co",
    p1Anon: "your-project1-anon-key",
    p2Url: "https://your-project2.supabase.co",
    p2Anon: "your-project2-anon-key",
    healthCheckInterval: 5 * 60 * 1000 // 5 Minit
  };

  let currentMode = localStorage.getItem('as_router_mode') || 'primary';
  let lastHealthCheck = parseInt(localStorage.getItem('as_failover_ts') || '0', 10);

  function getTargetConfig() {
    if (currentMode === 'backup') {
      return { url: CONFIG.p2Url, anon: CONFIG.p2Anon };
    }
    return { url: CONFIG.p1Url, anon: CONFIG.p1Anon };
  }

  async function triggerAutoSync() {
    try {
      console.log('Project 1 pulih. Memulakan penyelarasan data auto-sync dari Project 2 ke Project 1...');
      await fetch(`${CONFIG.p2Url}/functions/v1/as-shop-ai-workforce`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': CONFIG.p2Anon,
          'Authorization': `Bearer ${CONFIG.p2Anon}`
        },
        body: JSON.stringify({ action: 'auto_sync_delta', target: 'project_1' })
      });
    } catch (e) {
      console.error('Gagal menjalankan auto-sync:', e);
    }
  }

  async function checkHealthAndRecover() {
    const now = Date.now();
    if (currentMode === 'backup' && (now - lastHealthCheck > CONFIG.healthCheckInterval)) {
      lastHealthCheck = now;
      localStorage.setItem('as_failover_ts', now.toString());
      try {
        const res = await fetch(`${CONFIG.p1Url}/auth/v1/health`, {
          headers: { 'apikey': CONFIG.p1Anon }
        });
        if (res.status === 200) {
          await triggerAutoSync();
          currentMode = 'primary';
          localStorage.setItem('as_router_mode', 'primary');
          console.log('Project 1 pulih sepenuhnya. Mod dikembalikan kepada primary.');
        }
      } catch (e) {
        console.log('Project 1 masih belum pulih, kekal dalam mod backup.');
      }
    }
  }

  async function smartFetch(endpoint, options = {}) {
    await checkHealthAndRecover();
    const target = getTargetConfig();
    
    options.headers = options.headers || {};
    options.headers['apikey'] = target.anon;
    
    // Kekalkan token sesi pengguna jika wujud, jangan timpa
    if (!options.headers['Authorization']) {
      const existingToken = localStorage.getItem('supabase.auth.token');
      if (existingToken) {
        try {
          const parsed = JSON.parse(existingToken);
          const tokenStr = parsed.currentSession?.access_token || parsed.access_token;
          if (tokenStr) {
            options.headers['Authorization'] = `Bearer ${tokenStr}`;
          }
        } catch(err) {
          // Fallback jika bukan JSON
        }
      }
      if (!options.headers['Authorization']) {
        options.headers['Authorization'] = `Bearer ${target.anon}`;
      }
    }

    const fullUrl = `${target.url}${endpoint}`;

    try {
      const response = await fetch(fullUrl, options);
      if (currentMode === 'primary' && (response.status === 402 || response.status >= 500)) {
        console.warn(`Amaran: Project 1 mengembalikan HTTP ${response.status}. Beralih ke Project 2 (Backup)...`);
        currentMode = 'backup';
        localStorage.setItem('as_router_mode', 'backup');
        localStorage.setItem('as_failover_ts', Date.now().toString());
        
        // Cuba semula serta-merta ke Project 2
        const backupTarget = getTargetConfig();
        options.headers['apikey'] = backupTarget.anon;
        return await fetch(`${backupTarget.url}${endpoint}`, options);
      }
      return response;
    } catch (error) {
      if (currentMode === 'primary') {
        console.warn('Rangkaian Project 1 gagal. Beralih ke Project 2 serta-merta...', error);
        currentMode = 'backup';
        localStorage.setItem('as_router_mode', 'backup');
        localStorage.setItem('as_failover_ts', Date.now().toString());
        
        const backupTarget = getTargetConfig();
        options.headers['apikey'] = backupTarget.anon;
        return await fetch(`${backupTarget.url}${endpoint}`, options);
      }
      throw error;
    }
  }

  window.ASRouter = {
    fetch: smartFetch,
    getCurrentMode: () => currentMode
  };
})(window);

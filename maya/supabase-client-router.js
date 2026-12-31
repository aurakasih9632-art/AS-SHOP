(function(window) {
  const CONFIG = {
    p1Url: "https://feoalohcptktytoasbfl.supabase.co",
    p1Anon: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlb2Fsb2hjcHRrdHl0b2FzYmZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTI2ODAsImV4cCI6MjExMjA2ODY4MH0.QBrrAaK95kZ6GZxJ_VnpHT2Ke7_gVXobiuGI1_tgM-4",
    p2Url: "https://djvhlpydpecytltwrmeg.supabase.co",
    p2Anon: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRqdmhscHlkcGVjeXRsdHdybWVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMTU4MDksImV4cCI6MjExMzY5MTgwOX0.JfUpTxGCc_zWdyU0G0iLlKu7EF7rvEDJAMgYrl6ilec"
  };

  let activeProject = localStorage.getItem('as_active_supabase_project') || 'p1';

  function switchProject(target) {
    activeProject = target;
    localStorage.setItem('as_active_supabase_project', target);
    console.info(`[AS Router] Switched active Supabase project to: ${target}`);
  }

  const originalFetch = window.fetch;
  window.fetch = async function(resource, init = {}) {
    let urlStr = typeof resource === 'string' ? resource : resource.url;
    
    if (urlStr.includes('.supabase.co')) {
      const urlObj = new URL(urlStr);
      const targetBase = activeProject === 'p1' ? CONFIG.p1Url : CONFIG.p2Url;
      const targetBaseObj = new URL(targetBase);
      
      urlObj.protocol = targetBaseObj.protocol;
      urlObj.host = targetBaseObj.host;
      resource = urlObj.toString();
    }

    init.headers = init.headers ? new Headers(init.headers) : new Headers();
    const activeAnon = activeProject === 'p1' ? CONFIG.p1Anon : CONFIG.p2Anon;
    
    if (!init.headers.has('apikey')) {
      init.headers.set('apikey', activeAnon);
    }

    const currentAuth = init.headers.get('Authorization') || init.headers.get('authorization');
    if (!currentAuth || currentAuth === `Bearer ${CONFIG.p1Anon}` || currentAuth === `Bearer ${CONFIG.p2Anon}`) {
      init.headers.set('Authorization', `Bearer ${activeAnon}`);
    }

    try {
      const response = await originalFetch(resource, init);
      if ((response.status === 402 || response.status >= 500) && activeProject === 'p1') {
        console.warn(`[AS Router] P1 failed with status ${response.status}. Failing over to P2...`);
        switchProject('p2');
        
        const retryUrlObj = new URL(resource);
        const p2BaseObj = new URL(CONFIG.p2Url);
        retryUrlObj.protocol = p2BaseObj.protocol;
        retryUrlObj.host = p2BaseObj.host;
        
        init.headers.set('apikey', CONFIG.p2Anon);
        if (!currentAuth || currentAuth === `Bearer ${CONFIG.p1Anon}` || currentAuth === `Bearer ${CONFIG.p2Anon}`) {
          init.headers.set('Authorization', `Bearer ${CONFIG.p2Anon}`);
        }
        return originalFetch(retryUrlObj.toString(), init);
      }
      return response;
    } catch (err) {
      if (activeProject === 'p1') {
        console.warn('[AS Router] P1 network error. Failing over to P2...', err);
        switchProject('p2');
        const retryUrlObj = new URL(resource);
        const p2BaseObj = new URL(CONFIG.p2Url);
        retryUrlObj.protocol = p2BaseObj.protocol;
        retryUrlObj.host = p2BaseObj.host;
        
        init.headers.set('apikey', CONFIG.p2Anon);
        if (!currentAuth || currentAuth === `Bearer ${CONFIG.p1Anon}` || currentAuth === `Bearer ${CONFIG.p2Anon}`) {
          init.headers.set('Authorization', `Bearer ${CONFIG.p2Anon}`);
        }
        return originalFetch(retryUrlObj.toString(), init);
      }
      throw err;
    }
  };

  setInterval(async () => {
    if (activeProject === 'p2') {
      try {
        const res = await originalFetch(`${CONFIG.p1Url}/auth/v1/health`, {
          headers: { 'apikey': CONFIG.p1Anon }
        });
        if (res.ok) {
          try {
            await originalFetch(`${CONFIG.p2Url}/functions/v1/as-shop-ai-workforce`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${CONFIG.p2Anon}`,
                'apikey': CONFIG.p2Anon
              },
              body: JSON.stringify({ action: 'sync_back_to_p1' })
            });
          } catch (syncErr) {
            console.error('[AS Router] Sync before failback error:', syncErr);
          }
          switchProject('p1');
        }
      } catch (e) {
        // P1 is still down, remain on P2
      }
    }
  }, 300000);
})(window);
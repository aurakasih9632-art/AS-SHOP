(function(window) {
  const CONFIG = {
    p1Url: "https://feoalohcptktytoasbfl.supabase.co",
    p1Anon: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlb2Fsb2hjcHRrdHl0b2FzYmZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTI2ODAsImV4cCI6MjExMjA2ODY4MH0.QBrrAaK95kZ6GZxJ_VnpHT2Ke7_gVXobiuGI1_tgM-4",
    p2Url: "https://djvhlpydpecytltwrmeg.supabase.co",
    p2Anon: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRqdmhscHlkcGVjeXRsdHdybWVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMTU4MDksImV4cCI6MjExMzY5MTgwOX0.JfUpTxGCc_zWdyU0G0iLlKu7EF7rvEDJAMgYrl6ilec"
  };

  let activeProject = localStorage.getItem('as_active_project') || 'p1';

  function getActiveUrl() {
    return activeProject === 'p2' ? CONFIG.p2Url : CONFIG.p1Url;
  }

  function getActiveAnon() {
    return activeProject === 'p2' ? CONFIG.p2Anon : CONFIG.p1Anon;
  }

  function switchProject(target) {
    if (activeProject !== target) {
      activeProject = target;
      localStorage.setItem('as_active_project', target);
      console.warn('[AS Smart Router] Switched active project to:', target);
    }
  }

  function transformUrl(url) {
    try {
      const parsed = new URL(url);
      const currentBase = new URL(getActiveUrl());
      if (parsed.hostname.includes('supabase.co') && !parsed.hostname.includes(currentBase.hostname.split('.')[0])) {
        parsed.protocol = currentBase.protocol;
        parsed.hostname = currentBase.hostname;
        return parsed.toString();
      }
    } catch (e) {
      // Fallback jika url bukan absolute
    }
    return url;
  }

  // Intercept fetch untuk failover automatik
  const originalFetch = window.fetch;
  window.fetch = async function(resource, init) {
    let url = typeof resource === 'string' ? resource : resource instanceof URL ? resource.toString() : resource.url;
    url = transformUrl(url);

    init = init || {};
    init.headers = init.headers || {};

    // Tukar header apikey jika ia menggunakan anon key
    const headersObj = init.headers instanceof Headers ? init.headers : new Headers(init.headers);
    const currentAnon = getActiveAnon();
    if (headersObj.has('apikey')) {
      headersObj.set('apikey', currentAnon);
    }
    if (headersObj.has('Authorization')) {
      headersObj.set('Authorization', `Bearer ${currentAnon}`);
    }
    init.headers = headersObj;

    try {
      const response = await originalFetch(url, init);
      if (!response.ok && response.status >= 500 && activeProject === 'p1') {
        console.error('[AS Smart Router] P1 error detected. Failing over to P2...');
        switchProject('p2');
        return window.fetch(resource, init);
      }
      return response;
    } catch (error) {
      if (activeProject === 'p1') {
        console.error('[AS Smart Router] P1 network error. Failing over to P2...', error);
        switchProject('p2');
        return window.fetch(resource, init);
      }
      throw error;
    }
  };

  // Semakan kesihatan latar belakang setiap 5 minit untuk failback ke P1
  setInterval(async () => {
    if (activeProject === 'p2') {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        const res = await originalFetch(`${CONFIG.p1Url}/auth/v1/health`, {
          method: 'GET',
          headers: { 'apikey': CONFIG.p1Anon },
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (res.ok) {
          console.log('[AS Smart Router] P1 is healthy again. Switching back to P1.');
          switchProject('p1');
        }
      } catch (e) {
        // P1 masih belum pulih, kekal di P2
      }
    }
  }, 300000);

  window.ASRouter = {
    getActiveProject: () => activeProject,
    getActiveUrl,
    getActiveAnon,
    switchProject
  };
})(window);
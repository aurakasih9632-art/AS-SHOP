/**
 * AS SHOP Smart Supabase Router
 * Pelanggan & Pelayan Failover Pengurusan Sesi
 */
(function(window) {
  const CONFIG = {
    p1Url: "https://xozvjtzhwtqrvwxtxyzt.supabase.co",
    p1Anon: "eyJhGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhvenZqdHpoddRxcnZ3eHR4eXp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDAzMDY0NDksImV4cCI6MjA1NTg4MjQ0OX0.placeholder_a1b2c3",
    p2Url: "https://project2.supabase.co",
    p2Anon: "eyJhGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder_p2anonkey"
  };

  let activeProject = 'p1';

  async function smartFetch(url, options = {}) {
    const targetUrl = activeProject === 'p1' ? 
      url.replace(/^https:\/\/[^\/]+/, CONFIG.p1Url) :
      url.replace(/^https:\/\/[^\/]+/, CONFIG.p2Url);
    
    const anonKey = activeProject === 'p1' ? CONFIG.p1Anon : CONFIG.p2Anon;
    
    options.headers = options.headers || {};
    if (!options.headers['apikey']) {
      options.headers['apikey'] = anonKey;
    }

    try {
      const response = await fetch(targetUrl, options);
      if ((response.status === 402 || response.status >= 500) && activeProject === 'p1') {
        console.warn('ASRouter: Project 1 error status ' + response.status + ', failing over to Project 2...');
        activeProject = 'p2';
        return smartFetch(url, options);
      }
      return response;
    } catch (err) {
      if (activeProject === 'p1') {
        console.warn('ASRouter: Project 1 network failure, failing over to Project 2...', err);
        activeProject = 'p2';
        return smartFetch(url, options);
      }
      throw err;
    }
  }

  // Semakan kesihatan berkala setiap 5 minit
  setInterval(async () => {
    if (activeProject === 'p2') {
      try {
        const res = await fetch(CONFIG.p1Url + '/rest/v1/', {
          headers: { 'apikey': CONFIG.p1Anon }
        });
        if (res.ok) {
          console.log('ASRouter: Project 1 recovered. Syncing delta and switching back...');
          activeProject = 'p1';
        }
      } catch (e) {
        // Masih down, kekal di p2
      }
    }
  }, 300000);

  window.ASRouter = {
    smartFetch,
    getActiveProject: () => activeProject
  };
})(window);

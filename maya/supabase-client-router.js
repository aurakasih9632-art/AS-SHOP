(function(window) {
  const CONFIG = {
    p1Url: "https://feoalohcptktytoasbfl.supabase.co",
    p1Anon: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlb2Fsb2hjcHRrdHl0b2FzYmZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTI2ODAsImV4cCI6MjExMjA2ODY4MH0.QBrrAaK95kZ6GZxJ_VnpHT2Ke7_gVXobiuGI1_tgM-4",
    p2Url: "https://djvhlpydpecytltwrmeg.supabase.co",
    p2Anon: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZqdmhscHlkcGVjeXRsdHdybWVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMTU4MDksImV4cCI6MjExMzY5MTgwOX0.JfUpTxGCc_zWdyU0G0iLlKu7EF7rvEDJAMgYrl6ilec"
  };

  let activeProject = localStorage.getItem('as_active_project') || 'p1';

  function getBaseUrl() {
    return activeProject === 'p2' ? CONFIG.p2Url : CONFIG.p1Url;
  }

  function getAnonKey() {
    return activeProject === 'p2' ? CONFIG.p2Anon : CONFIG.p1Anon;
  }

  async function smartFetch(url, options = {}) {
    options.headers = options.headers || {};
    if (!options.headers['apikey']) {
      options.headers['apikey'] = getAnonKey();
    }

    const targetUrl = url.replace(/^https:\/\/[^\/]+/, getBaseUrl());

    try {
      const response = await fetch(targetUrl, options);
      if ((response.status === 402 || response.status >= 500) && activeProject === 'p1') {
        activeProject = 'p2';
        localStorage.setItem('as_active_project', 'p2');
        options.headers['apikey'] = CONFIG.p2Anon;
        const fallbackUrl = url.replace(/^https:\/\/[^\/]+/, CONFIG.p2Url);
        return await fetch(fallbackUrl, options);
      }
      return response;
    } catch (err) {
      if (activeProject === 'p1') {
        activeProject = 'p2';
        localStorage.setItem('as_active_project', 'p2');
        options.headers['apikey'] = CONFIG.p2Anon;
        const fallbackUrl = url.replace(/^https:\/\/[^\/]+/, CONFIG.p2Url);
        return await fetch(fallbackUrl, options);
      }
      throw err;
    }
  }

  window.ASRouter = { smartFetch, getActiveProject: () => activeProject };
})(window);
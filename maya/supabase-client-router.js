(function() {
    const CONFIG = {
        p1Url: 'https://feoalohcptktytoasbfl.supabase.co',
        p1AnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlb2Fsb2hjcHRrdHl0b2FzYmZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTI2ODAsImV4cCI6MjExMjA2ODY4MH0.QBrrAaK95kZ6GZxJ_VnpHT2Ke7_gVXobiuGI1_tgM-4',
        p2Url: 'https://djvhlpydpecytltwrmeg.supabase.co',
        p2AnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRqdmhscHlkcGVjeXRsdHdybWVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMTU4MDksImV4cCI6MjExMzY5MTgwOX0.JfUpTxGCc_zWdyU0G0iLlKu7EF7rvEDJAMgYrl6ilec',
        healthCheckInterval: 1800000
    };

    let activeUrl = CONFIG.p1Url;
    let activeAnonKey = CONFIG.p1AnonKey;

    const originalFetch = window.fetch;
    window.fetch = async function(resource, init = {}) {
        let url = typeof resource === 'string' ? resource : resource.url;
        
        if (url.includes(CONFIG.p1Url)) {
            url = url.replace(CONFIG.p1Url, activeUrl);
        }

        init.headers = init.headers || {};
        const headers = new Headers(init.headers);

        if (activeUrl === CONFIG.p2Url) {
            headers.set('apikey', CONFIG.p2AnonKey);
        } else {
            headers.set('apikey', CONFIG.p1AnonKey);
        }

        init.headers = headers;

        try {
            const response = await originalFetch(url, init);
            if (activeUrl === CONFIG.p1Url && (response.status === 402 || response.status >= 500)) {
                console.warn(`[AS SHOP Router] P1 gagal (${response.status}), beralih ke Project 2...`);
                activeUrl = CONFIG.p2Url;
                activeAnonKey = CONFIG.p2AnonKey;
                
                let retryUrl = (typeof resource === 'string' ? resource : resource.url).replace(CONFIG.p1Url, CONFIG.p2Url);
                const retryHeaders = new Headers(init.headers);
                retryHeaders.set('apikey', CONFIG.p2AnonKey);
                init.headers = retryHeaders;
                return await originalFetch(retryUrl, init);
            }
            return response;
        } catch (error) {
            if (activeUrl === CONFIG.p1Url) {
                console.warn('[AS SHOP Router] Ralat rangkaian P1, beralih ke Project 2...', error);
                activeUrl = CONFIG.p2Url;
                activeAnonKey = CONFIG.p2AnonKey;
                let retryUrl = (typeof resource === 'string' ? resource : resource.url).replace(CONFIG.p1Url, CONFIG.p2Url);
                const retryHeaders = new Headers(init.headers);
                retryHeaders.set('apikey', CONFIG.p2AnonKey);
                init.headers = retryHeaders;
                return await originalFetch(retryUrl, init);
            }
            throw error;
        }
    };

    function checkHealthAndSync() {
        const lastCheck = localStorage.getItem('as_shop_last_health_check');
        const now = Date.now();

        if (!lastCheck || (now - parseInt(lastCheck)) > CONFIG.healthCheckInterval) {
            originalFetch(`${CONFIG.p1Url}/rest/v1/`, {
                headers: { 'apikey': CONFIG.p1AnonKey }
            }).then(res => {
                if (res.ok) {
                    localStorage.setItem('as_shop_last_health_check', now.toString());
                    if (activeUrl === CONFIG.p2Url) {
                        console.log('[AS SHOP Router] P1 kembali sihat. Beralih semula ke P1 dan memanggil sync-back-to-p1...');
                        activeUrl = CONFIG.p1Url;
                        activeAnonKey = CONFIG.p1AnonKey;
                        originalFetch(`${CONFIG.p2Url}/functions/v1/sync-back-to-p1`, {
                            method: 'POST',
                            headers: {
                                'apikey': CONFIG.p2AnonKey,
                                'Content-Type': 'application/json'
                            }
                        }).catch(err => console.error('[AS SHOP Router] Gagal memanggil sync-back-to-p1:', err));
                    }
                }
            }).catch(() => {
                console.warn('[AS SHOP Router] P1 masih belum sihat semasa semakan kesihatan.');
            });
        }
    }

    setInterval(checkHealthAndSync, 60000);
})();

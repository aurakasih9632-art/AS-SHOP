const PRIMARY_URL = window.ENV_P1_URL || '';
const PRIMARY_ANON = window.ENV_P1_ANON || '';
const BACKUP_URL = window.ENV_P2_URL || '';
const BACKUP_ANON = window.ENV_P2_ANON || '';

class SmartSupabaseRouter {
  constructor() {
    this.activeProject = localStorage.getItem('as_active_project') || 'primary';
  }
  async fetch(url, options = {}) {
    let targetUrl = this.activeProject === 'primary' ? PRIMARY_URL : BACKUP_URL;
    let apiKey = this.activeProject === 'primary' ? PRIMARY_ANON : BACKUP_ANON;
    options.headers = options.headers || {};
    options.headers['apikey'] = apiKey;
    options.headers['Authorization'] = `Bearer ${apiKey}`;
    try {
      let res = await fetch(`${targetUrl}${url}`, options);
      if (res.status === 402 || res.status >= 500) {
        if (this.activeProject === 'primary') {
          this.activeProject = 'backup';
          localStorage.setItem('as_active_project', 'backup');
          return this.fetch(url, options);
        }
      }
      return res;
    } catch (err) {
      if (this.activeProject === 'primary') {
        this.activeProject = 'backup';
        localStorage.setItem('as_active_project', 'backup');
        return this.fetch(url, options);
      }
      throw err;
    }
  }
}
window.supabaseRouter = new SmartSupabaseRouter();
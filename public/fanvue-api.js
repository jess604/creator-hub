// Fanvue API client for the frontend
const FanvueAPI = {
  connected: false,
  profile: null,

  // Check connection status
  async checkConnection() {
    try {
      const res = await fetch('/api/oauth/status');
      const data = await res.json();
      this.connected = data.connected;
      return data.connected;
    } catch {
      this.connected = false;
      return false;
    }
  },

  // Redirect to OAuth
  connect() {
    window.location.href = '/api/oauth/authorize';
  },

  // Disconnect
  async disconnect() {
    await fetch('/api/oauth/disconnect', { method: 'POST' });
    this.connected = false;
    this.profile = null;
    window.location.reload();
  },

  // Generic fetch helper
  async _fetch(endpoint) {
    const res = await fetch(endpoint);
    if (res.status === 401) {
      this.connected = false;
      throw new Error('Not connected');
    }
    if (!res.ok) {
      throw new Error(`API error: ${res.status}`);
    }
    return res.json();
  },

  async _post(endpoint, body) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.status === 401) {
      this.connected = false;
      throw new Error('Not connected');
    }
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  },

  // --- Data endpoints ---

  async getProfile() {
    const data = await this._fetch('/api/fanvue/me');
    this.profile = data;
    return data;
  },

  async getEarnings(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/earnings' + (qs ? '?' + qs : ''));
  },

  async getEarningsDetailed(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/earnings/detailed' + (qs ? '?' + qs : ''));
  },

  async getSubscriberCount(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/subscribers/count' + (qs ? '?' + qs : ''));
  },

  async getSubscribers(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/subscribers' + (qs ? '?' + qs : ''));
  },

  async getFollowers(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/followers' + (qs ? '?' + qs : ''));
  },

  async getTopSpenders(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/top-spenders' + (qs ? '?' + qs : ''));
  },

  async getPosts(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/posts' + (qs ? '?' + qs : ''));
  },

  async getPost(uuid) {
    return this._fetch(`/api/fanvue/posts/${uuid}`);
  },

  async getPostLikes(uuid, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch(`/api/fanvue/posts/${uuid}/likes` + (qs ? '?' + qs : ''));
  },

  async getPostComments(uuid, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch(`/api/fanvue/posts/${uuid}/comments` + (qs ? '?' + qs : ''));
  },

  async getPostTips(uuid, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch(`/api/fanvue/posts/${uuid}/tips` + (qs ? '?' + qs : ''));
  },

  async getMedia(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/media' + (qs ? '?' + qs : ''));
  },

  async getTrackingLinks(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/tracking-links' + (qs ? '?' + qs : ''));
  },

  async getTrackingLinkUsers(id, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch(`/api/fanvue/tracking-links/${id}/users` + (qs ? '?' + qs : ''));
  },

  async createTrackingLink(body) {
    return this._post('/api/fanvue/tracking-links', body);
  },

  async getFanInsights(uuid) {
    return this._fetch(`/api/fanvue/fan-insights/${uuid}`);
  },

  async getBulkFanInsights(uuids) {
    return this._post('/api/fanvue/fan-insights/bulk', { uuids });
  },

  async getSpending(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this._fetch('/api/fanvue/spending' + (qs ? '?' + qs : ''));
  }
};

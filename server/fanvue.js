const FANVUE_API_BASE = 'https://api.fanvue.com';
const FANVUE_AUTH_BASE = 'https://auth.fanvue.com';
const API_VERSION = '2025-06-26';

// --- OAuth helper ---
const fanvueAuth = {
  async exchangeCode(code) {
    const res = await fetch(`${FANVUE_AUTH_BASE}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: process.env.FANVUE_CLIENT_ID,
        client_secret: process.env.FANVUE_CLIENT_SECRET,
        redirect_uri: process.env.FANVUE_REDIRECT_URI,
        code
      })
    });

    if (!res.ok) {
      const body = await res.text();
      const err = new Error(`Token exchange failed: ${res.status} ${body}`);
      err.status = res.status;
      throw err;
    }

    return res.json();
  },

  async refreshToken(refreshToken) {
    const res = await fetch(`${FANVUE_AUTH_BASE}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        client_id: process.env.FANVUE_CLIENT_ID,
        client_secret: process.env.FANVUE_CLIENT_SECRET,
        refresh_token: refreshToken
      })
    });

    if (!res.ok) {
      const body = await res.text();
      const err = new Error(`Token refresh failed: ${res.status} ${body}`);
      err.status = res.status;
      throw err;
    }

    return res.json();
  }
};

// --- API client ---
const fanvueApi = {
  async get(endpoint, token, params = {}) {
    const url = new URL(endpoint, FANVUE_API_BASE);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, value);
      }
    });

    const res = await fetch(url.toString(), {
      headers: {
        'Authorization': `Bearer ${token}`,
        'X-Fanvue-API-Version': API_VERSION,
        'Accept': 'application/json'
      }
    });

    if (!res.ok) {
      const body = await res.text();
      const err = new Error(`Fanvue API error: ${res.status} ${body}`);
      err.status = res.status;
      throw err;
    }

    return res.json();
  },

  async post(endpoint, token, body = {}) {
    const url = new URL(endpoint, FANVUE_API_BASE);

    const res = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'X-Fanvue-API-Version': API_VERSION,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const body = await res.text();
      const err = new Error(`Fanvue API error: ${res.status} ${body}`);
      err.status = res.status;
      throw err;
    }

    return res.json();
  }
};

module.exports = { fanvueAuth, fanvueApi };

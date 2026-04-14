require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const path = require('path');
const { fanvueAuth, fanvueApi } = require('./fanvue');

const app = express();
const PORT = process.env.PORT || 3457;

app.use(express.json());
app.use(cookieParser());
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  }
}));

// --- OAuth Routes ---

// Start OAuth flow
app.get('/api/oauth/authorize', (req, res) => {
  const clientId = process.env.FANVUE_CLIENT_ID;
  const redirectUri = process.env.FANVUE_REDIRECT_URI;
  const scopes = 'openid offline_access read:self read:creator read:insights read:posts read:media read:chats';
  const state = Buffer.from(JSON.stringify({ ts: Date.now() })).toString('base64url');

  req.session.oauthState = state;

  const authUrl = new URL('https://auth.fanvue.com/authorize');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', scopes);
  authUrl.searchParams.set('state', state);

  res.redirect(authUrl.toString());
});

// OAuth callback
app.get('/api/oauth/callback', async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    return res.redirect('/?error=' + encodeURIComponent(error));
  }

  if (state !== req.session.oauthState) {
    return res.redirect('/?error=invalid_state');
  }

  try {
    const tokens = await fanvueAuth.exchangeCode(code);
    req.session.fanvue = {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: Date.now() + (tokens.expires_in * 1000)
    };
    delete req.session.oauthState;
    res.redirect('/?connected=true');
  } catch (err) {
    console.error('OAuth token exchange failed:', err.message);
    res.redirect('/?error=token_exchange_failed');
  }
});

// Disconnect
app.post('/api/oauth/disconnect', (req, res) => {
  delete req.session.fanvue;
  res.json({ ok: true });
});

// Connection status
app.get('/api/oauth/status', (req, res) => {
  const connected = !!(req.session.fanvue && req.session.fanvue.accessToken);
  res.json({ connected });
});

// --- Auth middleware for API routes ---
async function requireAuth(req, res, next) {
  if (!req.session.fanvue || !req.session.fanvue.accessToken) {
    return res.status(401).json({ error: 'Not connected to Fanvue' });
  }

  // Auto-refresh if token is expiring within 5 minutes
  if (req.session.fanvue.expiresAt < Date.now() + 5 * 60 * 1000) {
    try {
      const tokens = await fanvueAuth.refreshToken(req.session.fanvue.refreshToken);
      req.session.fanvue.accessToken = tokens.access_token;
      if (tokens.refresh_token) {
        req.session.fanvue.refreshToken = tokens.refresh_token;
      }
      req.session.fanvue.expiresAt = Date.now() + (tokens.expires_in * 1000);
    } catch (err) {
      console.error('Token refresh failed:', err.message);
      delete req.session.fanvue;
      return res.status(401).json({ error: 'Session expired, please reconnect' });
    }
  }

  req.fanvueToken = req.session.fanvue.accessToken;
  next();
}

// --- Fanvue API proxy routes ---

// Profile
app.get('/api/fanvue/me', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/users/me', req.fanvueToken);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Earnings summary
app.get('/api/fanvue/earnings', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/insights/earnings-summary', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Earnings detailed
app.get('/api/fanvue/earnings/detailed', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/insights/earnings', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Subscribers count
app.get('/api/fanvue/subscribers/count', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/insights/subscribers-count', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Subscribers list
app.get('/api/fanvue/subscribers', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/creators/subscribers', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Followers list
app.get('/api/fanvue/followers', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/creators/followers', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Top spenders
app.get('/api/fanvue/top-spenders', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/insights/top-spenders', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Fan insights (individual)
app.get('/api/fanvue/fan-insights/:uuid', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get(`/insights/fan-insights/${req.params.uuid}`, req.fanvueToken);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Bulk fan insights
app.post('/api/fanvue/fan-insights/bulk', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.post('/insights/bulk-fan-insights', req.fanvueToken, req.body);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Posts
app.get('/api/fanvue/posts', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/posts', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Single post
app.get('/api/fanvue/posts/:uuid', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get(`/posts/${req.params.uuid}`, req.fanvueToken);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Post likes
app.get('/api/fanvue/posts/:uuid/likes', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get(`/posts/${req.params.uuid}/likes`, req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Post comments
app.get('/api/fanvue/posts/:uuid/comments', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get(`/posts/${req.params.uuid}/comments`, req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Post tips
app.get('/api/fanvue/posts/:uuid/tips', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get(`/posts/${req.params.uuid}/tips`, req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Media list
app.get('/api/fanvue/media', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/media', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Tracking links
app.get('/api/fanvue/tracking-links', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/tracking-links', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Tracking link users
app.get('/api/fanvue/tracking-links/:id/users', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get(`/tracking-links/${req.params.id}/users`, req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Create tracking link
app.post('/api/fanvue/tracking-links', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.post('/tracking-links', req.fanvueToken, req.body);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Spending / reversals
app.get('/api/fanvue/spending', requireAuth, async (req, res) => {
  try {
    const data = await fanvueApi.get('/insights/spending', req.fanvueToken, req.query);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// --- Serve static files ---
app.use(express.static(path.join(__dirname, '..', 'public')));

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`CreatorHub running at http://localhost:${PORT}`);
});

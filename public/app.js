// Navigation
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    const page = item.dataset.page;

    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    item.classList.add('active');

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');

    // Close mobile sidebar
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('overlay').classList.remove('active');
  });
});

// Mobile menu
document.getElementById('menu-toggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('active');
});

document.getElementById('overlay').addEventListener('click', () => {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('active');
});

// Landing page preview
function updateLandingPreview() {
  const headline = document.getElementById('lp-headline');
  const value = document.getElementById('lp-value');
  if (headline) {
    document.getElementById('lp-preview-headline').textContent = headline.value;
  }
  if (value) {
    document.getElementById('lp-preview-value').textContent = value.value;
  }
}

function setTheme(btn) {
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const theme = btn.dataset.theme;
  const preview = document.getElementById('landing-preview');
  preview.className = 'landing-preview theme-' + theme;
}

// Modals
function openModal(id) {
  document.getElementById('modal-overlay').classList.add('active');
  document.getElementById(id).classList.add('active');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('active');
  document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
}

// Filter buttons (toggle active)
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const parent = btn.parentElement;
    parent.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Platform buttons (toggle active)
document.querySelectorAll('.platform-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const parent = btn.parentElement;
    parent.querySelectorAll('.platform-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Template cards (toggle active)
document.querySelectorAll('.template-card').forEach(card => {
  card.addEventListener('click', () => {
    const parent = card.parentElement;
    parent.querySelectorAll('.template-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
  });
});

// Countdown timer
function updateCountdown() {
  const now = new Date();
  const target = new Date(now.getTime() + (2 * 24 + 14) * 3600000 + 32 * 60000);

  // Store target on first call
  if (!window._countdownTarget) {
    window._countdownTarget = target;
  }

  const diff = window._countdownTarget - new Date();
  if (diff <= 0) return;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  const minutesEl = document.getElementById('minutes');
  const secondsEl = document.getElementById('seconds');

  if (daysEl) daysEl.textContent = String(days).padStart(2, '0');
  if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
  if (minutesEl) minutesEl.textContent = String(minutes).padStart(2, '0');
  if (secondsEl) secondsEl.textContent = String(seconds).padStart(2, '0');
}

updateCountdown();
setInterval(updateCountdown, 1000);

// Keyboard shortcut to close modals
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

// ============================================
// Fanvue Integration
// ============================================

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toLocaleString();
}

function formatCurrency(amount) {
  return '$' + Number(amount).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function setEl(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function showEl(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

function hideEl(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

// Initialize Fanvue connection on page load
async function initFanvue() {
  const connected = await FanvueAPI.checkConnection();

  if (connected) {
    showEl('fanvue-connected');
    hideEl('fanvue-disconnected');
    hideEl('connect-banner');
    showEl('live-data-badge');
    loadFanvueData();
  } else {
    showEl('fanvue-disconnected');
    hideEl('fanvue-connected');
    showEl('connect-banner');
    hideEl('live-data-badge');
  }

  // Check URL params for post-connect redirect
  const params = new URLSearchParams(window.location.search);
  if (params.get('connected') === 'true') {
    window.history.replaceState({}, '', '/');
  }
  if (params.get('error')) {
    console.error('Fanvue connection error:', params.get('error'));
    window.history.replaceState({}, '', '/');
  }
}

async function loadFanvueData() {
  // Load all data in parallel
  const results = await Promise.allSettled([
    FanvueAPI.getProfile(),
    FanvueAPI.getEarnings(),
    FanvueAPI.getSubscriberCount(),
    FanvueAPI.getPosts({ size: 50 }),
    FanvueAPI.getFollowers({ size: 1 }),
    FanvueAPI.getTopSpenders(),
    FanvueAPI.getTrackingLinks(),
    FanvueAPI.getMedia({ size: 50 })
  ]);

  const [profile, earnings, subCount, posts, followers, topSpenders, trackingLinks, media] = results;

  // Update profile
  if (profile.status === 'fulfilled' && profile.value) {
    const p = profile.value.data || profile.value;
    const name = p.displayName || p.handle || 'Creator';
    const initials = name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    setEl('dash-name', name.split(' ')[0]);
    setEl('sidebar-name', name);
    setEl('sidebar-role', '@' + (p.handle || 'creator'));

    // Update avatar
    const avatarEl = document.getElementById('sidebar-avatar');
    if (avatarEl) {
      if (p.avatarUrl) {
        avatarEl.innerHTML = `<img src="${p.avatarUrl}" class="w-9 h-9 rounded-full object-cover" alt="${name}">`;
      } else {
        avatarEl.textContent = initials;
      }
    }

    // Update landing page preview
    const lpName = document.querySelector('.lp-name');
    if (lpName) lpName.textContent = name;
    const lpAvatar = document.querySelector('.lp-avatar .w-20');
    if (lpAvatar && p.avatarUrl) {
      lpAvatar.innerHTML = `<img src="${p.avatarUrl}" class="w-20 h-20 rounded-full object-cover" alt="${name}">`;
    } else if (lpAvatar) {
      lpAvatar.textContent = initials;
    }
  }

  // Update subscriber count
  if (subCount.status === 'fulfilled' && subCount.value) {
    const data = subCount.value.data || subCount.value;
    const count = data.count || data.total || data.subscribers || 0;
    setEl('stat-subs', formatNumber(count));
    setEl('stat-subs-change', 'Paid subscribers');
  }

  // Update followers / fans
  if (followers.status === 'fulfilled' && followers.value) {
    const data = followers.value;
    const total = data.pagination?.total || data.total || data.data?.length || 0;
    if (total > 0) {
      setEl('stat-fans', formatNumber(total));
    }
    // Update landing page stats
    const lpFans = document.querySelector('.lp-stats div:first-child strong');
    if (lpFans && total > 0) lpFans.textContent = formatNumber(total);
  }

  // Update earnings
  if (earnings.status === 'fulfilled' && earnings.value) {
    const data = earnings.value.data || earnings.value;
    const total = data.total || data.earnings || data.amount || 0;
    setEl('stat-revenue', formatCurrency(total));
    setEl('stat-revenue-change', 'Total earnings');
  }

  // Update posts count
  if (posts.status === 'fulfilled' && posts.value) {
    const data = posts.value;
    const total = data.pagination?.total || data.total || data.data?.length || 0;
    setEl('stat-posts', formatNumber(total));

    // Populate content library in Preview Engine
    if (data.data && data.data.length > 0) {
      populateContentLibrary(data.data);
    }
  }

  // Update top spenders in analytics
  if (topSpenders.status === 'fulfilled' && topSpenders.value) {
    const data = topSpenders.value.data || [];
    if (data.length > 0) {
      populateTopSpenders(data);
    }
  }

  // Update tracking links
  if (trackingLinks.status === 'fulfilled' && trackingLinks.value) {
    const data = trackingLinks.value.data || [];
    if (data.length > 0) {
      populateTrackingLinks(data);
    }
  }

  // Populate media in preview engine
  if (media.status === 'fulfilled' && media.value) {
    const data = media.value.data || [];
    if (data.length > 0) {
      populateMediaLibrary(data);
    }
  }
}

function populateContentLibrary(posts) {
  const grid = document.querySelector('#page-preview-engine .grid.grid-cols-2');
  if (!grid || !posts.length) return;

  const colors = [
    'from-purple-300 to-pink-300', 'from-blue-300 to-cyan-300',
    'from-amber-300 to-orange-300', 'from-emerald-300 to-teal-300',
    'from-rose-300 to-pink-300', 'from-violet-300 to-purple-300'
  ];

  grid.innerHTML = posts.slice(0, 12).map((post, i) => {
    const color = colors[i % colors.length];
    const hasMedia = post.mediaCount > 0 || post.media?.length > 0;
    const type = post.type || (hasMedia ? 'media' : 'text');
    const icon = type === 'video' ? 'fa-video' : 'fa-image';
    const title = post.text?.substring(0, 30) || `Post ${i + 1}`;
    const likes = post.likesCount || post.likes || 0;

    return `
      <div class="preview-item">
        <div class="preview-thumb bg-gradient-to-br ${color}">
          <div class="preview-overlay">
            <button class="btn-sm"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Generate</button>
          </div>
          <span class="preview-type"><i class="fa-solid ${icon}"></i></span>
        </div>
        <p class="text-xs mt-2 font-medium truncate">${title}</p>
        <p class="text-xs text-surface-500"><i class="fa-solid fa-heart mr-1"></i>${likes} likes</p>
      </div>
    `;
  }).join('');
}

function populateTopSpenders(spenders) {
  // Could extend analytics section with real top spender data
  console.log('Top spenders loaded:', spenders.length);
}

function populateTrackingLinks(links) {
  // Could extend analytics with real tracking link conversion data
  console.log('Tracking links loaded:', links.length);
}

function populateMediaLibrary(media) {
  // Could replace placeholder content in preview engine
  console.log('Media library loaded:', media.length);
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', initFanvue);

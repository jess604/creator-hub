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

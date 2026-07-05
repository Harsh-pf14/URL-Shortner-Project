// NexLink - Admin Analytics page logic
(function () {
  let trendChartInstance = null;

  async function requireAuth() {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (!res.ok) {
        window.location.href = '/admin/login';
        return null;
      }
      const data = await res.json();
      return data.user;
    } catch (err) {
      window.location.href = '/admin/login';
      return null;
    }
  }

  function renderAdminChip(user) {
    if (!user) return;
    document.getElementById('userAvatar').textContent = (user.name || user.email || 'A').trim().charAt(0).toUpperCase();
    document.getElementById('userNameLabel').textContent = user.name || user.email;
  }

  function renderTrendChart(trend) {
    const ctx = document.getElementById('trendChart').getContext('2d');

    const labels = trend.map((t) =>
      new Date(t.day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    );
    const values = trend.map((t) => t.clicks);

    if (trendChartInstance) {
      trendChartInstance.destroy();
    }

    trendChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels.length ? labels : ['No data yet'],
        datasets: [
          {
            label: 'Clicks',
            data: values.length ? values : [0],
            borderColor: '#2952e3',
            backgroundColor: 'rgba(41, 82, 227, 0.08)',
            pointBackgroundColor: '#14b8a6',
            pointBorderColor: '#14b8a6',
            tension: 0.35,
            fill: true,
            borderWidth: 2.5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0, color: '#5b6472' }, grid: { color: '#e7e9f0' } },
          x: { ticks: { color: '#5b6472' }, grid: { display: false } }
        }
      }
    });
  }

  async function loadTrend() {
    try {
      const res = await fetch('/api/analytics/trend?days=14', { credentials: 'same-origin' });
      if (!res.ok) return;
      const { data } = await res.json();
      renderTrendChart(data);
    } catch (err) {
      renderTrendChart([]);
    }
  }

  async function loadCacheStats() {
    try {
      const res = await fetch('/api/url/cache-stats', { credentials: 'same-origin' });
      if (!res.ok) return;
      const { data } = await res.json();
      document.getElementById('cacheCapacity').textContent = data.capacity;
      document.getElementById('cacheSize').textContent = data.currentSize;
      document.getElementById('cacheHits').textContent = data.hits;
      document.getElementById('cacheMisses').textContent = data.misses;
      document.getElementById('cacheHitRate').textContent = data.hitRate;
      document.getElementById('cacheEvictions').textContent = data.evictions;
    } catch (err) {
      // leave placeholders
    }
  }

  document.getElementById('logoutBtn').addEventListener('click', async function () {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.href = '/admin/login';
  });

  (async function init() {
    const user = await requireAuth();
    if (!user) return;
    renderAdminChip(user);
    await Promise.all([loadTrend(), loadCacheStats()]);
  })();
})();

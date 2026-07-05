// NexLink - Admin dashboard logic
(function () {
  const tableBody = document.getElementById('urlTableBody');
  const emptyState = document.getElementById('emptyState');
  const searchInput = document.getElementById('searchInput');
  const sortBySelect = document.getElementById('sortBySelect');
  const sortDirSelect = document.getElementById('sortDirSelect');
  const showDeletedToggle = document.getElementById('showDeletedToggle');

  let searchDebounce = null;

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : str;
    return div.innerHTML;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
      ' · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function statusPill(status) {
    const labels = { active: 'Active', expired: 'Expired', deleted: 'Deleted' };
    return `<span class="nx-a-pill ${status}">${labels[status] || status}</span>`;
  }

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

  async function loadOverview() {
    try {
      const res = await fetch('/api/analytics/overview', { credentials: 'same-origin' });
      if (!res.ok) return;
      const { data } = await res.json();
      document.getElementById('statTotalUrls').textContent = data.total_urls ?? 0;
      document.getElementById('statActiveUrls').textContent = data.active_urls ?? 0;
      document.getElementById('statExpiredUrls').textContent = data.expired_urls ?? 0;
      document.getElementById('statTotalClicks').textContent = data.total_clicks ?? 0;
    } catch (err) {
      // Non-critical — leave placeholders
    }
  }

  function buildQuery() {
    const params = new URLSearchParams();
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    params.set('sortBy', sortBySelect.value);
    params.set('sortDir', sortDirSelect.value);
    if (showDeletedToggle.checked) params.set('includeDeleted', 'true');
    return params.toString();
  }

  async function loadUrls() {
    try {
      const res = await fetch(`/api/url/list?${buildQuery()}`, { credentials: 'same-origin' });
      const data = await res.json();
      renderTable(data.data || []);
    } catch (err) {
      tableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4" style="color:var(--a-ink-soft)">Failed to load URLs. Please refresh the page.</td></tr>`;
    }
  }

  function renderTable(urls) {
    if (urls.length === 0) {
      tableBody.innerHTML = '';
      emptyState.classList.remove('d-none');
      return;
    }
    emptyState.classList.add('d-none');

    tableBody.innerHTML = urls
      .map(
        (url) => `
        <tr data-id="${url.id}">
          <td>
    <a href="/${escapeHtml(url.shortCode)}"
       target="_blank"
       rel="noopener noreferrer"
       class="nx-a-code">
        ${escapeHtml(url.shortCode)}
    </a>
</td>
          <td><span class="nx-a-original" title="${escapeHtml(url.originalUrl)}">${escapeHtml(url.originalUrl)}</span></td>
          <td>${url.clickCount}</td>
          <td class="small" style="color:var(--a-ink-soft)">${formatDate(url.createdAt)}</td>
          <td class="small" style="color:var(--a-ink-soft)">${formatDate(url.lastAccessedAt)}</td>
          <td class="small" style="color:var(--a-ink-soft)">${formatDate(url.expiresAt)}</td>
          <td>${statusPill(url.status)}</td>
          <td class="text-end">
            <div class="d-flex gap-2 justify-content-end">
              <button class="nx-a-icon-btn" title="View details" data-action="details" data-id="${url.id}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button class="nx-a-icon-btn" title="Copy link" data-action="copy" data-url="${escapeHtml(url.shortUrl)}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/></svg>
              </button>
              <button class="nx-a-icon-btn danger" title="Delete" data-action="delete" data-id="${url.id}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg>
              </button>
            </div>
          </td>
        </tr>`
      )
      .join('');
  }

  tableBody.addEventListener('click', async function (e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(btn.dataset.url);
        const original = btn.innerHTML;
        btn.innerHTML = '✓';
        setTimeout(() => { btn.innerHTML = original; }, 1200);
      } catch (err) {
        alert('Could not copy the link automatically. Copy it manually: ' + btn.dataset.url);
      }
    }

    if (action === 'details') {
      await openDetails(btn.dataset.id);
    }

    if (action === 'delete') {
      if (!confirm('Delete this short link? This cannot be undone.')) return;
      try {
        const res = await fetch(`/api/url/${btn.dataset.id}`, {
          method: 'DELETE',
          credentials: 'same-origin'
        });
        if (res.ok) {
          loadUrls();
          loadOverview();
        } else {
          const data = await res.json();
          alert(data.message || 'Could not delete this link.');
        }
      } catch (err) {
        alert('Network error while deleting the link.');
      }
    }
  });

  async function openDetails(id) {
    try {
      const [analyticsRes, listRes] = await Promise.all([
        fetch(`/api/analytics/${id}`, { credentials: 'same-origin' }),
        fetch(`/api/url/list?${buildQuery()}`, { credentials: 'same-origin' })
      ]);
      const analyticsData = await analyticsRes.json();
      const listData = await listRes.json();
      const fullUrl = (listData.data || []).find((u) => String(u.id) === String(id));

      if (!analyticsRes.ok || !fullUrl) {
        alert('Could not load details for this link.');
        return;
      }

      document.getElementById('detailsQr').src = fullUrl.qrCode;
      document.getElementById('detailsShortUrl').textContent = fullUrl.shortUrl;
      document.getElementById('detailsOriginalUrl').textContent = fullUrl.originalUrl;
      document.getElementById('detailsClicks').textContent = analyticsData.data.url.clickCount;
      document.getElementById('detailsLastAccessed').textContent = formatDate(analyticsData.data.url.lastAccessedAt);
      document.getElementById('detailsCreated').textContent = formatDate(analyticsData.data.url.createdAt);

      new bootstrap.Modal(document.getElementById('detailsModal')).show();
    } catch (err) {
      alert('Network error while loading details.');
    }
  }

  searchInput.addEventListener('input', function () {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(loadUrls, 300);
  });
  sortBySelect.addEventListener('change', loadUrls);
  sortDirSelect.addEventListener('change', loadUrls);
  showDeletedToggle.addEventListener('change', loadUrls);

  // ---------------- Create URL form ----------------
  const createForm = document.getElementById('createUrlForm');
  const createErrorAlert = document.getElementById('createUrlErrorAlert');

  createForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    createErrorAlert.classList.remove('show');

    const originalUrl = document.getElementById('createUrlOriginal').value.trim();
    const customAlias = document.getElementById('createUrlAlias').value.trim();
    const expiresAt = document.getElementById('createUrlExpiry').value;

    const submitBtn = document.getElementById('createUrlSubmitBtn');
    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Creating…';

    try {
      const res = await fetch('/api/url/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          originalUrl,
          customAlias: customAlias || undefined,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined
        })
      });
      const data = await res.json();

      if (!res.ok) {
        createErrorAlert.textContent = data.message || 'Could not create the short link.';
        createErrorAlert.classList.add('show');
        return;
      }

      createForm.reset();
      bootstrap.Modal.getInstance(document.getElementById('createUrlModal')).hide();
      await loadUrls();
      await loadOverview();
    } catch (err) {
      createErrorAlert.textContent = 'Network error. Please try again.';
      createErrorAlert.classList.add('show');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });

  // ---------------- Logout ----------------
  document.getElementById('logoutBtn').addEventListener('click', async function () {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.href = '/admin/login';
  });

  // ---------------- "New Short URL" sidebar link opens the modal ----------------
  function checkAutoOpenModal() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') {
      new bootstrap.Modal(document.getElementById('createUrlModal')).show();
      history.replaceState(null, '', '/admin');
    }
  }

  // ---------------- Init ----------------
  (async function init() {
    const user = await requireAuth();
    if (!user) return;
    renderAdminChip(user);
    await Promise.all([loadUrls(), loadOverview()]);
    checkAutoOpenModal();
  })();
})();

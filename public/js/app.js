// NexLink - Landing page interactions (public, no account required)
(function () {
  const form = document.getElementById('heroShortenForm');
  if (!form) return;

  const urlInput = document.getElementById('heroUrlInput');
  const aliasInput = document.getElementById('heroAliasInput');
  const expiryInput = document.getElementById('heroExpiryInput');
  const btn = document.getElementById('heroShortenBtn');
  const errorAlert = document.getElementById('heroErrorAlert');

  const resultCard = document.getElementById('heroResultCard');
  const resultShortUrl = document.getElementById('heroResultShortUrl');
  const resultOriginalUrl = document.getElementById('heroResultOriginalUrl');
  const resultQr = document.getElementById('heroResultQr');
  const copyBtn = document.getElementById('heroCopyBtn');

  function showError(message) {
    errorAlert.textContent = message;
    errorAlert.classList.add('show');
  }

  function hideError() {
    errorAlert.classList.remove('show');
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideError();
    resultCard.classList.remove('show');

    const originalUrl = urlInput.value.trim();
    if (!originalUrl) return;

    btn.disabled = true;
    const originalText = btn.textContent;
    btn.innerHTML = '<span class="nx-spinner" style="border-top-color:#fff;border-color:rgba(255,255,255,0.35);"></span> Generating…';

    try {
      const res = await fetch('/api/url/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          originalUrl,
          customAlias: aliasInput.value.trim() || undefined,
          expiresAt: expiryInput.value ? new Date(expiryInput.value).toISOString() : undefined
        })
      });
      const data = await res.json();

      if (!res.ok) {
        showError(data.message || 'Something went wrong. Please try again.');
        return;
      }

      resultShortUrl.textContent = data.data.shortUrl;
      resultOriginalUrl.textContent = data.data.originalUrl;
      resultQr.src = data.data.qrCode;
      copyBtn.dataset.url = data.data.shortUrl;
      resultCard.classList.add('show');

      form.reset();
    } catch (err) {
      showError('Network error. Please check your connection and try again.');
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  });

  copyBtn.addEventListener('click', async function () {
    const url = copyBtn.dataset.url;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      const original = copyBtn.textContent;
      copyBtn.textContent = 'Copied!';
      setTimeout(() => { copyBtn.textContent = original; }, 1500);
    } catch (err) {
      alert('Could not copy automatically. Copy it manually: ' + url);
    }
  });
})();

// NexLink - Admin login page
(function () {
  function showError(el, message) {
    el.textContent = message;
    el.classList.add('show');
  }
  function hideError(el) {
    el.classList.remove('show');
  }
  function showFieldError(el) {
    el.style.display = 'block';
  }
  function hideFieldError(el) {
    el.style.display = 'none';
  }
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  const emailInput = document.getElementById('loginEmail');
  const passwordInput = document.getElementById('loginPassword');
  const emailError = document.getElementById('loginEmailError');
  const passwordError = document.getElementById('loginPasswordError');
  const errorAlert = document.getElementById('loginErrorAlert');
  const btn = document.getElementById('loginBtn');
  const btnText = document.getElementById('loginBtnText');

  // If already logged in as admin, skip straight to the dashboard.
  (async function redirectIfAuthenticated() {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (res.ok) {
        window.location.href = '/admin';
      }
    } catch (err) {
      // Not authenticated — stay on the login page.
    }
  })();

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideError(errorAlert);
    hideFieldError(emailError);
    hideFieldError(passwordError);

    let valid = true;
    if (!isValidEmail(emailInput.value.trim())) {
      showFieldError(emailError);
      valid = false;
    }
    if (!passwordInput.value) {
      showFieldError(passwordError);
      valid = false;
    }
    if (!valid) return;

    btn.disabled = true;
    btnText.innerHTML = '<span class="nx-spinner"></span> Logging in…';

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: emailInput.value.trim(),
          password: passwordInput.value
        })
      });
      const data = await res.json();

      if (!res.ok) {
        showError(errorAlert, data.message || 'Login failed. Please try again.');
        return;
      }

      window.location.href = '/admin';
    } catch (err) {
      showError(errorAlert, 'Network error. Please check your connection and try again.');
    } finally {
      btn.disabled = false;
      btnText.textContent = 'Log in';
    }
  });
})();

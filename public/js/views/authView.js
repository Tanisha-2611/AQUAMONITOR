/**
 * Authentication View Controller
 */

const AuthView = {
  init() {
    const form = document.getElementById('login-form');
    if (form) {
      form.addEventListener('submit', (e) => this.handleLogin(e));
    }

    const demoAdminBtn = document.getElementById('demo-admin-btn');
    if (demoAdminBtn) {
      demoAdminBtn.addEventListener('click', () => this.handleDemoLogin('admin'));
    }

    const demoOperatorBtn = document.getElementById('demo-operator-btn');
    if (demoOperatorBtn) {
      demoOperatorBtn.addEventListener('click', () => this.handleDemoLogin('operator'));
    }
  },

  async handleLogin(e) {
    e.preventDefault();
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');
    const errorEl = document.getElementById('login-error');
    const submitBtn = document.getElementById('login-submit-btn');

    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    if (!username || !password) {
      if (errorEl) errorEl.textContent = 'Please enter both username and password.';
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Authenticating...';
      if (errorEl) errorEl.textContent = '';

      const res = await API.auth.login(username, password);
      this.onLoginSuccess(res);
    } catch (err) {
      if (errorEl) errorEl.textContent = err.message || 'Invalid username or password.';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  },

  async handleDemoLogin(role) {
    const errorEl = document.getElementById('login-error');
    try {
      if (errorEl) errorEl.textContent = '';
      const res = await API.auth.demoLogin(role);
      this.onLoginSuccess(res);
    } catch (err) {
      if (errorEl) errorEl.textContent = err.message || 'Demo login failed.';
    }
  },

  onLoginSuccess(res) {
    localStorage.setItem('aquamonitor_token', res.token);
    localStorage.setItem('aquamonitor_user', JSON.stringify(res.user));
    window.app.showToast(`Welcome back, ${res.user.full_name || res.user.username}!`, 'success');
    window.app.checkAuthAndRender();
  }
};

window.AuthView = AuthView;

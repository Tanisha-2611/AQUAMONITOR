/**
 * AquaMonitor Main Application Controller & Router
 */

class AquaMonitorApp {
  constructor() {
    this.currentUser = null;
    this.currentView = 'dashboard';
  }

  init() {
    // Initialize date in header
    this.updateHeaderDate();

    // Setup navigation listeners
    document.querySelectorAll('[data-nav]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = link.getAttribute('data-nav');
        this.navigateTo(targetView);
      });
    });

    // Mobile sidebar toggle & backdrop
    const menuBtn = document.getElementById('menu-toggle-btn');
    const sidebar = document.getElementById('app-sidebar');
    const closeSidebarBtn = document.getElementById('close-sidebar-btn');
    const backdrop = document.getElementById('sidebar-backdrop');

    if (menuBtn && sidebar) {
      menuBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        if (backdrop) backdrop.classList.toggle('active', sidebar.classList.contains('open'));
      });
    }

    if (closeSidebarBtn && sidebar) {
      closeSidebarBtn.addEventListener('click', () => {
        sidebar.classList.remove('open');
        if (backdrop) backdrop.classList.remove('active');
      });
    }

    if (backdrop && sidebar) {
      backdrop.addEventListener('click', () => {
        sidebar.classList.remove('open');
        backdrop.classList.remove('active');
      });
    }

    // Logout button listeners
    document.querySelectorAll('[data-action="logout"]').forEach(btn => {
      btn.addEventListener('click', () => this.handleLogout());
    });

    // Initialize all view modules
    if (window.AuthView) window.AuthView.init();
    if (window.DashboardView) window.DashboardView.init();
    if (window.SamplesView) window.SamplesView.init();
    if (window.AddSampleView) window.AddSampleView.init();
    if (window.AnalyticsView) window.AnalyticsView.init();
    if (window.AlertsView) window.AlertsView.init();
    if (window.SettingsView) window.SettingsView.init();

    // Check Auth and render initial state
    this.checkAuthAndRender();

    // Handle hash change
    window.addEventListener('hashchange', () => {
      const hash = window.location.hash.replace('#', '') || 'dashboard';
      if (this.currentUser) {
        this.navigateTo(hash, false);
      }
    });
  }

  updateHeaderDate() {
    const dateEl = document.getElementById('header-current-date');
    if (!dateEl) return;
    const now = new Date();
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    dateEl.textContent = now.toLocaleDateString('en-GB', options);
  }

  checkAuthAndRender() {
    const storedUser = localStorage.getItem('aquamonitor_user');
    const authViewEl = document.getElementById('auth-layout');
    const mainAppEl = document.getElementById('main-app');

    if (storedUser) {
      try {
        this.currentUser = JSON.parse(storedUser);
        if (authViewEl) authViewEl.style.display = 'none';
        if (mainAppEl) mainAppEl.style.display = 'flex';

        this.renderUserProfile();
        
        const initialView = window.location.hash.replace('#', '') || 'dashboard';
        this.navigateTo(initialView);
      } catch (e) {
        this.handleLogout();
      }
    } else {
      this.currentUser = null;
      if (authViewEl) authViewEl.style.display = 'flex';
      if (mainAppEl) mainAppEl.style.display = 'none';
    }
  }

  renderUserProfile() {
    if (!this.currentUser) return;
    const nameEl = document.getElementById('header-user-name');
    const roleEl = document.getElementById('header-user-role');
    const avatarEl = document.getElementById('header-user-avatar');

    if (nameEl) nameEl.textContent = this.currentUser.full_name || this.currentUser.username;
    if (roleEl) roleEl.textContent = this.currentUser.role.toUpperCase();
    if (avatarEl) {
      const initial = (this.currentUser.full_name || this.currentUser.username || 'U')[0].toUpperCase();
      avatarEl.textContent = initial;
    }
  }

  navigateTo(viewName, updateHash = true) {
    if (!this.currentUser) return;

    // Validate viewName
    const validViews = ['dashboard', 'samples', 'analytics', 'alerts', 'settings'];
    const target = validViews.includes(viewName) ? viewName : 'dashboard';
    this.currentView = target;

    if (updateHash) {
      window.location.hash = target;
    }

    // Update active nav links
    document.querySelectorAll('[data-nav]').forEach(link => {
      if (link.getAttribute('data-nav') === target) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Hide all view sections and show target view
    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.remove('active');
    });

    const targetSection = document.getElementById(`${target}-view`);
    if (targetSection) {
      targetSection.classList.add('active');
    }

    // Close mobile sidebar and backdrop if open
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('active');

    // Trigger data load on target view
    switch (target) {
      case 'dashboard':
        if (window.DashboardView) window.DashboardView.load();
        break;
      case 'samples':
        if (window.SamplesView) window.SamplesView.load();
        break;
      case 'analytics':
        if (window.AnalyticsView) window.AnalyticsView.load();
        break;
      case 'alerts':
        if (window.AlertsView) window.AlertsView.load();
        break;
      case 'settings':
        if (window.SettingsView) window.SettingsView.load();
        break;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  updateAlertBadge(activeCount = 0) {
    const badge = document.getElementById('nav-alerts-badge');
    if (!badge) return;

    if (activeCount > 0) {
      badge.textContent = activeCount;
      badge.className = 'badge badge-poor nav-badge';
      badge.style.display = 'inline-flex';
    } else {
      badge.style.display = 'none';
    }
  }

  showToast(message, type = 'info', duration = 3500) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let iconSvg = '';
    if (type === 'success') {
      iconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>';
    } else if (type === 'error') {
      iconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
    } else {
      iconSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00d2ff" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    }

    toast.innerHTML = `
      ${iconSvg}
      <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  handleLogout() {
    localStorage.removeItem('aquamonitor_token');
    localStorage.removeItem('aquamonitor_user');
    this.currentUser = null;
    this.checkAuthAndRender();
    this.showToast('You have been logged out.', 'info');
  }
}

window.app = new AquaMonitorApp();
document.addEventListener('DOMContentLoaded', () => {
  window.app.init();
});

import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/print.css';

import { icon } from './components/icons.js';
import { closeModal, confirmDialog } from './components/modal.js';
import { showToast } from './components/toast.js';
import { canAccessView, isAdmin, ROLE_CONFIG, VIEW_TITLES } from './core/rbac.js';
import {
  getActiveView,
  getCurrentUser,
  initStore,
  resetDemoData,
  setActiveView,
  setCurrentUser,
} from './core/store.js';
import { escapeHtml } from './core/utils.js';

import { renderAuthScreen } from './views/auth.js';
import { renderBillingView } from './views/billing.js';
import { renderCustomersView } from './views/customers.js';
import { renderDashboardView } from './views/dashboard.js';
import { renderMechanicsView } from './views/mechanics.js';
import { renderPortalView } from './views/portal.js';
import { renderReportsView } from './views/reports.js';
import { openServiceDetailModal, renderServicesView } from './views/services.js';
import { renderUsersView } from './views/users.js';
import { renderVehiclesView } from './views/vehicles.js';

const appRoot = document.getElementById('appRoot');

function renderActiveView() {
  const user = getCurrentUser();
  const viewHost = document.getElementById('viewHost');
  if (!user || !viewHost) return;

  let viewId = getActiveView();
  if (!canAccessView(user, viewId)) {
    viewId = ROLE_CONFIG[user.role].defaultView;
    setActiveView(viewId);
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.getAttribute('data-view') === viewId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-current', active ? 'page' : 'false');
  });

  const heading = document.getElementById('topbarHeading');
  if (heading) heading.textContent = VIEW_TITLES[viewId] || 'AUTORA';

  switch (viewId) {
    case 'dashboard':
      renderDashboardView(viewHost, {
        onNavigate: navigateTo,
        onOpenService: (sid) => openServiceDetailModal(sid, renderActiveView),
      });
      break;
    case 'servis':
      renderServicesView(viewHost);
      break;
    case 'pelanggan':
      renderCustomersView(viewHost);
      break;
    case 'kendaraan':
      renderVehiclesView(viewHost);
      break;
    case 'mekanik':
      renderMechanicsView(viewHost);
      break;
    case 'laporan':
      renderReportsView(viewHost);
      break;
    case 'pengguna':
      renderUsersView(viewHost);
      break;
    case 'portal':
      renderPortalView(viewHost);
      break;
    case 'tagihan':
      renderBillingView(viewHost);
      break;
    default:
      break;
  }
}

function navigateTo(viewId) {
  const user = getCurrentUser();
  if (!user) return;
  const target = canAccessView(user, viewId)
    ? viewId
    : ROLE_CONFIG[user.role].defaultView;
  setActiveView(target);
  renderActiveView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderWorkspaceShell() {
  const user = getCurrentUser();
  if (!user || !appRoot) return;

  const cfg = ROLE_CONFIG[user.role];
  const initialView = canAccessView(user, getActiveView())
    ? getActiveView()
    : cfg.defaultView;
  setActiveView(initialView);

  appRoot.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-top-row">
          <div class="sidebar-brand">
            <div class="sidebar-mark">${icon('brand')}</div>
            <div>
              <div class="sidebar-title">AUTORA</div>
              <div class="sidebar-sub">Sistem Bengkel</div>
            </div>
          </div>
        </div>

        <div class="sidebar-profile">
          <div class="sidebar-profile-name truncate">${escapeHtml(user.nama)}</div>
          <div class="sidebar-profile-meta">
            <span class="mono">@${escapeHtml(user.username)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(cfg.label)}</span>
          </div>
        </div>

        <nav class="sidebar-nav" id="sidebarNav" aria-label="Navigasi Utama">
          ${cfg.menus
            .map(
              (m) => `
            <button
              type="button"
              class="nav-item ${m.id === initialView ? 'active' : ''}"
              data-view="${escapeHtml(m.id)}"
            >
              ${icon(m.icon)}
              <span>${escapeHtml(m.label)}</span>
            </button>
          `
            )
            .join('')}
        </nav>

        <div class="sidebar-capabilities">
          <div class="sidebar-capabilities-title">Hak Akses ${escapeHtml(cfg.label)}</div>
          <ul>
            ${cfg.capabilities.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-title-group">
            <span class="topbar-breadcrumb">${escapeHtml(cfg.eyebrow)}</span>
            <span class="topbar-sep" aria-hidden="true">/</span>
            <h1 class="topbar-heading" id="topbarHeading">${escapeHtml(VIEW_TITLES[initialView] || 'AUTORA')}</h1>
          </div>
          <div class="topbar-actions">
            ${
              isAdmin(user)
                ? `<button type="button" class="btn btn-sm btn-secondary" id="resetDemoBtn">
                    ${icon('refresh')} Reset Demo
                  </button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-danger" id="logoutBtn">
              ${icon('logout')} Keluar
            </button>
          </div>
        </header>

        <main class="workspace-content">
          <div class="role-banner">
            <div>${cfg.notice}</div>
            <div class="muted mono" style="font-size: 0.75rem;">
              ${escapeHtml(user.nama)} · @${escapeHtml(user.username)}
            </div>
          </div>

          <div id="viewHost"></div>
        </main>
      </div>
    </div>
  `;

  document.getElementById('sidebarNav')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-view]');
    if (btn) {
      navigateTo(btn.getAttribute('data-view'));
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    closeModal();
    setCurrentUser(null);
    showToast('Anda telah keluar dari sistem.');
    renderApp();
  });

  document.getElementById('resetDemoBtn')?.addEventListener('click', async () => {
    if (!isAdmin(getCurrentUser())) return;
    const ok = await confirmDialog({
      title: 'Reset Data Demo',
      message: 'Semua data transaksi, kendaraan, pelanggan, dan akun tambahan akan dikembalikan ke data awal demo. Lanjutkan?',
      confirmLabel: 'Reset Data',
    });
    if (!ok) return;
    await resetDemoData();
    setActiveView('dashboard');
    renderWorkspaceShell();
    showToast('Data sistem berhasil direset ke awal demo.');
  });

  renderActiveView();
}

function renderApp() {
  if (!appRoot) return;
  const user = getCurrentUser();
  if (!user) {
    renderAuthScreen(appRoot, {
      onAuthenticated: (authenticatedUser) => {
        setActiveView(ROLE_CONFIG[authenticatedUser.role].defaultView);
        renderWorkspaceShell();
      },
    });
  } else {
    renderWorkspaceShell();
  }
}

(async function bootstrap() {
  await initStore();
  renderApp();
})();

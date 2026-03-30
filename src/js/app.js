// ─── Cashew Desktop - Main App ───

const appState = {
  currentPage: 'home',
  selectedWalletId: null,
};

window.appState = appState;

// ─── Navigation / Router ───
async function navigateTo(page) {
  appState.currentPage = page;

  // Update sidebar active state
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });

  // Scroll to top
  const mainContent = $('#main-content');
  if (mainContent) mainContent.scrollTop = 0;

  // Destroy any outstanding chart instances
  if (typeof destroyStatsCharts === 'function') destroyStatsCharts();

  // Route to page renderer
  switch (page) {
    case 'home':        await renderHomePage(); break;
    case 'transactions': await renderTransactionsPage(); break;
    case 'budgets':     await renderBudgetsPage(); break;
    case 'goals':       await renderGoalsPage(); break;
    case 'wallets':     await renderWalletsPage(); break;
    case 'categories':  await renderCategoriesPage(); break;
    case 'statistics':  await renderStatisticsPage(); break;
    case 'settings':    await renderSettingsPage(); break;
    default:            await renderHomePage(); break;
  }
}

function refreshCurrentPage() {
  navigateTo(appState.currentPage);
}

// ─── Initialization ───
document.addEventListener('DOMContentLoaded', async () => {
  // Load and apply theme
  try {
    const settings = await window.cashew.settings.getAll();
    if (settings.theme) applyTheme(settings.theme);
    if (settings.accentColor) {
      document.documentElement.style.setProperty('--accent-color', settings.accentColor);
    }
  } catch (e) {
    console.warn('Failed to load settings:', e);
  }

  // Listen for system theme changes
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', async () => {
    try {
      const settings = await window.cashew.settings.getAll();
      if (!settings.theme || settings.theme === 'system') applyTheme('system');
    } catch (_) {}
  });

  // Sidebar navigation
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      if (page) navigateTo(page);
    });
  });

  // Window controls
  const minimizeBtn = document.getElementById('titlebar-minimize');
  const maximizeBtn = document.getElementById('titlebar-maximize');
  const closeBtn = document.getElementById('titlebar-close');

  if (minimizeBtn) minimizeBtn.addEventListener('click', () => window.cashew.window.minimize());
  if (maximizeBtn) maximizeBtn.addEventListener('click', () => window.cashew.window.maximize());
  if (closeBtn) closeBtn.addEventListener('click', () => window.cashew.window.close());

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Ctrl+N — new transaction
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      showTransactionModal();
    }
    // Escape — close modal
    if (e.key === 'Escape') closeModal();

    // Number keys for navigation
    if (e.altKey) {
      const pageMap = { '1': 'home', '2': 'transactions', '3': 'budgets', '4': 'goals', '5': 'wallets', '6': 'categories', '7': 'statistics', '8': 'settings' };
      if (pageMap[e.key]) { e.preventDefault(); navigateTo(pageMap[e.key]); }
    }
  });

  // Click outside modal to close
  const overlay = $('#modal-overlay');
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }

  // Navigate to home
  await navigateTo('home');
});

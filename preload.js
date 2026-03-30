const { contextBridge, ipcRenderer } = require('electron');

function normalizeStatsArgs(walletOrFilters, start, end, isIncome) {
  if (walletOrFilters && typeof walletOrFilters === 'object' && !Array.isArray(walletOrFilters)) {
    return {
      walletId: walletOrFilters.wallet_id || walletOrFilters.walletId || null,
      startDate: walletOrFilters.start_date || walletOrFilters.startDate || start || null,
      endDate: walletOrFilters.end_date || walletOrFilters.endDate || end || null,
      isIncome: walletOrFilters.is_income ?? walletOrFilters.isIncome ?? isIncome,
    };
  }

  return {
    walletId: walletOrFilters || null,
    startDate: start || null,
    endDate: end || null,
    isIncome,
  };
}

function normalizeMonthlyArgs(walletOrFilters, year) {
  if (walletOrFilters && typeof walletOrFilters === 'object' && !Array.isArray(walletOrFilters)) {
    return {
      walletId: walletOrFilters.wallet_id || walletOrFilters.walletId || null,
      year: walletOrFilters.year || year || new Date().getFullYear(),
    };
  }

  return {
    walletId: walletOrFilters || null,
    year: year || new Date().getFullYear(),
  };
}

contextBridge.exposeInMainWorld('cashew', {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),
  },

  // Wallets
  wallets: {
    getAll: () => ipcRenderer.invoke('wallets:getAll'),
    getDefault: () => ipcRenderer.invoke('wallets:getDefault'),
    create: (w) => ipcRenderer.invoke('wallets:create', w),
    update: (w) => ipcRenderer.invoke('wallets:update', w),
    delete: (id) => ipcRenderer.invoke('wallets:delete', id),
  },

  // Categories
  categories: {
    getAll: () => ipcRenderer.invoke('categories:getAll'),
    create: (c) => ipcRenderer.invoke('categories:create', c),
    update: (c) => ipcRenderer.invoke('categories:update', c),
    delete: (id) => ipcRenderer.invoke('categories:delete', id),
  },

  // Transactions
  transactions: {
    getAll: (filters) => ipcRenderer.invoke('transactions:getAll', filters),
    create: (t) => ipcRenderer.invoke('transactions:create', t),
    update: (t) => ipcRenderer.invoke('transactions:update', t),
    delete: (id) => ipcRenderer.invoke('transactions:delete', id),
    deleteMultiple: (ids) => ipcRenderer.invoke('transactions:deleteMultiple', ids),
  },

  // Budgets
  budgets: {
    getAll: () => ipcRenderer.invoke('budgets:getAll'),
    create: (b) => ipcRenderer.invoke('budgets:create', b),
    update: (b) => ipcRenderer.invoke('budgets:update', b),
    delete: (id) => ipcRenderer.invoke('budgets:delete', id),
    getSpent: (id) => ipcRenderer.invoke('budgets:getSpent', id),
  },

  // Goals
  goals: {
    getAll: () => ipcRenderer.invoke('goals:getAll'),
    create: (g) => ipcRenderer.invoke('goals:create', g),
    update: (g) => ipcRenderer.invoke('goals:update', g),
    delete: (id) => ipcRenderer.invoke('goals:delete', id),
    getProgress: (id) => ipcRenderer.invoke('goals:getProgress', id),
    addTransaction: (goalId, txnId) => ipcRenderer.invoke('goals:addTransaction', goalId, txnId),
  },

  // Statistics
  stats: {
    summary: (walletId, start, end) => {
      const args = normalizeStatsArgs(walletId, start, end);
      return ipcRenderer.invoke('stats:summary', args.walletId, args.startDate, args.endDate);
    },
    byCategory: (walletId, start, end, isIncome) => {
      const args = normalizeStatsArgs(walletId, start, end, isIncome);
      return ipcRenderer.invoke('stats:byCategory', args.walletId, args.startDate, args.endDate, args.isIncome);
    },
    daily: (walletId, start, end) => {
      const args = normalizeStatsArgs(walletId, start, end);
      return ipcRenderer.invoke('stats:daily', args.walletId, args.startDate, args.endDate);
    },
    monthly: (walletId, year) => {
      const args = normalizeMonthlyArgs(walletId, year);
      return ipcRenderer.invoke('stats:monthly', args.walletId, args.year);
    },
  },

  // Titles (autocomplete)
  titles: {
    search: (q) => ipcRenderer.invoke('titles:search', q),
  },

  // Settings
  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, val) => ipcRenderer.invoke('settings:set', key, val),
    getAll: () => ipcRenderer.invoke('settings:getAll'),
  },

  // CSV
  csv: {
    export: () => ipcRenderer.invoke('csv:export'),
    import: () => ipcRenderer.invoke('csv:import'),
  },

  // Backup
  backup: {
    create: () => ipcRenderer.invoke('backup:export'),
    restore: () => ipcRenderer.invoke('backup:import'),
    export: () => ipcRenderer.invoke('backup:export'),
    import: () => ipcRenderer.invoke('backup:import'),
  },

  // Theme
  theme: {
    get: () => ipcRenderer.invoke('theme:get'),
  }
});

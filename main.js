const { app, BrowserWindow, ipcMain, dialog, nativeTheme, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let db;

function getDBPath() {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'cashew.db');
}

function initDatabase() {
  const Database = require('better-sqlite3');
  const dbPath = getDBPath();
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS wallets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      currency TEXT DEFAULT 'USD',
      icon TEXT DEFAULT 'wallet',
      color TEXT DEFAULT '#4CAF50',
      balance REAL DEFAULT 0,
      is_default INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT DEFAULT 'tag',
      color TEXT DEFAULT '#2196F3',
      type TEXT DEFAULT 'expense',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      type TEXT DEFAULT 'expense',
      category_id TEXT,
      wallet_id TEXT,
      date TEXT NOT NULL DEFAULT (date('now')),
      note TEXT DEFAULT '',
      is_income INTEGER DEFAULT 0,
      transaction_type TEXT DEFAULT 'normal',
      repeat_type TEXT DEFAULT NULL,
      repeat_interval INTEGER DEFAULT NULL,
      end_date TEXT DEFAULT NULL,
      paid INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      period TEXT DEFAULT 'monthly',
      start_date TEXT NOT NULL,
      end_date TEXT DEFAULT NULL,
      custom_days INTEGER DEFAULT NULL,
      category_ids TEXT DEFAULT '[]',
      wallet_ids TEXT DEFAULT '[]',
      color TEXT DEFAULT '#FF9800',
      is_income INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      target_amount REAL NOT NULL DEFAULT 0,
      icon TEXT DEFAULT 'flag',
      color TEXT DEFAULT '#9C27B0',
      type TEXT DEFAULT 'saving',
      wallet_id TEXT DEFAULT NULL,
      end_date TEXT DEFAULT NULL,
      pinned INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS goal_transactions (
      goal_id TEXT NOT NULL,
      transaction_id TEXT NOT NULL,
      PRIMARY KEY (goal_id, transaction_id),
      FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE CASCADE,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS titles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      category_id TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Insert default wallet if none exists
  const walletCount = db.prepare('SELECT COUNT(*) as count FROM wallets').get();
  if (walletCount.count === 0) {
    const { v4: uuidv4 } = require('uuid');
    db.prepare(`INSERT INTO wallets (id, name, currency, is_default, color) VALUES (?, ?, ?, 1, ?)`).run(
      uuidv4(), 'Main Account', 'USD', '#4CAF50'
    );
  }

  // Insert default categories if none exist
  const catCount = db.prepare('SELECT COUNT(*) as count FROM categories').get();
  if (catCount.count === 0) {
    const { v4: uuidv4 } = require('uuid');
    const defaultCategories = [
      { name: 'Food & Drinks', icon: 'utensils', color: '#FF5722', type: 'expense' },
      { name: 'Transport', icon: 'car', color: '#2196F3', type: 'expense' },
      { name: 'Shopping', icon: 'shopping-bag', color: '#E91E63', type: 'expense' },
      { name: 'Entertainment', icon: 'film', color: '#9C27B0', type: 'expense' },
      { name: 'Bills & Fees', icon: 'file-text', color: '#FF9800', type: 'expense' },
      { name: 'Health', icon: 'heart', color: '#F44336', type: 'expense' },
      { name: 'Education', icon: 'book', color: '#3F51B5', type: 'expense' },
      { name: 'Groceries', icon: 'shopping-cart', color: '#4CAF50', type: 'expense' },
      { name: 'Home', icon: 'home', color: '#795548', type: 'expense' },
      { name: 'Salary', icon: 'dollar-sign', color: '#4CAF50', type: 'income' },
      { name: 'Investment', icon: 'trending-up', color: '#00BCD4', type: 'income' },
      { name: 'Gift', icon: 'gift', color: '#E91E63', type: 'income' },
      { name: 'Other Income', icon: 'plus-circle', color: '#607D8B', type: 'income' },
      { name: 'Other', icon: 'more-horizontal', color: '#9E9E9E', type: 'expense' }
    ];
    const stmt = db.prepare('INSERT INTO categories (id, name, icon, color, type, sort_order) VALUES (?, ?, ?, ?, ?, ?)');
    defaultCategories.forEach((cat, i) => {
      stmt.run(uuidv4(), cat.name, cat.icon, cat.color, cat.type, i);
    });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    icon: path.join(__dirname, 'src', 'assets', 'icon.png')
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ─── Window Controls ──────────────────────────────
ipcMain.on('window-minimize', () => mainWindow?.minimize());
ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on('window-close', () => mainWindow?.close());

// ─── Wallets (Accounts) ──────────────────────────
ipcMain.handle('wallets:getAll', () => {
  return db.prepare('SELECT * FROM wallets ORDER BY sort_order, created_at').all();
});
ipcMain.handle('wallets:getDefault', () => {
  return db.prepare('SELECT * FROM wallets WHERE is_default = 1').get() ||
         db.prepare('SELECT * FROM wallets ORDER BY created_at LIMIT 1').get();
});
ipcMain.handle('wallets:create', (_, wallet) => {
  const { v4: uuidv4 } = require('uuid');
  const id = uuidv4();
  db.prepare('INSERT INTO wallets (id, name, currency, icon, color, balance) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, wallet.name, wallet.currency || 'USD', wallet.icon || 'wallet', wallet.color || '#4CAF50', wallet.balance || 0);
  return db.prepare('SELECT * FROM wallets WHERE id = ?').get(id);
});
ipcMain.handle('wallets:update', (_, wallet) => {
  db.prepare('UPDATE wallets SET name=?, currency=?, icon=?, color=?, balance=?, updated_at=datetime("now") WHERE id=?')
    .run(wallet.name, wallet.currency, wallet.icon, wallet.color, wallet.balance, wallet.id);
  return db.prepare('SELECT * FROM wallets WHERE id = ?').get(wallet.id);
});
ipcMain.handle('wallets:delete', (_, id) => {
  db.prepare('DELETE FROM wallets WHERE id = ?').run(id);
  return true;
});

// ─── Categories ──────────────────────────────────
ipcMain.handle('categories:getAll', () => {
  return db.prepare('SELECT * FROM categories ORDER BY sort_order, created_at').all();
});
ipcMain.handle('categories:create', (_, cat) => {
  const { v4: uuidv4 } = require('uuid');
  const id = uuidv4();
  db.prepare('INSERT INTO categories (id, name, icon, color, type, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, cat.name, cat.icon || 'tag', cat.color || '#2196F3', cat.type || 'expense', cat.sort_order || 0);
  return db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
});
ipcMain.handle('categories:update', (_, cat) => {
  db.prepare('UPDATE categories SET name=?, icon=?, color=?, type=?, sort_order=? WHERE id=?')
    .run(cat.name, cat.icon, cat.color, cat.type, cat.sort_order || 0, cat.id);
  return db.prepare('SELECT * FROM categories WHERE id = ?').get(cat.id);
});
ipcMain.handle('categories:delete', (_, id) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  return true;
});

// ─── Transactions ────────────────────────────────
ipcMain.handle('transactions:getAll', (_, filters = {}) => {
  let query = `SELECT t.*, c.name as category_name, c.icon as category_icon, c.color as category_color,
               w.name as wallet_name, w.currency as wallet_currency
               FROM transactions t
               LEFT JOIN categories c ON t.category_id = c.id
               LEFT JOIN wallets w ON t.wallet_id = w.id WHERE 1=1`;
  const params = [];

  if (filters.wallet_id) { query += ' AND t.wallet_id = ?'; params.push(filters.wallet_id); }
  if (filters.category_id) { query += ' AND t.category_id = ?'; params.push(filters.category_id); }
  if (filters.start_date) { query += ' AND t.date >= ?'; params.push(filters.start_date); }
  if (filters.end_date) { query += ' AND t.date <= ?'; params.push(filters.end_date); }
  if (filters.search) { query += ' AND (t.name LIKE ? OR t.note LIKE ?)'; params.push(`%${filters.search}%`, `%${filters.search}%`); }
  if (filters.type) { query += ' AND t.type = ?'; params.push(filters.type); }
  if (filters.is_income !== undefined) { query += ' AND t.is_income = ?'; params.push(filters.is_income ? 1 : 0); }
  if (filters.transaction_type) { query += ' AND t.transaction_type = ?'; params.push(filters.transaction_type); }

  query += ' ORDER BY t.date DESC, t.created_at DESC';
  if (filters.limit) { query += ' LIMIT ?'; params.push(filters.limit); }

  return db.prepare(query).all(...params);
});
ipcMain.handle('transactions:create', (_, txn) => {
  const { v4: uuidv4 } = require('uuid');
  const id = uuidv4();
  db.prepare(`INSERT INTO transactions (id, name, amount, type, category_id, wallet_id, date, note, is_income, transaction_type, repeat_type, repeat_interval, end_date, paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, txn.name || '', txn.amount, txn.type || (txn.is_income ? 'income' : 'expense'),
    txn.category_id, txn.wallet_id, txn.date || new Date().toISOString().split('T')[0],
    txn.note || '', txn.is_income ? 1 : 0, txn.transaction_type || 'normal',
    txn.repeat_type || null, txn.repeat_interval || null, txn.end_date || null, txn.paid !== undefined ? (txn.paid ? 1 : 0) : 1
  );

  // Auto-save title association
  if (txn.name && txn.category_id) {
    db.prepare('INSERT OR REPLACE INTO titles (id, name, category_id) VALUES (?, ?, ?)')
      .run(uuidv4(), txn.name, txn.category_id);
  }

  return db.prepare(`SELECT t.*, c.name as category_name, c.icon as category_icon, c.color as category_color,
    w.name as wallet_name, w.currency as wallet_currency
    FROM transactions t LEFT JOIN categories c ON t.category_id = c.id
    LEFT JOIN wallets w ON t.wallet_id = w.id WHERE t.id = ?`).get(id);
});
ipcMain.handle('transactions:update', (_, txn) => {
  db.prepare(`UPDATE transactions SET name=?, amount=?, type=?, category_id=?, wallet_id=?, date=?,
    note=?, is_income=?, transaction_type=?, repeat_type=?, repeat_interval=?, end_date=?, paid=?,
    updated_at=datetime('now') WHERE id=?`).run(
    txn.name, txn.amount, txn.type, txn.category_id, txn.wallet_id, txn.date,
    txn.note, txn.is_income ? 1 : 0, txn.transaction_type, txn.repeat_type, txn.repeat_interval,
    txn.end_date, txn.paid ? 1 : 0, txn.id
  );
  return db.prepare(`SELECT t.*, c.name as category_name, c.icon as category_icon, c.color as category_color,
    w.name as wallet_name, w.currency as wallet_currency
    FROM transactions t LEFT JOIN categories c ON t.category_id = c.id
    LEFT JOIN wallets w ON t.wallet_id = w.id WHERE t.id = ?`).get(txn.id);
});
ipcMain.handle('transactions:delete', (_, id) => {
  db.prepare('DELETE FROM goal_transactions WHERE transaction_id = ?').run(id);
  db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  return true;
});
ipcMain.handle('transactions:deleteMultiple', (_, ids) => {
  const del1 = db.prepare('DELETE FROM goal_transactions WHERE transaction_id = ?');
  const del2 = db.prepare('DELETE FROM transactions WHERE id = ?');
  const deleteAll = db.transaction((ids) => {
    for (const id of ids) { del1.run(id); del2.run(id); }
  });
  deleteAll(ids);
  return true;
});

// ─── Budgets ─────────────────────────────────────
ipcMain.handle('budgets:getAll', () => {
  return db.prepare('SELECT * FROM budgets ORDER BY created_at DESC').all();
});
ipcMain.handle('budgets:create', (_, budget) => {
  const { v4: uuidv4 } = require('uuid');
  const id = uuidv4();
  db.prepare(`INSERT INTO budgets (id, name, amount, period, start_date, end_date, custom_days, category_ids, wallet_ids, color, is_income)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, budget.name, budget.amount, budget.period || 'monthly', budget.start_date,
    budget.end_date || null, budget.custom_days || null,
    JSON.stringify(budget.category_ids || []), JSON.stringify(budget.wallet_ids || []),
    budget.color || '#FF9800', budget.is_income ? 1 : 0
  );
  return db.prepare('SELECT * FROM budgets WHERE id = ?').get(id);
});
ipcMain.handle('budgets:update', (_, budget) => {
  db.prepare(`UPDATE budgets SET name=?, amount=?, period=?, start_date=?, end_date=?, custom_days=?,
    category_ids=?, wallet_ids=?, color=?, is_income=?, updated_at=datetime('now') WHERE id=?`).run(
    budget.name, budget.amount, budget.period, budget.start_date, budget.end_date,
    budget.custom_days, JSON.stringify(budget.category_ids || []),
    JSON.stringify(budget.wallet_ids || []), budget.color, budget.is_income ? 1 : 0, budget.id
  );
  return db.prepare('SELECT * FROM budgets WHERE id = ?').get(budget.id);
});
ipcMain.handle('budgets:delete', (_, id) => {
  db.prepare('DELETE FROM budgets WHERE id = ?').run(id);
  return true;
});
ipcMain.handle('budgets:getSpent', (_, budgetId) => {
  const budget = db.prepare('SELECT * FROM budgets WHERE id = ?').get(budgetId);
  if (!budget) return 0;
  const categoryIds = JSON.parse(budget.category_ids || '[]');
  const walletIds = JSON.parse(budget.wallet_ids || '[]');

  // Calculate current period
  const now = new Date();
  let periodStart, periodEnd;
  const start = new Date(budget.start_date);

  if (budget.period === 'monthly') {
    periodStart = new Date(now.getFullYear(), now.getMonth(), start.getDate());
    if (periodStart > now) periodStart.setMonth(periodStart.getMonth() - 1);
    periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  } else if (budget.period === 'weekly') {
    const dayOfWeek = start.getDay();
    periodStart = new Date(now);
    periodStart.setDate(now.getDate() - ((now.getDay() - dayOfWeek + 7) % 7));
    periodStart.setHours(0, 0, 0, 0);
    periodEnd = new Date(periodStart);
    periodEnd.setDate(periodEnd.getDate() + 7);
  } else if (budget.period === 'daily') {
    periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    periodEnd = new Date(periodStart);
    periodEnd.setDate(periodEnd.getDate() + 1);
  } else if (budget.period === 'yearly') {
    periodStart = new Date(now.getFullYear(), start.getMonth(), start.getDate());
    if (periodStart > now) periodStart.setFullYear(periodStart.getFullYear() - 1);
    periodEnd = new Date(periodStart);
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else if (budget.period === 'custom' && budget.custom_days) {
    periodStart = new Date(budget.start_date);
    periodEnd = new Date(periodStart);
    periodEnd.setDate(periodEnd.getDate() + budget.custom_days);
  } else {
    periodStart = new Date(budget.start_date);
    periodEnd = budget.end_date ? new Date(budget.end_date) : now;
  }

  let query = `SELECT COALESCE(SUM(ABS(amount)), 0) as total FROM transactions WHERE date >= ? AND date < ?`;
  const params = [periodStart.toISOString().split('T')[0], periodEnd.toISOString().split('T')[0]];

  if (budget.is_income) {
    query += ' AND is_income = 1';
  } else {
    query += ' AND is_income = 0';
  }

  if (categoryIds.length > 0) {
    query += ` AND category_id IN (${categoryIds.map(() => '?').join(',')})`;
    params.push(...categoryIds);
  }
  if (walletIds.length > 0) {
    query += ` AND wallet_id IN (${walletIds.map(() => '?').join(',')})`;
    params.push(...walletIds);
  }

  const result = db.prepare(query).get(...params);
  return { spent: result.total, periodStart: periodStart.toISOString(), periodEnd: periodEnd.toISOString() };
});

// ─── Goals ───────────────────────────────────────
ipcMain.handle('goals:getAll', () => {
  return db.prepare('SELECT * FROM goals ORDER BY pinned DESC, sort_order, created_at DESC').all();
});
ipcMain.handle('goals:create', (_, goal) => {
  const { v4: uuidv4 } = require('uuid');
  const id = uuidv4();
  db.prepare(`INSERT INTO goals (id, name, target_amount, icon, color, type, wallet_id, end_date, pinned)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, goal.name, goal.target_amount, goal.icon || 'flag', goal.color || '#9C27B0',
    goal.type || 'saving', goal.wallet_id || null, goal.end_date || null, goal.pinned ? 1 : 0
  );
  return db.prepare('SELECT * FROM goals WHERE id = ?').get(id);
});
ipcMain.handle('goals:update', (_, goal) => {
  db.prepare(`UPDATE goals SET name=?, target_amount=?, icon=?, color=?, type=?, wallet_id=?,
    end_date=?, pinned=?, sort_order=?, updated_at=datetime('now') WHERE id=?`).run(
    goal.name, goal.target_amount, goal.icon, goal.color, goal.type, goal.wallet_id,
    goal.end_date, goal.pinned ? 1 : 0, goal.sort_order || 0, goal.id
  );
  return db.prepare('SELECT * FROM goals WHERE id = ?').get(goal.id);
});
ipcMain.handle('goals:delete', (_, id) => {
  db.prepare('DELETE FROM goal_transactions WHERE goal_id = ?').run(id);
  db.prepare('DELETE FROM goals WHERE id = ?').run(id);
  return true;
});
ipcMain.handle('goals:getProgress', (_, goalId) => {
  const result = db.prepare(`SELECT COALESCE(SUM(ABS(t.amount)), 0) as total
    FROM goal_transactions gt JOIN transactions t ON gt.transaction_id = t.id
    WHERE gt.goal_id = ?`).get(goalId);
  return result.total;
});
ipcMain.handle('goals:addTransaction', (_, goalId, transactionId) => {
  db.prepare('INSERT OR IGNORE INTO goal_transactions (goal_id, transaction_id) VALUES (?, ?)').run(goalId, transactionId);
  return true;
});

function normalizeStatsParams(walletId, startDate, endDate) {
  if (walletId && typeof walletId === 'object' && !Array.isArray(walletId)) {
    return {
      walletId: walletId.wallet_id || walletId.walletId || null,
      startDate: walletId.start_date || walletId.startDate || startDate || null,
      endDate: walletId.end_date || walletId.endDate || endDate || null,
    };
  }

  return {
    walletId: walletId || null,
    startDate: startDate || null,
    endDate: endDate || null,
  };
}

// ─── Statistics ──────────────────────────────────
ipcMain.handle('stats:summary', (_, walletId, startDate, endDate) => {
  const normalized = normalizeStatsParams(walletId, startDate, endDate);
  let params = [];
  let walletFilter = '';
  if (normalized.walletId) { walletFilter = ' AND wallet_id = ?'; params.push(normalized.walletId); }

  const income = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE is_income = 1 AND date >= ? AND date <= ?${walletFilter}`)
    .get(normalized.startDate, normalized.endDate, ...params);
  const expense = db.prepare(`SELECT COALESCE(SUM(ABS(amount)), 0) as total FROM transactions WHERE is_income = 0 AND date >= ? AND date <= ?${walletFilter}`)
    .get(normalized.startDate, normalized.endDate, ...params);
  const txnCount = db.prepare(`SELECT COUNT(*) as count FROM transactions WHERE date >= ? AND date <= ?${walletFilter}`)
    .get(normalized.startDate, normalized.endDate, ...params);

  return { income: income.total, expense: expense.total, net: income.total - expense.total, count: txnCount.count };
});
ipcMain.handle('stats:byCategory', (_, walletId, startDate, endDate, isIncome) => {
  const normalized = normalizeStatsParams(walletId, startDate, endDate);
  let walletFilter = '';
  if (normalized.walletId) { walletFilter = ' AND t.wallet_id = ?'; }

  const finalParams = [normalized.startDate, normalized.endDate, isIncome ? 1 : 0];
  if (normalized.walletId) finalParams.push(normalized.walletId);

  return db.prepare(`SELECT c.id, c.name, c.icon, c.color, COALESCE(SUM(ABS(t.amount)), 0) as total, COUNT(t.id) as count
    FROM transactions t LEFT JOIN categories c ON t.category_id = c.id
    WHERE t.date >= ? AND t.date <= ? AND t.is_income = ?${walletFilter}
    GROUP BY c.id ORDER BY total DESC`).all(...finalParams);
});
ipcMain.handle('stats:daily', (_, walletId, startDate, endDate) => {
  const normalized = normalizeStatsParams(walletId, startDate, endDate);
  let walletFilter = '';
  const params = [normalized.startDate, normalized.endDate];
  if (normalized.walletId) { walletFilter = ' AND wallet_id = ?'; params.push(normalized.walletId); }

  return db.prepare(`SELECT date, SUM(CASE WHEN is_income = 1 THEN amount ELSE 0 END) as income,
    SUM(CASE WHEN is_income = 0 THEN ABS(amount) ELSE 0 END) as expense
    FROM transactions WHERE date >= ? AND date <= ?${walletFilter}
    GROUP BY date ORDER BY date`).all(...params);
});
ipcMain.handle('stats:monthly', (_, walletId, year) => {
  let walletFilter = '';
  const params = [year + '-01-01', year + '-12-31'];
  if (walletId) { walletFilter = ' AND wallet_id = ?'; params.push(walletId); }

  return db.prepare(`SELECT strftime('%m', date) as month,
    SUM(CASE WHEN is_income = 1 THEN amount ELSE 0 END) as income,
    SUM(CASE WHEN is_income = 0 THEN ABS(amount) ELSE 0 END) as expense
    FROM transactions WHERE date >= ? AND date <= ?${walletFilter}
    GROUP BY strftime('%m', date) ORDER BY month`).all(...params);
});

// ─── Titles (auto-complete) ─────────────────────
ipcMain.handle('titles:search', (_, query) => {
  return db.prepare(`SELECT t.*, c.name as category_name FROM titles t
    LEFT JOIN categories c ON t.category_id = c.id
    WHERE t.name LIKE ? ORDER BY t.name LIMIT 10`).all(`%${query}%`);
});

// ─── Settings ────────────────────────────────────
ipcMain.handle('settings:get', (_, key) => {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
});
ipcMain.handle('settings:set', (_, key, value) => {
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  return true;
});
ipcMain.handle('settings:getAll', () => {
  const rows = db.prepare('SELECT * FROM settings').all();
  const result = {};
  rows.forEach(r => { result[r.key] = r.value; });
  return result;
});

// ─── CSV Import/Export ──────────────────────────
ipcMain.handle('csv:export', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Transactions',
    defaultPath: `cashew-export-${new Date().toISOString().split('T')[0]}.csv`,
    filters: [{ name: 'CSV Files', extensions: ['csv'] }]
  });
  if (result.canceled) return null;

  const transactions = db.prepare(`SELECT t.*, c.name as category_name, w.name as wallet_name
    FROM transactions t LEFT JOIN categories c ON t.category_id = c.id
    LEFT JOIN wallets w ON t.wallet_id = w.id ORDER BY t.date DESC`).all();

  const header = 'Date,Name,Amount,Type,Category,Account,Note\n';
  const rows = transactions.map(t =>
    `${t.date},"${(t.name || '').replace(/"/g, '""')}",${t.amount},${t.is_income ? 'Income' : 'Expense'},"${(t.category_name || '').replace(/"/g, '""')}","${(t.wallet_name || '').replace(/"/g, '""')}","${(t.note || '').replace(/"/g, '""')}"`
  ).join('\n');

  fs.writeFileSync(result.filePath, header + rows, 'utf8');
  return result.filePath;
});
ipcMain.handle('csv:import', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Transactions',
    filters: [{ name: 'CSV Files', extensions: ['csv'] }],
    properties: ['openFile']
  });
  if (result.canceled || !result.filePaths.length) return null;

  const content = fs.readFileSync(result.filePaths[0], 'utf8');
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) return { imported: 0 };

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
  const { v4: uuidv4 } = require('uuid');
  const defaultWallet = db.prepare('SELECT id FROM wallets WHERE is_default = 1').get() ||
    db.prepare('SELECT id FROM wallets LIMIT 1').get();

  let imported = 0;
  const insert = db.prepare(`INSERT INTO transactions (id, name, amount, type, category_id, wallet_id, date, note, is_income) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const importAll = db.transaction(() => {
    for (let i = 1; i < lines.length; i++) {
      try {
        const values = parseCSVLine(lines[i]);
        const dateIdx = headers.indexOf('date');
        const nameIdx = headers.indexOf('name');
        const amountIdx = headers.indexOf('amount');
        const typeIdx = headers.indexOf('type');
        const categoryIdx = headers.indexOf('category');
        const noteIdx = headers.indexOf('note');

        const date = dateIdx >= 0 ? values[dateIdx] : new Date().toISOString().split('T')[0];
        const name = nameIdx >= 0 ? values[nameIdx] : '';
        const amount = amountIdx >= 0 ? parseFloat(values[amountIdx]) || 0 : 0;
        const type = typeIdx >= 0 ? values[typeIdx]?.toLowerCase() : 'expense';
        const isIncome = type === 'income' ? 1 : 0;
        const note = noteIdx >= 0 ? values[noteIdx] : '';

        let categoryId = null;
        if (categoryIdx >= 0 && values[categoryIdx]) {
          const cat = db.prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE').get(values[categoryIdx]);
          if (cat) categoryId = cat.id;
        }

        insert.run(uuidv4(), name, amount, isIncome ? 'income' : 'expense', categoryId, defaultWallet?.id, date, note, isIncome);
        imported++;
      } catch (e) { /* skip invalid rows */ }
    }
  });
  importAll();
  return { imported };
});

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { current += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { result.push(current.trim()); current = ''; }
      else { current += ch; }
    }
  }
  result.push(current.trim());
  return result;
}

// ─── Backup/Restore ─────────────────────────────
ipcMain.handle('backup:export', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Backup Database',
    defaultPath: `cashew-backup-${new Date().toISOString().split('T')[0]}.json`,
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });
  if (result.canceled) return null;

  const data = {
    version: 1,
    exported_at: new Date().toISOString(),
    wallets: db.prepare('SELECT * FROM wallets').all(),
    categories: db.prepare('SELECT * FROM categories').all(),
    transactions: db.prepare('SELECT * FROM transactions').all(),
    budgets: db.prepare('SELECT * FROM budgets').all(),
    goals: db.prepare('SELECT * FROM goals').all(),
    goal_transactions: db.prepare('SELECT * FROM goal_transactions').all(),
    titles: db.prepare('SELECT * FROM titles').all(),
    settings: db.prepare('SELECT * FROM settings').all()
  };
  fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf8');
  return result.filePath;
});
ipcMain.handle('backup:import', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Restore Backup',
    filters: [{ name: 'JSON Files', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (result.canceled || !result.filePaths.length) return null;

  try {
    const raw = fs.readFileSync(result.filePaths[0], 'utf8');
    const data = JSON.parse(raw);
    if (!data.version) throw new Error('Invalid backup file');

    const restore = db.transaction(() => {
      db.exec('DELETE FROM goal_transactions; DELETE FROM goals; DELETE FROM transactions; DELETE FROM budgets; DELETE FROM categories; DELETE FROM wallets; DELETE FROM titles; DELETE FROM settings;');

      for (const w of (data.wallets || [])) {
        db.prepare('INSERT INTO wallets (id, name, currency, icon, color, balance, is_default, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
          w.id, w.name, w.currency, w.icon, w.color, w.balance, w.is_default, w.sort_order, w.created_at, w.updated_at);
      }
      for (const c of (data.categories || [])) {
        db.prepare('INSERT INTO categories (id, name, icon, color, type, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          c.id, c.name, c.icon, c.color, c.type, c.sort_order, c.created_at);
      }
      for (const t of (data.transactions || [])) {
        db.prepare('INSERT INTO transactions (id, name, amount, type, category_id, wallet_id, date, note, is_income, transaction_type, repeat_type, repeat_interval, end_date, paid, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
          t.id, t.name, t.amount, t.type, t.category_id, t.wallet_id, t.date, t.note, t.is_income, t.transaction_type, t.repeat_type, t.repeat_interval, t.end_date, t.paid, t.created_at, t.updated_at);
      }
      for (const b of (data.budgets || [])) {
        db.prepare('INSERT INTO budgets (id, name, amount, period, start_date, end_date, custom_days, category_ids, wallet_ids, color, is_income, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
          b.id, b.name, b.amount, b.period, b.start_date, b.end_date, b.custom_days, b.category_ids, b.wallet_ids, b.color, b.is_income, b.created_at, b.updated_at);
      }
      for (const g of (data.goals || [])) {
        db.prepare('INSERT INTO goals (id, name, target_amount, icon, color, type, wallet_id, end_date, pinned, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
          g.id, g.name, g.target_amount, g.icon, g.color, g.type, g.wallet_id, g.end_date, g.pinned, g.sort_order, g.created_at, g.updated_at);
      }
      for (const gt of (data.goal_transactions || [])) {
        db.prepare('INSERT OR IGNORE INTO goal_transactions (goal_id, transaction_id) VALUES (?, ?)').run(gt.goal_id, gt.transaction_id);
      }
      for (const t of (data.titles || [])) {
        db.prepare('INSERT OR IGNORE INTO titles (id, name, category_id, created_at) VALUES (?, ?, ?, ?)').run(t.id, t.name, t.category_id, t.created_at);
      }
      for (const s of (data.settings || [])) {
        db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(s.key, s.value);
      }
    });
    restore();
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// ─── Theme ───────────────────────────────────────
ipcMain.handle('theme:get', () => {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
});

// ─── App Lifecycle ───────────────────────────────
app.whenReady().then(() => {
  initDatabase();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (db) db.close();
  if (process.platform !== 'darwin') app.quit();
});

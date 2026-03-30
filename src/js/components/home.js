// ─── Home Page Component ───
async function renderHomePage() {
  const container = $('#main-content');
  const wallets = await window.cashew.wallets.getAll();
  const defaultWallet = await window.cashew.wallets.getDefault();
  const currentWalletId = window.appState?.selectedWalletId || (defaultWallet ? defaultWallet.id : null);
  const currentWallet = wallets.find(w => w.id === currentWalletId) || defaultWallet;

  const start = getMonthStart();
  const end = getMonthEnd();
  const today = getToday();

  const summary = await window.cashew.stats.summary(currentWalletId, start, end);
  const recentTxns = await window.cashew.transactions.getAll({ wallet_id: currentWalletId, limit: 10 });
  const categoryData = await window.cashew.stats.byCategory(currentWalletId, start, end, false);
  const budgets = await window.cashew.budgets.getAll();

  const currency = currentWallet?.currency || 'USD';

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Welcome back</h1>
        <p style="color:var(--text-tertiary);font-size:13px;margin-top:4px">${getMonthName(start)}</p>
      </div>
      <div class="page-header-actions">
        <select id="home-wallet-selector" class="form-select" style="width:auto;min-width:160px;font-size:13px;padding:8px 32px 8px 12px">
          <option value="">All Accounts</option>
          ${wallets.map(w => `<option value="${w.id}" ${w.id === currentWalletId ? 'selected' : ''}>${escapeHtml(w.name)} (${w.currency})</option>`).join('')}
        </select>
        <button class="btn btn-primary" id="home-add-txn">
          ${getIcon('plus', 16)} Add Transaction
        </button>
      </div>
    </div>

    <!-- Summary Cards -->
    <div class="summary-cards">
      <div class="summary-card income">
        <div class="summary-label">Income</div>
        <div class="summary-value">+${formatAmount(summary.income, currency)}</div>
      </div>
      <div class="summary-card expense">
        <div class="summary-label">Expense</div>
        <div class="summary-value">-${formatAmount(summary.expense, currency)}</div>
      </div>
      <div class="summary-card net">
        <div class="summary-label">Net</div>
        <div class="summary-value">${formatAmountSigned(summary.net, currency)}</div>
      </div>
      <div class="summary-card count">
        <div class="summary-label">Transactions</div>
        <div class="summary-value">${summary.count}</div>
      </div>
    </div>

    <div class="grid-2" style="gap:24px">
      <!-- Recent Transactions -->
      <div>
        <div class="section-header">
          <span class="section-title">Recent Transactions</span>
          <button class="section-link" id="home-view-all-txns">View All</button>
        </div>
        <div class="card" style="padding:8px">
          ${recentTxns.length === 0 ? `
            <div class="empty-state" style="padding:30px">
              ${getIcon('activity', 40)}
              <h3>No transactions yet</h3>
              <p>Add your first transaction to start tracking</p>
            </div>
          ` : `
            <div class="transaction-list">
              ${recentTxns.map(t => renderTransactionItem(t, currency)).join('')}
            </div>
          `}
        </div>
      </div>

      <!-- This Month's Spending by Category -->
      <div>
        <div class="section-header">
          <span class="section-title">Spending by Category</span>
          <button class="section-link" id="home-view-stats">View Stats</button>
        </div>
        <div class="card">
          ${categoryData.length === 0 ? `
            <div class="empty-state" style="padding:30px">
              ${getIcon('pie-chart', 40)}
              <h3>No data yet</h3>
              <p>Add some transactions to see your spending breakdown</p>
            </div>
          ` : `
            <div class="category-bar-list">
              ${categoryData.slice(0, 6).map(c => {
                const maxTotal = categoryData[0].total;
                const pct = maxTotal > 0 ? (c.total / maxTotal) * 100 : 0;
                return `
                  <div class="category-bar-item">
                    <div class="category-bar-icon" style="background:${hexToRgba(c.color || '#9E9E9E', 0.12)}">
                      <span style="width:14px;height:14px;display:inline-flex;color:${c.color || '#9E9E9E'}">${ICONS[c.icon] || ICONS['tag']}</span>
                    </div>
                    <div class="category-bar-info">
                      <div class="category-bar-name">${escapeHtml(c.name || 'Uncategorized')}</div>
                      <div class="category-bar-track">
                        <div class="category-bar-fill" style="width:${pct}%;background:${c.color || '#9E9E9E'}"></div>
                      </div>
                    </div>
                    <div class="category-bar-amount" style="color:var(--expense-color)">${formatAmount(c.total, currency)}</div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>

        <!-- Active Budgets -->
        ${budgets.length > 0 ? `
          <div style="margin-top:20px">
            <div class="section-header">
              <span class="section-title">Active Budgets</span>
              <button class="section-link" id="home-view-budgets">View All</button>
            </div>
            <div id="home-budgets-list" style="display:flex;flex-direction:column;gap:8px"></div>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  // Wire events
  const walletSelect = $('#home-wallet-selector');
  walletSelect.addEventListener('change', (e) => {
    window.appState.selectedWalletId = e.target.value || null;
    renderHomePage();
  });

  $('#home-add-txn').addEventListener('click', () => showTransactionModal());
  $('#home-view-all-txns')?.addEventListener('click', () => navigateTo('transactions'));
  $('#home-view-stats')?.addEventListener('click', () => navigateTo('statistics'));
  $('#home-view-budgets')?.addEventListener('click', () => navigateTo('budgets'));

  // Transaction click handlers
  container.querySelectorAll('.transaction-item').forEach(el => {
    el.addEventListener('click', () => {
      const txnId = el.dataset.id;
      const txn = recentTxns.find(t => t.id === txnId);
      if (txn) showTransactionModal(txn);
    });
  });

  // Load budget progress
  if (budgets.length > 0) {
    const budgetsList = $('#home-budgets-list');
    if (budgetsList) {
      for (const budget of budgets.slice(0, 3)) {
        const progress = await window.cashew.budgets.getSpent(budget.id);
        const pct = budget.amount > 0 ? Math.min((progress.spent / budget.amount) * 100, 100) : 0;
        const overBudget = progress.spent > budget.amount;
        budgetsList.innerHTML += `
          <div class="card" style="padding:14px;cursor:pointer" onclick="navigateTo('budgets')">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <span style="font-weight:700;font-size:14px">${escapeHtml(budget.name)}</span>
              <span style="font-size:11px;font-weight:600;color:var(--text-tertiary);text-transform:uppercase;padding:2px 8px;background:var(--bg-hover);border-radius:var(--radius-full)">${budget.period}</span>
            </div>
            <div class="budget-progress-bar">
              <div class="budget-progress-fill" style="width:${pct}%;background:${overBudget ? 'var(--danger)' : budget.color || 'var(--accent)'}"></div>
            </div>
            <div class="budget-amounts">
              <span class="budget-spent" style="color:${overBudget ? 'var(--danger)' : 'var(--text-primary)'}">${formatAmount(progress.spent, currency)}</span>
              <span class="budget-limit">of ${formatAmount(budget.amount, currency)}</span>
            </div>
          </div>
        `;
      }
    }
  }
}

function renderTransactionItem(t, currency = 'USD') {
  const isIncome = t.is_income === 1;
  const color = t.category_color || '#9E9E9E';
  const icon = t.category_icon || 'tag';
  return `
    <div class="transaction-item" data-id="${t.id}">
      <div class="transaction-icon" style="background:${hexToRgba(color, 0.12)}">
        <span style="width:18px;height:18px;display:inline-flex;color:${color}">${ICONS[icon] || ICONS['tag']}</span>
      </div>
      <div class="transaction-info">
        <div class="transaction-name">${escapeHtml(t.name) || escapeHtml(t.category_name) || 'Transaction'}</div>
        <div class="transaction-category">${escapeHtml(t.category_name || 'Uncategorized')}${t.wallet_name ? ' · ' + escapeHtml(t.wallet_name) : ''}</div>
      </div>
      <div style="text-align:right">
        <div class="transaction-amount ${isIncome ? 'income' : 'expense'}">${isIncome ? '+' : '-'}${formatAmount(t.amount, t.wallet_currency || currency)}</div>
        <div class="transaction-meta">${formatDateShort(t.date)}</div>
      </div>
    </div>
  `;
}

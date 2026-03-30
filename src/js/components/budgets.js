// ─── Budgets Page ───
async function renderBudgetsPage() {
  const container = $('#main-content');

  container.innerHTML = `
    <div class="page-header">
      <h1>Budgets</h1>
      <button class="btn btn-primary" id="budget-add-btn">${getIcon('plus', 16)} New Budget</button>
    </div>
    <div id="budgets-grid" class="grid-cards"></div>
  `;

  $('#budget-add-btn').addEventListener('click', () => showBudgetModal());
  await loadBudgetCards();
}

async function loadBudgetCards() {
  const grid = $('#budgets-grid');
  if (!grid) return;

  const budgets = await window.cashew.budgets.getAll();

  if (budgets.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        ${getIcon('pie-chart', 48)}
        <h3>No budgets yet</h3>
        <p>Create a budget to track your spending limits</p>
        <button class="btn btn-primary btn-sm" onclick="showBudgetModal()">${getIcon('plus', 14)} Create Budget</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = budgets.map(b => {
    const spent = Math.abs(b.spent || 0);
    const limit = Math.abs(b.amount);
    const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
    const remaining = limit - spent;
    const isOverBudget = remaining < 0;
    const progressColor = pct > 90 ? 'var(--expense-color)' : pct > 70 ? '#f59e0b' : 'var(--accent-color)';
    const periodLabel = b.period_type === 'monthly' ? 'Monthly' : b.period_type === 'weekly' ? 'Weekly' : b.period_type === 'daily' ? 'Daily' : b.period_type === 'yearly' ? 'Yearly' : 'Custom';

    return `
      <div class="card budget-card" data-id="${b.id}" style="cursor:pointer">
        <div class="budget-card-header">
          <div>
            <div class="budget-card-name">${escapeHtml(b.name)}</div>
            <div class="budget-card-period">${periodLabel}${b.category_name ? ` · ${escapeHtml(b.category_name)}` : ''}${b.wallet_name ? ` · ${escapeHtml(b.wallet_name)}` : ''}</div>
          </div>
          <div style="text-align:right">
            <div class="budget-card-amount" style="color:${isOverBudget ? 'var(--expense-color)' : 'var(--text-primary)'}">
              ${formatAmount(spent)} / ${formatAmount(limit)}
            </div>
            <div style="font-size:11px;color:${isOverBudget ? 'var(--expense-color)' : 'var(--text-tertiary)'}">
              ${isOverBudget ? 'Over by ' + formatAmount(Math.abs(remaining)) : formatAmount(remaining) + ' left'}
            </div>
          </div>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${pct}%;background:${progressColor}"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-tertiary);margin-top:4px">
          <span>${Math.round(pct)}% used</span>
          <span>${b.period_start ? formatDateShort(b.period_start) + ' – ' + formatDateShort(b.period_end) : ''}</span>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.budget-card').forEach(el => {
    el.addEventListener('click', async () => {
      const budget = budgets.find(b => b.id === el.dataset.id);
      if (budget) showBudgetModal(budget);
    });
  });
}

async function showBudgetModal(budget = null) {
  const isEdit = !!budget;
  const categories = await window.cashew.categories.getAll();
  const wallets = await window.cashew.wallets.getAll();

  const data = {
    name: budget?.name || '',
    amount: budget ? Math.abs(budget.amount) : '',
    period_type: budget?.period_type || 'monthly',
    category_id: budget?.category_id || '',
    wallet_id: budget?.wallet_id || '',
    start_date: budget?.start_date || getToday(),
    end_date: budget?.end_date || '',
    is_income: budget?.is_income || false,
  };

  showModal(`
    <div class="modal-header">
      <span class="modal-title">${isEdit ? 'Edit Budget' : 'Create Budget'}</span>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Budget Name</label>
        <input type="text" class="form-input" id="modal-budget-name" placeholder="e.g., Monthly Groceries" value="${escapeHtml(data.name)}">
      </div>
      <div class="form-group">
        <label class="form-label">Budget Limit</label>
        <input type="number" class="form-input" id="modal-budget-amount" placeholder="0.00" step="0.01" value="${data.amount}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Period</label>
          <select class="form-select" id="modal-budget-period">
            <option value="daily" ${data.period_type==='daily'?'selected':''}>Daily</option>
            <option value="weekly" ${data.period_type==='weekly'?'selected':''}>Weekly</option>
            <option value="monthly" ${data.period_type==='monthly'?'selected':''}>Monthly</option>
            <option value="yearly" ${data.period_type==='yearly'?'selected':''}>Yearly</option>
            <option value="custom" ${data.period_type==='custom'?'selected':''}>Custom Range</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Track</label>
          <select class="form-select" id="modal-budget-income">
            <option value="false" ${!data.is_income?'selected':''}>Expenses</option>
            <option value="true" ${data.is_income?'selected':''}>Income</option>
          </select>
        </div>
      </div>
      <div class="form-row" id="modal-budget-custom-dates" style="display:${data.period_type==='custom'?'flex':'none'}">
        <div class="form-group">
          <label class="form-label">Start Date</label>
          <input type="date" class="form-input" id="modal-budget-start" value="${data.start_date}">
        </div>
        <div class="form-group">
          <label class="form-label">End Date</label>
          <input type="date" class="form-input" id="modal-budget-end" value="${data.end_date}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Category Filter (optional)</label>
          <select class="form-select" id="modal-budget-category">
            <option value="">All Categories</option>
            ${categories.map(c => `<option value="${c.id}" ${c.id===data.category_id?'selected':''}>${escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Account Filter (optional)</label>
          <select class="form-select" id="modal-budget-wallet">
            <option value="">All Accounts</option>
            ${wallets.map(w => `<option value="${w.id}" ${w.id===data.wallet_id?'selected':''}>${escapeHtml(w.name)}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      ${isEdit ? `<button class="btn btn-danger" id="modal-budget-delete">${getIcon('trash', 14)} Delete</button>` : ''}
      <div style="flex:1"></div>
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="modal-budget-save">${isEdit ? 'Update' : 'Create'}</button>
    </div>
  `);

  // Show/hide custom date fields
  $('#modal-budget-period').addEventListener('change', (e) => {
    $('#modal-budget-custom-dates').style.display = e.target.value === 'custom' ? 'flex' : 'none';
  });

  // Save
  $('#modal-budget-save').addEventListener('click', async () => {
    const amount = parseFloat($('#modal-budget-amount').value);
    if (isNaN(amount) || amount <= 0) { showToast('Please enter a valid budget limit', 'error'); return; }
    const name = $('#modal-budget-name').value.trim();
    if (!name) { showToast('Please enter a budget name', 'error'); return; }

    const budgetData = {
      name,
      amount,
      period_type: $('#modal-budget-period').value,
      category_id: $('#modal-budget-category').value || null,
      wallet_id: $('#modal-budget-wallet').value || null,
      start_date: $('#modal-budget-start')?.value || getToday(),
      end_date: $('#modal-budget-end')?.value || null,
      is_income: $('#modal-budget-income').value === 'true',
    };

    if (isEdit) {
      budgetData.id = budget.id;
      await window.cashew.budgets.update(budgetData);
      showToast('Budget updated', 'success');
    } else {
      await window.cashew.budgets.create(budgetData);
      showToast('Budget created', 'success');
    }
    closeModal();
    refreshCurrentPage();
  });

  if (isEdit) {
    $('#modal-budget-delete').addEventListener('click', async () => {
      if (confirm('Delete this budget?')) {
        await window.cashew.budgets.delete(budget.id);
        showToast('Budget deleted', 'success');
        closeModal();
        refreshCurrentPage();
      }
    });
  }

  setTimeout(() => $('#modal-budget-name').focus(), 100);
}

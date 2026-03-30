// ─── Transactions Page ───
let txnFilterState = { search: '', type: null, category_id: null, wallet_id: null };

async function renderTransactionsPage() {
  const container = $('#main-content');
  const wallets = await window.cashew.wallets.getAll();
  const categories = await window.cashew.categories.getAll();

  container.innerHTML = `
    <div class="page-header">
      <h1>Transactions</h1>
      <div class="page-header-actions">
        <button class="btn btn-ghost btn-sm" id="txn-import-csv" title="Import CSV">${getIcon('upload', 14)} Import</button>
        <button class="btn btn-ghost btn-sm" id="txn-export-csv" title="Export CSV">${getIcon('download', 14)} Export</button>
        <button class="btn btn-primary" id="txn-add-btn">${getIcon('plus', 16)} Add Transaction</button>
      </div>
    </div>

    <!-- Search & Filters -->
    <div class="filters-bar">
      <div class="search-bar" style="flex:1;max-width:320px">
        ${getIcon('search', 16)}
        <input type="text" class="form-input" id="txn-search" placeholder="Search transactions..." value="${escapeHtml(txnFilterState.search)}">
      </div>
      <select class="form-select" id="txn-filter-wallet" style="width:auto;min-width:140px;font-size:12px;padding:8px 28px 8px 10px">
        <option value="">All Accounts</option>
        ${wallets.map(w => `<option value="${w.id}" ${txnFilterState.wallet_id === w.id ? 'selected' : ''}>${escapeHtml(w.name)}</option>`).join('')}
      </select>
      <select class="form-select" id="txn-filter-category" style="width:auto;min-width:140px;font-size:12px;padding:8px 28px 8px 10px">
        <option value="">All Categories</option>
        ${categories.map(c => `<option value="${c.id}" ${txnFilterState.category_id === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
      </select>
      <div class="tab-bar" style="margin-bottom:0">
        <button class="tab-item ${!txnFilterState.type ? 'active' : ''}" data-type="">All</button>
        <button class="tab-item ${txnFilterState.type === 'expense' ? 'active' : ''}" data-type="expense">Expenses</button>
        <button class="tab-item ${txnFilterState.type === 'income' ? 'active' : ''}" data-type="income">Income</button>
      </div>
    </div>

    <div id="txn-list-container" class="card" style="padding:8px"></div>
  `;

  // Wire events
  $('#txn-add-btn').addEventListener('click', () => showTransactionModal());
  $('#txn-import-csv').addEventListener('click', async () => {
    const result = await window.cashew.csv.import();
    if (result) { showToast(`Imported ${result.imported} transactions`, 'success'); loadTransactionList(); }
  });
  $('#txn-export-csv').addEventListener('click', async () => {
    const result = await window.cashew.csv.export();
    if (result) showToast('Transactions exported successfully', 'success');
  });

  let searchTimeout;
  $('#txn-search').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => { txnFilterState.search = e.target.value; loadTransactionList(); }, 300);
  });
  $('#txn-filter-wallet').addEventListener('change', (e) => { txnFilterState.wallet_id = e.target.value || null; loadTransactionList(); });
  $('#txn-filter-category').addEventListener('change', (e) => { txnFilterState.category_id = e.target.value || null; loadTransactionList(); });

  container.querySelectorAll('.tab-bar .tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.tab-bar .tab-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      txnFilterState.type = btn.dataset.type || null;
      loadTransactionList();
    });
  });

  await loadTransactionList();
}

async function loadTransactionList() {
  const listContainer = $('#txn-list-container');
  if (!listContainer) return;

  const filters = {};
  if (txnFilterState.search) filters.search = txnFilterState.search;
  if (txnFilterState.wallet_id) filters.wallet_id = txnFilterState.wallet_id;
  if (txnFilterState.category_id) filters.category_id = txnFilterState.category_id;
  if (txnFilterState.type === 'income') filters.is_income = true;
  else if (txnFilterState.type === 'expense') filters.is_income = false;

  const transactions = await window.cashew.transactions.getAll(filters);

  if (transactions.length === 0) {
    listContainer.innerHTML = `
      <div class="empty-state">
        ${getIcon('activity', 48)}
        <h3>No transactions found</h3>
        <p>${txnFilterState.search || txnFilterState.type ? 'Try adjusting your filters' : 'Add your first transaction to start tracking'}</p>
        <button class="btn btn-primary btn-sm" onclick="showTransactionModal()">${getIcon('plus', 14)} Add Transaction</button>
      </div>
    `;
    return;
  }

  const grouped = groupTransactionsByDate(transactions);
  let html = '<div class="transaction-list">';

  for (const [date, txns] of Object.entries(grouped)) {
    const dayIncome = txns.filter(t => t.is_income).reduce((s, t) => s + Math.abs(t.amount), 0);
    const dayExpense = txns.filter(t => !t.is_income).reduce((s, t) => s + Math.abs(t.amount), 0);
    const dayNet = dayIncome - dayExpense;
    html += `
      <div class="transaction-date-group">
        <div class="transaction-date-header">
          <span>${formatDateRelative(date)}</span>
          <span class="transaction-date-total" style="color:${dayNet >= 0 ? 'var(--income-color)' : 'var(--expense-color)'}">
            ${formatAmountSigned(dayNet)}
          </span>
        </div>
        ${txns.map(t => renderTransactionItem(t)).join('')}
      </div>
    `;
  }
  html += '</div>';
  listContainer.innerHTML = html;

  // Click handlers
  listContainer.querySelectorAll('.transaction-item').forEach(el => {
    el.addEventListener('click', async () => {
      const txnId = el.dataset.id;
      const allTxns = Object.values(grouped).flat();
      const txn = allTxns.find(t => t.id === txnId);
      if (txn) showTransactionModal(txn);
    });
  });
}

// ─── Transaction Modal ───
async function showTransactionModal(txn = null) {
  const isEdit = !!txn;
  const categories = await window.cashew.categories.getAll();
  const wallets = await window.cashew.wallets.getAll();
  const defaultWallet = await window.cashew.wallets.getDefault();

  const data = {
    name: txn?.name || '',
    amount: txn ? Math.abs(txn.amount) : '',
    is_income: txn ? !!txn.is_income : false,
    category_id: txn?.category_id || '',
    wallet_id: txn?.wallet_id || defaultWallet?.id || '',
    date: txn?.date || getToday(),
    note: txn?.note || '',
    transaction_type: txn?.transaction_type || 'normal',
  };

  showModal(`
    <div class="modal-header">
      <span class="modal-title">${isEdit ? 'Edit Transaction' : 'Add Transaction'}</span>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Amount</label>
        <div class="amount-input-group">
          <div class="amount-type-toggle">
            <button class="amount-type-btn expense ${!data.is_income ? 'active' : ''}" data-income="false">Expense</button>
            <button class="amount-type-btn income ${data.is_income ? 'active' : ''}" data-income="true">Income</button>
          </div>
          <input type="number" class="form-input" id="modal-txn-amount" placeholder="0.00" step="0.01" value="${data.amount}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Name</label>
        <input type="text" class="form-input" id="modal-txn-name" placeholder="Transaction name" value="${escapeHtml(data.name)}" autocomplete="off">
        <div id="modal-txn-autocomplete" style="display:none;position:absolute;z-index:10;background:var(--bg-card);border:1px solid var(--border-color);border-radius:var(--radius-md);box-shadow:var(--shadow-md);max-height:150px;overflow-y:auto;width:100%"></div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Category</label>
          <select class="form-select" id="modal-txn-category">
            <option value="">No Category</option>
            <optgroup label="Expenses">
              ${categories.filter(c=>c.type==='expense').map(c=>`<option value="${c.id}" ${c.id===data.category_id?'selected':''}>${escapeHtml(c.name)}</option>`).join('')}
            </optgroup>
            <optgroup label="Income">
              ${categories.filter(c=>c.type==='income').map(c=>`<option value="${c.id}" ${c.id===data.category_id?'selected':''}>${escapeHtml(c.name)}</option>`).join('')}
            </optgroup>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Account</label>
          <select class="form-select" id="modal-txn-wallet">
            ${wallets.map(w=>`<option value="${w.id}" ${w.id===data.wallet_id?'selected':''}>${escapeHtml(w.name)} (${w.currency})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Date</label>
          <input type="date" class="form-input" id="modal-txn-date" value="${data.date}">
        </div>
        <div class="form-group">
          <label class="form-label">Type</label>
          <select class="form-select" id="modal-txn-type">
            <option value="normal" ${data.transaction_type==='normal'?'selected':''}>Normal</option>
            <option value="upcoming" ${data.transaction_type==='upcoming'?'selected':''}>Upcoming</option>
            <option value="subscription" ${data.transaction_type==='subscription'?'selected':''}>Subscription</option>
            <option value="repeating" ${data.transaction_type==='repeating'?'selected':''}>Repeating</option>
            <option value="debt" ${data.transaction_type==='debt'?'selected':''}>Debt (Borrowed)</option>
            <option value="credit" ${data.transaction_type==='credit'?'selected':''}>Credit (Lent)</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Note</label>
        <textarea class="form-textarea" id="modal-txn-note" placeholder="Add a note..." rows="2">${escapeHtml(data.note)}</textarea>
      </div>
    </div>
    <div class="modal-footer">
      ${isEdit ? `<button class="btn btn-danger" id="modal-txn-delete">${getIcon('trash', 14)} Delete</button>` : ''}
      <div style="flex:1"></div>
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="modal-txn-save">${isEdit ? 'Update' : 'Add'}</button>
    </div>
  `);

  // Amount type toggle
  let isIncome = data.is_income;
  document.querySelectorAll('.amount-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      isIncome = btn.dataset.income === 'true';
      document.querySelectorAll('.amount-type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Autocomplete for names
  const nameInput = $('#modal-txn-name');
  const autocomplete = $('#modal-txn-autocomplete');
  let acTimeout;
  nameInput.addEventListener('input', () => {
    clearTimeout(acTimeout);
    acTimeout = setTimeout(async () => {
      if (nameInput.value.length < 2) { autocomplete.style.display = 'none'; return; }
      const results = await window.cashew.titles.search(nameInput.value);
      if (results.length === 0) { autocomplete.style.display = 'none'; return; }
      autocomplete.innerHTML = results.map(r => `
        <div style="padding:8px 12px;cursor:pointer;font-size:13px;display:flex;justify-content:space-between" class="ac-item" data-name="${escapeHtml(r.name)}" data-catid="${r.category_id || ''}">
          <span>${escapeHtml(r.name)}</span>
          <span style="color:var(--text-tertiary);font-size:11px">${escapeHtml(r.category_name || '')}</span>
        </div>
      `).join('');
      autocomplete.style.display = 'block';
      autocomplete.querySelectorAll('.ac-item').forEach(item => {
        item.addEventListener('click', () => {
          nameInput.value = item.dataset.name;
          if (item.dataset.catid) $('#modal-txn-category').value = item.dataset.catid;
          autocomplete.style.display = 'none';
        });
      });
    }, 200);
  });
  nameInput.addEventListener('blur', () => setTimeout(() => { autocomplete.style.display = 'none'; }, 200));

  // Save
  $('#modal-txn-save').addEventListener('click', async () => {
    const amount = parseFloat($('#modal-txn-amount').value);
    if (isNaN(amount) || amount <= 0) { showToast('Please enter a valid amount', 'error'); return; }

    const txnData = {
      name: $('#modal-txn-name').value.trim(),
      amount: amount,
      is_income: isIncome,
      type: isIncome ? 'income' : 'expense',
      category_id: $('#modal-txn-category').value || null,
      wallet_id: $('#modal-txn-wallet').value || null,
      date: $('#modal-txn-date').value || getToday(),
      note: $('#modal-txn-note').value.trim(),
      transaction_type: $('#modal-txn-type').value,
    };

    if (isEdit) {
      txnData.id = txn.id;
      await window.cashew.transactions.update(txnData);
      showToast('Transaction updated', 'success');
    } else {
      await window.cashew.transactions.create(txnData);
      showToast('Transaction added', 'success');
    }
    closeModal();
    refreshCurrentPage();
  });

  // Delete
  if (isEdit) {
    $('#modal-txn-delete').addEventListener('click', async () => {
      if (confirm('Delete this transaction?')) {
        await window.cashew.transactions.delete(txn.id);
        showToast('Transaction deleted', 'success');
        closeModal();
        refreshCurrentPage();
      }
    });
  }

  // Focus amount
  setTimeout(() => $('#modal-txn-amount').focus(), 100);
}

// ─── Wallets / Accounts Page ───
async function renderWalletsPage() {
  const container = $('#main-content');

  container.innerHTML = `
    <div class="page-header">
      <h1>Accounts</h1>
      <button class="btn btn-primary" id="wallet-add-btn">${getIcon('plus', 16)} New Account</button>
    </div>
    <div id="wallets-summary" style="margin-bottom:20px"></div>
    <div id="wallets-grid" class="grid-cards"></div>
  `;

  $('#wallet-add-btn').addEventListener('click', () => showWalletModal());
  await loadWalletCards();
}

async function loadWalletCards() {
  const grid = $('#wallets-grid');
  const summaryEl = $('#wallets-summary');
  if (!grid) return;

  const wallets = await window.cashew.wallets.getAll();

  // Summary card
  const totalBalance = wallets.reduce((s, w) => s + (w.balance || 0), 0);
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="card" style="background:var(--accent-color);color:white;padding:20px 24px">
        <div style="font-size:13px;opacity:0.85;margin-bottom:4px">Total Balance</div>
        <div style="font-size:28px;font-weight:700">${formatAmount(totalBalance)}</div>
        <div style="font-size:12px;opacity:0.7;margin-top:4px">${wallets.length} account${wallets.length !== 1 ? 's' : ''}</div>
      </div>
    `;
  }

  if (wallets.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        ${getIcon('credit-card', 48)}
        <h3>No accounts yet</h3>
        <p>Create an account to start tracking</p>
        <button class="btn btn-primary btn-sm" onclick="showWalletModal()">${getIcon('plus', 14)} Add Account</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = wallets.map(w => {
    const color = w.color || 'var(--accent-color)';
    const balance = w.balance || 0;
    return `
      <div class="card wallet-card" data-id="${w.id}" style="cursor:pointer;border-left:4px solid ${color}">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="wallet-card-icon" style="background:${color}20;color:${color}">
            ${getIcon(w.icon || 'credit-card', 22)}
          </div>
          <div style="flex:1">
            <div class="wallet-card-name">${escapeHtml(w.name)}</div>
            <div style="font-size:11px;color:var(--text-tertiary)">${getCurrencyName(w.currency)} (${getCurrencySymbol(w.currency)})</div>
          </div>
          <div style="text-align:right">
            <div style="font-size:18px;font-weight:700;color:${balance >= 0 ? 'var(--income-color)' : 'var(--expense-color)'}">${formatAmount(balance, w.currency)}</div>
            ${w.is_default ? `<span style="font-size:10px;background:var(--accent-color);color:white;padding:1px 6px;border-radius:8px">Default</span>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.wallet-card').forEach(el => {
    el.addEventListener('click', () => {
      const wallet = wallets.find(w => w.id === el.dataset.id);
      if (wallet) showWalletModal(wallet);
    });
  });
}

async function showWalletModal(wallet = null) {
  const isEdit = !!wallet;

  const data = {
    name: wallet?.name || '',
    currency: wallet?.currency || 'USD',
    icon: wallet?.icon || 'credit-card',
    color: wallet?.color || COLORS[2],
    initial_balance: wallet?.initial_balance || 0,
    is_default: wallet?.is_default || false,
  };

  showModal(`
    <div class="modal-header">
      <span class="modal-title">${isEdit ? 'Edit Account' : 'New Account'}</span>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Account Name</label>
        <input type="text" class="form-input" id="modal-wallet-name" placeholder="e.g., Checking Account" value="${escapeHtml(data.name)}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Currency</label>
          <select class="form-select" id="modal-wallet-currency">${renderCurrencyOptions(data.currency)}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Starting Balance</label>
          <input type="number" class="form-input" id="modal-wallet-balance" step="0.01" value="${data.initial_balance}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Icon</label>
        <div id="wallet-icon-picker">${renderIconPicker(data.icon)}</div>
      </div>
      <div class="form-group">
        <label class="form-label">Color</label>
        <div id="wallet-color-picker">${renderColorPicker(data.color)}</div>
      </div>
      <div class="form-group" style="display:flex;align-items:center;gap:8px">
        <input type="checkbox" id="modal-wallet-default" ${data.is_default ? 'checked' : ''} style="width:auto">
        <label for="modal-wallet-default" class="form-label" style="margin:0">Set as default account</label>
      </div>
    </div>
    <div class="modal-footer">
      ${isEdit ? `<button class="btn btn-danger" id="modal-wallet-delete">${getIcon('trash', 14)} Delete</button>` : ''}
      <div style="flex:1"></div>
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="modal-wallet-save">${isEdit ? 'Update' : 'Create'}</button>
    </div>
  `);

  let selectedIcon = data.icon;
  let selectedColor = data.color;
  initIconPicker('wallet-icon-picker', data.icon, (icon) => { selectedIcon = icon; });
  initColorPicker('wallet-color-picker', data.color, (color) => { selectedColor = color; });

  $('#modal-wallet-save').addEventListener('click', async () => {
    const name = $('#modal-wallet-name').value.trim();
    if (!name) { showToast('Enter an account name', 'error'); return; }

    const walletData = {
      name,
      currency: $('#modal-wallet-currency').value,
      icon: selectedIcon,
      color: selectedColor,
      initial_balance: parseFloat($('#modal-wallet-balance').value) || 0,
      is_default: $('#modal-wallet-default').checked,
    };

    if (isEdit) {
      walletData.id = wallet.id;
      await window.cashew.wallets.update(walletData);
      showToast('Account updated', 'success');
    } else {
      await window.cashew.wallets.create(walletData);
      showToast('Account created', 'success');
    }
    closeModal();
    refreshCurrentPage();
  });

  if (isEdit) {
    $('#modal-wallet-delete').addEventListener('click', async () => {
      if (confirm('Delete this account? All its transactions will also be removed.')) {
        await window.cashew.wallets.delete(wallet.id);
        showToast('Account deleted', 'success');
        closeModal();
        refreshCurrentPage();
      }
    });
  }

  setTimeout(() => $('#modal-wallet-name').focus(), 100);
}

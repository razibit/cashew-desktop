// ─── Goals Page ───
async function renderGoalsPage() {
  const container = $('#main-content');

  container.innerHTML = `
    <div class="page-header">
      <h1>Goals</h1>
      <button class="btn btn-primary" id="goal-add-btn">${getIcon('plus', 16)} New Goal</button>
    </div>
    <div id="goals-grid" class="grid-cards"></div>
  `;

  $('#goal-add-btn').addEventListener('click', () => showGoalModal());
  await loadGoalCards();
}

async function loadGoalCards() {
  const grid = $('#goals-grid');
  if (!grid) return;

  const goals = await window.cashew.goals.getAll();

  if (goals.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        ${getIcon('target', 48)}
        <h3>No goals yet</h3>
        <p>Set a savings goal to track your progress</p>
        <button class="btn btn-primary btn-sm" onclick="showGoalModal()">${getIcon('plus', 14)} Create Goal</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = goals.map(g => {
    const current = g.current_amount || 0;
    const target = g.target_amount || 1;
    const pct = Math.min((current / target) * 100, 100);
    const isComplete = current >= target;
    const color = g.color || 'var(--accent-color)';
    const remaining = target - current;

    let deadlineText = '';
    if (g.deadline) {
      const dl = new Date(g.deadline);
      const now = new Date();
      const days = Math.ceil((dl - now) / (1000 * 60 * 60 * 24));
      deadlineText = days > 0 ? `${days} days left` : days === 0 ? 'Due today' : 'Overdue';
    }

    return `
      <div class="card goal-card" data-id="${g.id}" style="cursor:pointer">
        <div class="goal-card-header">
          <div class="goal-card-icon" style="background:${color}20;color:${color}">
            ${getIcon(g.icon || 'target', 24)}
          </div>
          <div style="flex:1">
            <div class="goal-card-name">${escapeHtml(g.name)}</div>
            <div style="font-size:11px;color:var(--text-tertiary)">${g.type === 'income' ? 'Income Goal' : 'Savings Goal'}${deadlineText ? ' · ' + deadlineText : ''}</div>
          </div>
          ${isComplete ? `<span style="background:var(--income-color);color:white;padding:2px 8px;border-radius:12px;font-size:11px;font-weight:600">Complete!</span>` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin:8px 0 4px">
          <span style="font-size:18px;font-weight:700;color:var(--text-primary)">${formatAmount(current)}</span>
          <span style="font-size:13px;color:var(--text-tertiary)">of ${formatAmount(target)}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${pct}%;background:${color}"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-tertiary);margin-top:4px">
          <span>${Math.round(pct)}%</span>
          <span>${isComplete ? 'Goal reached!' : formatAmount(remaining) + ' to go'}</span>
        </div>
        <div style="margin-top:12px;display:flex;gap:8px">
          <button class="btn btn-sm btn-primary goal-add-amount" data-id="${g.id}" style="flex:1">${getIcon('plus', 12)} Add</button>
          <button class="btn btn-sm btn-secondary goal-subtract-amount" data-id="${g.id}" style="flex:1">${getIcon('minus', 12)} Withdraw</button>
        </div>
      </div>
    `;
  }).join('');

  // Wire card click
  grid.querySelectorAll('.goal-card').forEach(el => {
    const cardClick = (e) => {
      if (e.target.closest('.goal-add-amount') || e.target.closest('.goal-subtract-amount')) return;
      const goal = goals.find(g => g.id === el.dataset.id);
      if (goal) showGoalModal(goal);
    };
    el.addEventListener('click', cardClick);
  });

  // Add/subtract buttons
  grid.querySelectorAll('.goal-add-amount').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showGoalAmountModal(btn.dataset.id, 'add');
    });
  });
  grid.querySelectorAll('.goal-subtract-amount').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showGoalAmountModal(btn.dataset.id, 'subtract');
    });
  });
}

function showGoalAmountModal(goalId, action) {
  showModal(`
    <div class="modal-header">
      <span class="modal-title">${action === 'add' ? 'Add to Goal' : 'Withdraw from Goal'}</span>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Amount</label>
        <input type="number" class="form-input" id="modal-goal-amt" placeholder="0.00" step="0.01">
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="modal-goal-amt-save">${action === 'add' ? 'Add' : 'Withdraw'}</button>
    </div>
  `);

  $('#modal-goal-amt-save').addEventListener('click', async () => {
    let amount = parseFloat($('#modal-goal-amt').value);
    if (isNaN(amount) || amount <= 0) { showToast('Enter a valid amount', 'error'); return; }
    if (action === 'subtract') amount = -amount;
    await window.cashew.goals.addAmount(goalId, amount);
    showToast(action === 'add' ? 'Amount added to goal' : 'Amount withdrawn from goal', 'success');
    closeModal();
    refreshCurrentPage();
  });

  setTimeout(() => $('#modal-goal-amt').focus(), 100);
}

async function showGoalModal(goal = null) {
  const isEdit = !!goal;

  const data = {
    name: goal?.name || '',
    target_amount: goal?.target_amount || '',
    type: goal?.type || 'savings',
    icon: goal?.icon || 'target',
    color: goal?.color || COLORS[0],
    deadline: goal?.deadline || '',
  };

  showModal(`
    <div class="modal-header">
      <span class="modal-title">${isEdit ? 'Edit Goal' : 'Create Goal'}</span>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Goal Name</label>
        <input type="text" class="form-input" id="modal-goal-name" placeholder="e.g., New Laptop" value="${escapeHtml(data.name)}">
      </div>
      <div class="form-group">
        <label class="form-label">Target Amount</label>
        <input type="number" class="form-input" id="modal-goal-target" placeholder="0.00" step="0.01" value="${data.target_amount}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Type</label>
          <select class="form-select" id="modal-goal-type">
            <option value="savings" ${data.type==='savings'?'selected':''}>Savings</option>
            <option value="income" ${data.type==='income'?'selected':''}>Income</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Deadline (optional)</label>
          <input type="date" class="form-input" id="modal-goal-deadline" value="${data.deadline}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Icon</label>
        <div id="goal-icon-picker">${renderIconPicker(data.icon)}</div>
      </div>
      <div class="form-group">
        <label class="form-label">Color</label>
        <div id="goal-color-picker">${renderColorPicker(data.color)}</div>
      </div>
    </div>
    <div class="modal-footer">
      ${isEdit ? `<button class="btn btn-danger" id="modal-goal-delete">${getIcon('trash', 14)} Delete</button>` : ''}
      <div style="flex:1"></div>
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="modal-goal-save">${isEdit ? 'Update' : 'Create'}</button>
    </div>
  `);

  let selectedIcon = data.icon;
  let selectedColor = data.color;
  initIconPicker('goal-icon-picker', data.icon, (icon) => { selectedIcon = icon; });
  initColorPicker('goal-color-picker', data.color, (color) => { selectedColor = color; });

  $('#modal-goal-save').addEventListener('click', async () => {
    const target = parseFloat($('#modal-goal-target').value);
    if (isNaN(target) || target <= 0) { showToast('Enter a valid target amount', 'error'); return; }
    const name = $('#modal-goal-name').value.trim();
    if (!name) { showToast('Enter a goal name', 'error'); return; }

    const goalData = {
      name,
      target_amount: target,
      type: $('#modal-goal-type').value,
      icon: selectedIcon,
      color: selectedColor,
      deadline: $('#modal-goal-deadline').value || null,
    };

    if (isEdit) {
      goalData.id = goal.id;
      await window.cashew.goals.update(goalData);
      showToast('Goal updated', 'success');
    } else {
      await window.cashew.goals.create(goalData);
      showToast('Goal created', 'success');
    }
    closeModal();
    refreshCurrentPage();
  });

  if (isEdit) {
    $('#modal-goal-delete').addEventListener('click', async () => {
      if (confirm('Delete this goal?')) {
        await window.cashew.goals.delete(goal.id);
        showToast('Goal deleted', 'success');
        closeModal();
        refreshCurrentPage();
      }
    });
  }

  setTimeout(() => $('#modal-goal-name').focus(), 100);
}

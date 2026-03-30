// ─── Categories Page ───
async function renderCategoriesPage() {
  const container = $('#main-content');

  container.innerHTML = `
    <div class="page-header">
      <h1>Categories</h1>
      <button class="btn btn-primary" id="cat-add-btn">${getIcon('plus', 16)} New Category</button>
    </div>
    <div class="tab-bar" id="cat-tabs" style="margin-bottom:16px">
      <button class="tab-item active" data-type="expense">Expense</button>
      <button class="tab-item" data-type="income">Income</button>
    </div>
    <div id="categories-grid" class="grid-cards"></div>
  `;

  let currentType = 'expense';

  $('#cat-add-btn').addEventListener('click', () => showCategoryModal(null, currentType));

  container.querySelectorAll('#cat-tabs .tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#cat-tabs .tab-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentType = btn.dataset.type;
      loadCategoryCards(currentType);
    });
  });

  await loadCategoryCards(currentType);
}

async function loadCategoryCards(type = 'expense') {
  const grid = $('#categories-grid');
  if (!grid) return;

  const categories = await window.cashew.categories.getAll();
  const filtered = categories.filter(c => c.type === type);

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        ${getIcon('grid', 48)}
        <h3>No ${type} categories</h3>
        <p>Create a category to organize your ${type === 'income' ? 'income' : 'expenses'}</p>
        <button class="btn btn-primary btn-sm" onclick="showCategoryModal(null,'${type}')">${getIcon('plus', 14)} Add Category</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(c => {
    const color = c.color || 'var(--accent-color)';
    return `
      <div class="card category-card" data-id="${c.id}" style="cursor:pointer">
        <div class="category-card-icon" style="background:${color}20;color:${color}">
          ${getCategoryIcon(c.icon, 28)}
        </div>
        <div class="category-card-name">${escapeHtml(c.name)}</div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.category-card').forEach(el => {
    el.addEventListener('click', () => {
      const cat = filtered.find(c => c.id === el.dataset.id);
      if (cat) showCategoryModal(cat);
    });
  });
}

async function showCategoryModal(category = null, defaultType = 'expense') {
  const isEdit = !!category;

  const data = {
    name: category?.name || '',
    type: category?.type || defaultType,
    icon: category?.icon || 'tag',
    color: category?.color || COLORS[Math.floor(Math.random() * COLORS.length)],
  };

  showModal(`
    <div class="modal-header">
      <span class="modal-title">${isEdit ? 'Edit Category' : 'New Category'}</span>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Category Name</label>
        <input type="text" class="form-input" id="modal-cat-name" placeholder="e.g., Groceries" value="${escapeHtml(data.name)}">
      </div>
      <div class="form-group">
        <label class="form-label">Type</label>
        <select class="form-select" id="modal-cat-type">
          <option value="expense" ${data.type==='expense'?'selected':''}>Expense</option>
          <option value="income" ${data.type==='income'?'selected':''}>Income</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Icon</label>
        <div id="cat-icon-picker">${renderIconPicker(data.icon)}</div>
      </div>
      <div class="form-group">
        <label class="form-label">Color</label>
        <div id="cat-color-picker">${renderColorPicker(data.color)}</div>
      </div>
    </div>
    <div class="modal-footer">
      ${isEdit ? `<button class="btn btn-danger" id="modal-cat-delete">${getIcon('trash', 14)} Delete</button>` : ''}
      <div style="flex:1"></div>
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="modal-cat-save">${isEdit ? 'Update' : 'Create'}</button>
    </div>
  `);

  let selectedIcon = data.icon;
  let selectedColor = data.color;
  initIconPicker('cat-icon-picker', data.icon, (icon) => { selectedIcon = icon; });
  initColorPicker('cat-color-picker', data.color, (color) => { selectedColor = color; });

  $('#modal-cat-save').addEventListener('click', async () => {
    const name = $('#modal-cat-name').value.trim();
    if (!name) { showToast('Enter a category name', 'error'); return; }

    const catData = {
      name,
      type: $('#modal-cat-type').value,
      icon: selectedIcon,
      color: selectedColor,
    };

    if (isEdit) {
      catData.id = category.id;
      await window.cashew.categories.update(catData);
      showToast('Category updated', 'success');
    } else {
      await window.cashew.categories.create(catData);
      showToast('Category created', 'success');
    }
    closeModal();
    refreshCurrentPage();
  });

  if (isEdit) {
    $('#modal-cat-delete').addEventListener('click', async () => {
      if (confirm('Delete this category? Transactions using it will lose their category.')) {
        await window.cashew.categories.delete(category.id);
        showToast('Category deleted', 'success');
        closeModal();
        refreshCurrentPage();
      }
    });
  }

  setTimeout(() => $('#modal-cat-name').focus(), 100);
}

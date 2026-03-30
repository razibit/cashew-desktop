// ─── Settings Page ───
async function renderSettingsPage() {
  const container = $('#main-content');
  const settings = await window.cashew.settings.getAll();
  const currentTheme = settings.theme || 'system';
  const accentColor = settings.accentColor || '#6366f1';

  container.innerHTML = `
    <div class="page-header">
      <h1>Settings</h1>
    </div>

    <div class="settings-section">
      <h3 class="settings-section-title">Appearance</h3>

      <div class="settings-item">
        <div class="settings-item-info">
          <div class="settings-item-label">${getIcon('moon', 16)} Theme</div>
          <div class="settings-item-desc">Choose your preferred color theme</div>
        </div>
        <select class="form-select" id="settings-theme" style="width:auto;min-width:140px;font-size:13px">
          <option value="system" ${currentTheme==='system'?'selected':''}>System</option>
          <option value="light" ${currentTheme==='light'?'selected':''}>Light</option>
          <option value="dark" ${currentTheme==='dark'?'selected':''}>Dark</option>
        </select>
      </div>

      <div class="settings-item">
        <div class="settings-item-info">
          <div class="settings-item-label">${getIcon('droplet', 16)} Accent Color</div>
          <div class="settings-item-desc">Primary color used throughout the app</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap" id="settings-accent-colors">
          ${['#6366f1','#8b5cf6','#ec4899','#ef4444','#f97316','#eab308','#22c55e','#14b8a6','#06b6d4','#3b82f6'].map(c =>
            `<button class="color-dot ${c===accentColor?'selected':''}" data-color="${c}" style="width:28px;height:28px;border-radius:50%;border:2px solid ${c===accentColor?'var(--text-primary)':'transparent'};background:${c};cursor:pointer;transition:all 0.15s"></button>`
          ).join('')}
        </div>
      </div>
    </div>

    <div class="settings-section">
      <h3 class="settings-section-title">Data Management</h3>

      <div class="settings-item">
        <div class="settings-item-info">
          <div class="settings-item-label">${getIcon('upload', 16)} Import CSV</div>
          <div class="settings-item-desc">Import transactions from a CSV file</div>
        </div>
        <button class="btn btn-secondary btn-sm" id="settings-import">Import</button>
      </div>

      <div class="settings-item">
        <div class="settings-item-info">
          <div class="settings-item-label">${getIcon('download', 16)} Export CSV</div>
          <div class="settings-item-desc">Export all transactions to a CSV file</div>
        </div>
        <button class="btn btn-secondary btn-sm" id="settings-export">Export</button>
      </div>

      <div class="settings-item">
        <div class="settings-item-info">
          <div class="settings-item-label">${getIcon('save', 16)} Create Backup</div>
          <div class="settings-item-desc">Save a full backup of all your data (JSON)</div>
        </div>
        <button class="btn btn-secondary btn-sm" id="settings-backup">Backup</button>
      </div>

      <div class="settings-item">
        <div class="settings-item-info">
          <div class="settings-item-label">${getIcon('refresh-cw', 16)} Restore Backup</div>
          <div class="settings-item-desc">Restore data from a backup file</div>
        </div>
        <button class="btn btn-danger btn-sm" id="settings-restore">Restore</button>
      </div>
    </div>

    <div class="settings-section">
      <h3 class="settings-section-title">About</h3>
      <div class="settings-item">
        <div class="settings-item-info">
          <div class="settings-item-label">Cashew Desktop</div>
          <div class="settings-item-desc">A budget tracking app inspired by Cashew. Version 1.0.0</div>
        </div>
      </div>
    </div>
  `;

  // Theme
  $('#settings-theme').addEventListener('change', async (e) => {
    await window.cashew.settings.set('theme', e.target.value);
    applyTheme(e.target.value);
  });

  // Accent color
  container.querySelectorAll('#settings-accent-colors .color-dot').forEach(dot => {
    dot.addEventListener('click', async () => {
      container.querySelectorAll('#settings-accent-colors .color-dot').forEach(d => {
        d.classList.remove('selected');
        d.style.borderColor = 'transparent';
      });
      dot.classList.add('selected');
      dot.style.borderColor = 'var(--text-primary)';
      const color = dot.dataset.color;
      await window.cashew.settings.set('accentColor', color);
      document.documentElement.style.setProperty('--accent-color', color);
    });
  });

  // CSV Import/Export
  $('#settings-import').addEventListener('click', async () => {
    const result = await window.cashew.csv.import();
    if (result) showToast(`Imported ${result.imported} transactions`, 'success');
  });

  $('#settings-export').addEventListener('click', async () => {
    const result = await window.cashew.csv.export();
    if (result) showToast('Transactions exported successfully', 'success');
  });

  // Backup
  $('#settings-backup').addEventListener('click', async () => {
    const result = await window.cashew.backup.create();
    if (result) showToast('Backup saved successfully', 'success');
  });

  // Restore
  $('#settings-restore').addEventListener('click', async () => {
    if (!confirm('Restoring a backup will replace all current data. Continue?')) return;
    const result = await window.cashew.backup.restore();
    if (result) {
      showToast('Backup restored successfully. Reloading...', 'success');
      setTimeout(() => location.reload(), 1500);
    }
  });
}

function applyTheme(theme) {
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

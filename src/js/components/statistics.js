// ─── Statistics Page ───
let statsChartInstances = [];

function destroyStatsCharts() {
  statsChartInstances.forEach(c => { try { c.destroy(); } catch(_) {} });
  statsChartInstances = [];
}

async function renderStatisticsPage() {
  destroyStatsCharts();
  const container = $('#main-content');

  container.innerHTML = `
    <div class="page-header">
      <h1>Statistics</h1>
    </div>
    <div class="period-selector" id="stats-period">
      <button class="tab-item active" data-period="month">This Month</button>
      <button class="tab-item" data-period="year">This Year</button>
      <button class="tab-item" data-period="all">All Time</button>
    </div>
    <div class="stats-grid">
      <div class="card" style="padding:16px">
        <h3 style="margin:0 0 8px;font-size:14px;font-weight:600">Income vs Expenses</h3>
        <div id="stats-summary-cards" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px"></div>
        <div class="chart-container" style="height:280px">
          <canvas id="stats-bar-chart"></canvas>
        </div>
      </div>
      <div class="card" style="padding:16px">
        <h3 style="margin:0 0 8px;font-size:14px;font-weight:600">Spending by Category</h3>
        <div class="chart-container" style="height:280px">
          <canvas id="stats-pie-chart"></canvas>
        </div>
        <div id="stats-category-legend" style="margin-top:12px"></div>
      </div>
      <div class="card" style="padding:16px;grid-column:1/-1">
        <h3 style="margin:0 0 8px;font-size:14px;font-weight:600">Daily Spending Trend</h3>
        <div class="chart-container" style="height:220px">
          <canvas id="stats-line-chart"></canvas>
        </div>
      </div>
    </div>
  `;

  let currentPeriod = 'month';

  container.querySelectorAll('#stats-period .tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#stats-period .tab-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentPeriod = btn.dataset.period;
      loadStatsData(currentPeriod);
    });
  });

  await loadStatsData(currentPeriod);
}

async function loadStatsData(period) {
  destroyStatsCharts();
  let startDate, endDate;

  if (period === 'month') {
    startDate = getMonthStart();
    endDate = getMonthEnd();
  } else if (period === 'year') {
    startDate = getYearStart();
    endDate = getYearEnd();
  } else {
    startDate = '2000-01-01';
    endDate = '2099-12-31';
  }

  const [summary, byCategory, daily, monthly] = await Promise.all([
    window.cashew.stats.summary(null, startDate, endDate),
    window.cashew.stats.byCategory(null, startDate, endDate, false),
    window.cashew.stats.daily(null, startDate, endDate),
    window.cashew.stats.monthly(null, new Date().getFullYear()),
  ]);

  // Summary cards
  const summaryEl = $('#stats-summary-cards');
  if (summaryEl) {
    const net = (summary.income || 0) - (summary.expense || 0);
    summaryEl.innerHTML = `
      <div style="padding:12px;background:var(--income-color)12;border-radius:var(--radius-md);border:1px solid var(--income-color)30">
        <div style="font-size:11px;color:var(--income-color);font-weight:600;margin-bottom:2px">Income</div>
        <div style="font-size:20px;font-weight:700;color:var(--income-color)">${formatAmount(summary.income || 0)}</div>
      </div>
      <div style="padding:12px;background:var(--expense-color)12;border-radius:var(--radius-md);border:1px solid var(--expense-color)30">
        <div style="font-size:11px;color:var(--expense-color);font-weight:600;margin-bottom:2px">Expenses</div>
        <div style="font-size:20px;font-weight:700;color:var(--expense-color)">${formatAmount(summary.expense || 0)}</div>
      </div>
    `;
  }

  // Bar chart — monthly income vs expenses
  const barCanvas = $('#stats-bar-chart');
  if (barCanvas && monthly.length > 0) {
    const last6 = monthly.slice(-6);
    const barChart = new Chart(barCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: last6.map(m => getMonthName(parseInt(m.month, 10))),
        datasets: [
          { label: 'Income', data: last6.map(m => m.income || 0), backgroundColor: '#22c55e88', borderColor: '#22c55e', borderWidth: 1, borderRadius: 4 },
          { label: 'Expenses', data: last6.map(m => m.expenses || 0), backgroundColor: '#ef444488', borderColor: '#ef4444', borderWidth: 1, borderRadius: 4 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'rectRounded', padding: 16, font: { size: 11 } } } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: 'rgba(128,128,128,0.1)' } } },
      },
    });
    statsChartInstances.push(barChart);
  }

  // Pie chart — spending by category
  const pieCanvas = $('#stats-pie-chart');
  const legendEl = $('#stats-category-legend');
  const expenses = byCategory.filter(c => c.total > 0).sort((a, b) => b.total - a.total);

  if (pieCanvas && expenses.length > 0) {
    const pieChart = new Chart(pieCanvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: expenses.map(c => c.name || 'Uncategorized'),
        datasets: [{
          data: expenses.map(c => Math.abs(c.total)),
          backgroundColor: expenses.map((c, i) => c.color || COLORS[i % COLORS.length]),
          borderWidth: 2,
          borderColor: 'var(--bg-card)',
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '60%',
        plugins: { legend: { display: false } },
      },
    });
    statsChartInstances.push(pieChart);

    // Legend
    if (legendEl) {
      const totalExpense = expenses.reduce((s, c) => s + Math.abs(c.total), 0);
      legendEl.innerHTML = expenses.map((c, i) => {
        const color = c.color || COLORS[i % COLORS.length];
        const pct = totalExpense > 0 ? ((Math.abs(c.total) / totalExpense) * 100).toFixed(1) : 0;
        return `
          <div style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:12px">
            <div style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0"></div>
            <span style="flex:1;color:var(--text-secondary)">${escapeHtml(c.name || 'Uncategorized')}</span>
            <span style="font-weight:600;color:var(--text-primary)">${formatAmount(Math.abs(c.total))}</span>
            <span style="color:var(--text-tertiary);min-width:40px;text-align:right">${pct}%</span>
          </div>
        `;
      }).join('');
    }
  } else if (pieCanvas) {
    pieCanvas.parentElement.innerHTML = '<div class="empty-state" style="padding:40px 0"><p>No expense data for this period</p></div>';
  }

  // Line chart — daily spending
  const lineCanvas = $('#stats-line-chart');
  if (lineCanvas && daily.length > 0) {
    const lineChart = new Chart(lineCanvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: daily.map(d => {
          const parts = d.date.split('-');
          return parseInt(parts[2]) + '/' + parseInt(parts[1]);
        }),
        datasets: [{
          label: 'Spending',
          data: daily.map(d => Math.abs(d.expense || 0)),
          borderColor: '#ef4444',
          backgroundColor: '#ef444420',
          fill: true,
          tension: 0.3,
          pointRadius: daily.length > 31 ? 0 : 3,
          pointHoverRadius: 5,
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 10, font: { size: 10 } } },
          y: { beginAtZero: true, grid: { color: 'rgba(128,128,128,0.1)' } },
        },
      },
    });
    statsChartInstances.push(lineChart);
  } else if (lineCanvas) {
    lineCanvas.parentElement.innerHTML = '<div class="empty-state" style="padding:40px 0"><p>No daily data for this period</p></div>';
  }
}

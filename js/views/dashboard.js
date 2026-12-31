(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { money, dates: D, calc, parts, charts, forms } = BT;

  // "+9.1% vs Nov 2026"
  function compare(now, before, period) {
    if (before <= 0) return 'No earlier figure';
    const change = ((now - before) / before) * 100;
    return `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change).toFixed(1)}% vs ${D.label(D.previous(period))}`;
  }

  function keyFigure(label, value, note, extra, over = false) {
    return h('div', { class: 'key-figure' }, h('dt', {}, label), h('dd', { class: over ? 'over' : null }, value), h('dd', { class: 'note' }, note), extra);
  }

  // The four figures to read first. The budget comes first: it is why the app exists.
  function keyFigures(state, period, totals, trend) {
    const before = calc.totals(state, D.previous(period));
    const over = totals.remaining !== null && totals.remaining < 0;
    const status = calc.status(totals.expense, totals.budget, state.settings.thresholds);
    const spark = (pick) => charts.spark(trend.map(pick));
    return h('dl', { class: 'key-figures' },
      totals.budget === null
        ? keyFigure('Budget remaining', 'Not set', h('a', { href: '#/departments' }, 'Set budgets'))
        : keyFigure(over ? 'Over budget' : 'Budget remaining', money.rounded(Math.abs(totals.remaining)), `${parts.percent(totals.used)} of ${money.rounded(totals.budget)} used`, parts.rail({ used: totals.used, status }), over),
      keyFigure('Spent', money.rounded(totals.expense), compare(totals.expense, before.expense, period), spark((m) => m.expense)),
      keyFigure('Income', money.rounded(totals.income), compare(totals.income, before.income, period), spark((m) => m.income)),
      keyFigure('Net income', money.rounded(totals.net), compare(totals.net, before.net, period), spark((m) => m.income - m.expense), totals.net < 0));
  }

  function firstSteps() {
    const steps = [['Add a department', 'For example Sales or Operations.'], ['Give it a budget', 'For a month or a quarter.'], ['Record what it spends', 'The dashboard updates as you go.']];
    return h('section', { class: 'empty' }, h('h2', {}, 'Set up your tracker'),
      h('ol', { class: 'steps' }, steps.map(([title, text]) => h('li', {}, h('strong', {}, title), h('span', {}, text)))),
      h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'button primary', 'data-focus': 'add-department', onclick: () => forms.department() }, 'Add department'),
        h('button', { type: 'button', class: 'button', 'data-focus': 'load-sample', onclick: () => BT.settingsActions.loadSample() }, 'Explore with sample data')));
  }

  // Departments past a warning level, worst first.
  function attention(alerts, period) {
    const text = (r) => (r.remaining < 0 ? `${money.rounded(-r.remaining)} over budget` : `${money.rounded(r.remaining)} left`);
    return h('section', { class: 'panel' }, h('h2', {}, 'Needs attention'),
      alerts.length
        ? h('ul', { class: 'attention' }, alerts.map((r) => h('li', {}, parts.transactionsLink({ departmentId: r.department.id, ...D.range(period) }, null,
          h('span', {}, h('strong', {}, r.department.name), h('span', { class: 'sub' }, `${parts.percent(r.used)} used, ${text(r)}`)), parts.badge(r.status)))))
        : h('p', { class: 'muted' }, `Every department with a budget is within its limits for ${D.label(period)}.`));
  }

  function render() {
    const { state, period } = BT.app;
    if (!state.departments.length) return [parts.pageHeader('Dashboard'), firstSteps()];
    const header = parts.pageHeader('Dashboard', parts.periodPicker(period, BT.app.setPeriod), parts.addButtons());

    const totals = calc.totals(state, period);
    const alerts = calc.alerts(state, period);
    const rows = calc.departmentRows(state, period);
    const byUse = [...rows].sort((a, b) => (b.used ?? -1) - (a.used ?? -1));
    const lastMonth = period.type === 'month' ? period.value
      : period.type === 'quarter' ? D.monthsInQuarter(period.value)[2] : `${period.value}-12`;
    const trend = calc.series(state, 'month', D.monthRange(D.shiftMonth(lastMonth, -11), lastMonth));
    const recent = calc.filterTransactions(state, {}).slice(0, 8);
    const departments = new Map(state.departments.map((d) => [d.id, d.name]));
    const categories = new Map(state.categories.map((c) => [c.id, c.name]));

    return [
      header,
      keyFigures(state, period, totals, trend),
      h('div', { class: 'main-side' },
        charts.pace(calc.pace(state, period, D.today()), totals.budget, period, D.label(D.previous(period))),
        attention(alerts, period)),
      h('div', { class: 'main-side' },
        h('section', { class: 'panel list' },
          h('div', { class: 'panel-head' }, h('h2', {}, 'Department budgets'), h('a', { href: '#/departments' }, 'Manage budgets')),
          parts.budgetTable(byUse, period)),
        totals.expense > 0
          ? charts.spendingPie(rows, D.label(period), true)
          : h('section', { class: 'panel' }, h('h2', {}, 'Spending by department'), h('p', { class: 'muted' }, `No expenses recorded for ${D.label(period)}.`))),
      h('div', { class: 'main-side' },
        h('section', { class: 'panel list' },
          h('div', { class: 'panel-head' }, h('h2', {}, 'Latest transactions'), h('a', { href: '#/transactions' }, 'View all')),
          recent.length
            ? parts.table('Latest transactions', [
              { label: 'Title', cell: (t) => t.title },
              { label: 'Category', class: 'hide-small', cell: (t) => categories.get(t.categoryId) },
              { label: 'Department', class: 'hide-medium', cell: (t) => departments.get(t.departmentId) || 'Whole organisation' },
              { label: 'Date', class: 'nowrap', cell: (t) => D.formatDate(t.date) },
              { label: 'Amount', align: 'right', cell: (t) => h('span', { class: t.type }, `${t.type === 'income' ? '+' : '−'}${money.format(t.amount)}`) },
            ], recent)
            : h('p', { class: 'muted' }, 'Nothing recorded yet. Add income or an expense to begin.')),
        charts.flow('Income and expenses', trend, 'bar')),
    ];
  }

  BT.views = BT.views || {};
  BT.views.dashboard = { title: 'Dashboard', render };
})((globalThis.BT = globalThis.BT || {}));

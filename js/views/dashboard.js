(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { money, dates: D, calc, parts, charts, forms } = BT;

  function figure(label, value, note) {
    return h('div', { class: 'figure' }, h('dt', {}, label), h('dd', {}, value, note && h('span', { class: 'figure-note' }, note)));
  }

  // One sentence that says what needs attention.
  function headline(alerts, period) {
    const names = (status) => alerts.filter((r) => r.status === status).map((r) => r.department.name);
    const list = (items) => new Intl.ListFormat('en-IN').format(items);
    const over = names('exceeded');
    const critical = names('critical');
    if (over.length) return `${list(over)} ${over.length === 1 ? 'is' : 'are'} over budget for ${D.label(period)}.`;
    if (critical.length) return `${list(critical)} ${critical.length === 1 ? 'is' : 'are'} close to the limit for ${D.label(period)}.`;
    return `Every department with a budget is within its limits for ${D.label(period)}.`;
  }

  function render() {
    const { state, period } = BT.app;
    const header = parts.pageHeader('Dashboard',
      parts.periodPicker(period, BT.app.setPeriod),
      h('button', { type: 'button', class: 'button', 'data-focus': 'add-income', onclick: () => forms.transaction(null, 'income') }, 'Add income'),
      h('button', { type: 'button', class: 'button primary', 'data-focus': 'add-expense', onclick: () => forms.transaction(null, 'expense') }, 'Add expense'));

    if (!state.departments.length) {
      return [header, parts.empty('Start with a department', 'Add your departments, give each one a budget, then record what they spend.',
        h('button', { type: 'button', class: 'button primary', 'data-focus': 'add-department', onclick: () => forms.department() }, 'Add department'))];
    }

    const totals = calc.totals(state, period);
    const alerts = calc.alerts(state, period);
    const rows = calc.departmentRows(state, period);
    const byUse = [...rows].sort((a, b) => (b.used ?? -1) - (a.used ?? -1));
    const lastMonth = period.type === 'month' ? period.value
      : period.type === 'quarter' ? D.monthsInQuarter(period.value)[2] : `${period.value}-12`;
    const trend = calc.series(state, 'month', D.monthRange(D.shiftMonth(lastMonth, -11), lastMonth));
    const recent = calc.filterTransactions(state, {}).slice(0, 6);
    const names = new Map(state.departments.map((d) => [d.id, d.name]));

    return [
      header,
      h('dl', { class: 'figures' },
        figure('Allocated budget', parts.amount(totals.budget)),
        figure('Income', money.format(totals.income)),
        figure('Expenses', money.format(totals.expense)),
        figure('Remaining budget', parts.amount(totals.remaining, '–'), totals.remaining < 0 ? 'overspent' : null),
        figure('Budget used', parts.percent(totals.used))),
      h('section', { class: 'panel' },
        h('h2', {}, 'Department budgets'),
        h('p', { class: `headline ${alerts.length ? alerts[0].status : 'normal'}` }, headline(alerts, period)),
        parts.railList(byUse, state.settings.thresholds),
        parts.railKey(state.settings.thresholds)),
      h('div', { class: 'columns' },
        charts.flow(`Income and expenses, 12 months to ${D.label({ type: 'month', value: lastMonth })}`, trend),
        totals.expense > 0
          ? charts.spendingPie(rows, D.label(period))
          : h('section', { class: 'panel' }, h('h2', {}, 'Spending by department'), h('p', { class: 'muted' }, `No expenses recorded for ${D.label(period)}.`))),
      h('section', { class: 'panel' },
        h('div', { class: 'panel-head' }, h('h2', {}, 'Latest transactions'), h('a', { href: '#/transactions' }, 'View all transactions')),
        recent.length
          ? parts.table('Latest transactions', [
            { label: 'Title', cell: (t) => t.title },
            { label: 'Department', class: 'hide-small', cell: (t) => names.get(t.departmentId) || 'Whole organisation' },
            { label: 'Date', cell: (t) => D.formatDate(t.date) },
            { label: 'Amount', align: 'right', cell: (t) => `${t.type === 'income' ? '+' : '−'}${money.format(t.amount)}` },
          ], recent)
          : h('p', { class: 'muted' }, 'Nothing recorded yet. Add income or an expense to begin.')),
    ];
  }

  BT.views = BT.views || {};
  BT.views.dashboard = { title: 'Dashboard', render };
})((globalThis.BT = globalThis.BT || {}));

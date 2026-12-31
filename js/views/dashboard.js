(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { money, dates: D, calc, parts, charts, forms } = BT;

  // "9.1% more than Nov 2026"
  function compare(now, before, period) {
    if (before <= 0) return '';
    const change = ((now - before) / before) * 100;
    const than = D.label(D.previous(period));
    if (Math.abs(change) < 0.05) return `same as ${than}`;
    return `${Math.abs(change).toFixed(1)}% ${change > 0 ? 'more' : 'less'} than ${than}`;
  }

  // The first thing to read: how much budget is left for the whole organisation.
  function budgetSummary(totals, period, thresholds) {
    if (totals.budget === null) {
      return h('div', { class: 'left' }, h('h2', {}, `No budgets set for ${D.label(period)}`),
        h('p', { class: 'muted' }, 'Set a budget to see how much is left and when to slow down.'),
        h('a', { class: 'button primary', href: '#/departments' }, 'Set budgets'));
    }
    const over = totals.remaining < 0;
    return h('div', { class: 'left' },
      h('h2', {}, over ? `Over budget for ${D.label(period)}` : `Budget left for ${D.label(period)}`),
      h('p', { class: `left-amount ${over ? 'over' : ''}` }, money.format(Math.abs(totals.remaining))),
      parts.rail({ used: totals.used, status: calc.status(totals.expense, totals.budget, thresholds) }, thresholds),
      h('p', { class: 'left-foot' }, `${money.format(totals.expense)} spent of ${money.format(totals.budget)}`, h('strong', {}, `${parts.percent(totals.used)} used`)));
  }

  // Income less expenses, set out like the foot of a ledger page.
  function ledger(totals, before, period) {
    const row = (label, value, note, className) => h('div', { class: className || null },
      h('dt', {}, label), h('dd', {}, value, note && h('span', {}, note)));
    return h('dl', { class: 'ledger' },
      row('Income', money.format(totals.income), compare(totals.income, before.income, period)),
      row('Expenses', money.format(totals.expense), compare(totals.expense, before.expense, period)),
      row('Net', money.format(totals.net), compare(totals.net, before.net, period), 'net'));
  }

  function firstSteps() {
    const steps = [['Add a department', 'For example Sales or Operations.'], ['Give it a budget', 'For a month or a quarter.'], ['Record what it spends', 'The dashboard updates as you go.']];
    return h('section', { class: 'empty' }, h('h2', {}, 'Set up your tracker'),
      h('ol', { class: 'steps' }, steps.map(([title, text]) => h('li', {}, h('strong', {}, title), h('span', {}, text)))),
      h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'button primary', 'data-focus': 'add-department', onclick: () => forms.department() }, 'Add department'),
        h('button', { type: 'button', class: 'button', 'data-focus': 'load-sample', onclick: () => BT.settingsActions.loadSample() }, 'Explore with sample data')));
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
    if (!state.departments.length) return [parts.pageHeader('Dashboard'), firstSteps()];
    const header = parts.pageHeader('Dashboard', parts.periodPicker(period, BT.app.setPeriod), parts.addButtons());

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
      h('section', { class: 'panel summary', 'aria-label': 'Summary' },
        budgetSummary(totals, period, state.settings.thresholds),
        ledger(totals, calc.totals(state, D.previous(period)), period)),
      h('section', { class: 'panel' },
        h('h2', {}, 'Department budgets'),
        h('p', { class: `headline ${alerts.length ? alerts[0].status : 'normal'}` }, headline(alerts, period)),
        parts.railList(byUse, state.settings.thresholds, period),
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
            { label: 'Amount', align: 'right', cell: (t) => h('span', { class: t.type }, `${t.type === 'income' ? '+' : '−'}${money.format(t.amount)}`) },
          ], recent)
          : h('p', { class: 'muted' }, 'Nothing recorded yet. Add income or an expense to begin.')),
    ];
  }

  BT.views = BT.views || {};
  BT.views.dashboard = { title: 'Dashboard', render };
})((globalThis.BT = globalThis.BT || {}));

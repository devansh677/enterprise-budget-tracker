(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { money, dates: D, calc, parts, charts } = BT;

  // "+₹2,000 (4.1%)", or a dash when there is nothing to compare with.
  function change(now, before) {
    if (!before) return '–';
    const difference = now - before;
    const sign = difference > 0 ? '+' : '';
    return `${sign}${money.format(difference)} (${sign}${((difference / before) * 100).toFixed(1)}%)`;
  }

  function comparison(state, period) {
    const before = D.previous(period);
    const a = calc.totals(state, period);
    const b = calc.totals(state, before);
    const rows = [['Income', 'income'], ['Expenses', 'expense'], ['Net', 'net']].map(([name, key]) => ({ name, now: a[key], before: b[key] }));
    const spending = calc.departmentRows(state, before);
    calc.departmentRows(state, period).forEach((r, i) => rows.push({ name: `${r.department.name} spending`, now: r.expense, before: spending[i].expense }));
    return h('section', { class: 'panel' },
      h('h2', {}, `${D.label(period)} compared with ${D.label(before)}`),
      parts.table('Comparison with the previous period', [
        { label: 'Measure', cell: (r) => r.name },
        { label: D.label(period), align: 'right', cell: (r) => money.format(r.now) },
        { label: D.label(before), align: 'right', cell: (r) => money.format(r.before) },
        { label: 'Change', align: 'right', cell: (r) => (r.before > 0 ? change(r.now, r.before) : '–') },
      ], rows));
  }

  function render() {
    const { state, period } = BT.app;
    if (!state.departments.length || !state.transactions.length) {
      return [parts.pageHeader('Analytics'), parts.empty('Nothing to chart yet', 'Add departments and record some transactions first.',
        h('a', { class: 'button primary', href: '#/departments' }, 'Go to departments'))];
    }
    const rows = calc.departmentRows(state, period);
    const months = calc.knownMonths(state, D.today()).slice(-12);
    const quarters = [...new Set(months.map(D.quarterOf))];
    const byUse = [...rows].sort((a, b) => (b.used ?? -1) - (a.used ?? -1));

    return [
      parts.pageHeader('Analytics', parts.periodPicker(period, BT.app.setPeriod)),
      h('div', { class: 'columns' },
        rows.some((r) => r.expense > 0)
          ? charts.spendingPie(rows, D.label(period))
          : h('section', { class: 'panel' }, h('h2', {}, 'Spending by department'), h('p', { class: 'muted' }, `No expenses recorded for ${D.label(period)}.`)),
        charts.budgetBars(rows, D.label(period))),
      h('section', { class: 'panel' }, h('h2', {}, `Budget utilisation, ${D.label(period)}`),
        parts.railList(byUse, state.settings.thresholds, period), parts.railKey(state.settings.thresholds)),
      comparison(state, period),
      h('div', { class: 'columns' },
        charts.flow('Monthly income and expenses', calc.series(state, 'month', months)),
        charts.flow('Quarterly income and expenses', calc.series(state, 'quarter', quarters), 'bar')),
    ];
  }

  BT.views.analytics = { title: 'Analytics', render };
})((globalThis.BT = globalThis.BT || {}));

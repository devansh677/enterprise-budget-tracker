(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { money, dates: D, calc, parts, forms } = BT;

  const periodName = (value) => D.label({ type: value.includes('Q') ? 'quarter' : 'month', value });

  function render() {
    const { state, period } = BT.app;
    const add = h('button', { type: 'button', class: 'button primary', 'data-focus': 'add-department', onclick: () => forms.department() }, 'Add department');
    if (!state.departments.length) {
      return [parts.pageHeader('Departments and budgets'), parts.empty('No departments yet', 'Add a department, then set its monthly or quarterly budget.', add)];
    }
    const rows = calc.departmentRows(state, period);
    const quarters = period.type === 'month' ? [D.quarterOf(period.value)]
      : period.type === 'quarter' ? [period.value] : [1, 2, 3, 4].map((q) => `${period.value}-Q${q}`);
    const clashes = state.departments.flatMap((d) => quarters
      .filter((q) => calc.monthsExceedQuarter(state, d.id, q))
      .map((q) => `${d.name}'s monthly budgets add up to more than its ${periodName(q)} budget.`));

    // At the start of a month, offer last month's figures instead of typing them all again.
    const before = D.previous(period);
    const canCopy = period.type === 'month' && rows.some((r) => r.budget === null && calc.budgetFor(state, r.department.id, before) !== null);

    return [
      parts.pageHeader('Departments and budgets', parts.periodPicker(period, BT.app.setPeriod), add),
      canCopy && h('p', { class: 'message' }, `Some departments have no budget for ${D.label(period)}. `,
        h('button', { type: 'button', class: 'link', onclick: () => forms.run((draft) => BT.actions.copyBudgets(draft, period.value), `Budgets copied from ${D.label(before)}`) }, `Copy the ${D.label(before)} budgets`)),
      clashes.map((text) => h('p', { class: 'message warning' }, text)),
      h('div', { class: 'panel flush' }, parts.table(`Department budgets for ${D.label(period)}`, [
        { label: 'Department', cell: (r) => [parts.transactionsLink({ departmentId: r.department.id, ...D.range(period) }, 'name-link', r.department.name), r.department.head && h('span', { class: 'sub' }, r.department.head),
          h('span', { class: 'only-small sub' }, r.budget === null ? 'No budget' : `${money.format(r.expense)} of ${money.format(r.budget)}`)] },
        { label: 'Budget', align: 'right', class: 'hide-small', cell: (r) => parts.amount(r.budget) },
        { label: 'Spent', align: 'right', class: 'hide-small', cell: (r) => money.format(r.expense) },
        { label: 'Remaining', align: 'right', class: 'hide-medium', cell: (r) => parts.amount(r.remaining, '–') },
        { label: 'Used', class: 'rail-cell', cell: (r) => [parts.rail(r, state.settings.thresholds), h('span', { class: 'sub' }, parts.percent(r.used)), h('span', { class: 'only-small' }, parts.badge(r.status))] },
        { label: 'Status', class: 'hide-small', cell: (r) => parts.badge(r.status) },
        { label: 'Actions', class: 'row-actions', cell: ({ department: d }) => [
          h('button', { type: 'button', class: 'button small', 'data-focus': `budget-${d.id}`, 'aria-label': `Set budget for ${d.name}`, onclick: () => forms.budget(d, period) }, 'Set budget'),
          parts.iconButton('edit', `Edit ${d.name}`, { 'data-focus': `edit-${d.id}`, onclick: () => forms.department(d) }),
          parts.iconButton('delete', `Delete ${d.name}`, { 'data-focus': `delete-${d.id}`, onclick: () => forms.deleteDepartment(d) })] },
      ], rows)),
      h('p', { class: 'hint' }, 'A quarterly budget is shared equally between its months, unless a month has its own budget.'),
      h('section', { class: 'panel' },
        h('h2', {}, 'Budget revisions'),
        state.budgetRevisions.length
          ? parts.table('Budget revisions', [
            { label: 'Department', cell: (r) => r.departmentName },
            { label: 'Period', cell: (r) => periodName(r.period) },
            { label: 'From', align: 'right', cell: (r) => parts.amount(r.from) },
            { label: 'To', align: 'right', cell: (r) => parts.amount(r.to, 'Removed') },
            { label: 'Reason', cell: (r) => r.reason || '–' },
            { label: 'Changed', cell: (r) => D.formatTime(r.at) },
          ], state.budgetRevisions.slice(0, 50))
          : h('p', { class: 'muted' }, 'Changes to budgets will be listed here.')),
    ];
  }

  BT.views.departments = { title: 'Departments and budgets', render };
})((globalThis.BT = globalThis.BT || {}));

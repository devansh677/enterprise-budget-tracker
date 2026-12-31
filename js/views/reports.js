(function (BT) {
  'use strict';
  const { h, downloadCsv } = BT.dom;
  const { money, dates: D, calc, parts, reports } = BT;

  let choice = null;

  function cell(column) {
    return (row) => {
      const value = row[column.key];
      if (column.type === 'money') return value === null ? '–' : money.format(value);
      if (column.type === 'percent') return parts.percent(value);
      if (column.type === 'status') return parts.badge(value);
      return String(value);
    };
  }

  function render() {
    const { state } = BT.app;
    if (!state.departments.length && !state.transactions.length) {
      return [parts.pageHeader('Reports'), parts.empty('Nothing to report yet', 'Add departments and transactions first.',
        h('a', { class: 'button primary', href: '#/departments' }, 'Go to departments'))];
    }
    choice = choice || { kind: 'budget', period: { type: 'year', value: D.yearOf(calc.latestMonth(state, D.today())) }, departmentId: '', categoryId: '' };
    if (!state.departments.some((d) => d.id === choice.departmentId)) choice.departmentId = '';
    if (!state.categories.some((c) => c.id === choice.categoryId)) choice.categoryId = '';
    if (choice.period.type !== 'all' && !parts.periodValues(choice.period.type).includes(choice.period.value)) {
      choice.period = { type: 'all', value: null };
    }
    const set = (changes, focus) => { Object.assign(choice, changes); BT.app.render(focus); };

    // Budgets are not split by category, so that filter does not apply here.
    const usesCategory = choice.kind !== 'budget';
    const report = reports.build(state, { ...choice, categoryId: usesCategory ? choice.categoryId : '' });
    const name = (list, id) => list.find((x) => x.id === id)?.name;
    const scope = [
      D.label(choice.period),
      choice.departmentId ? name(state.departments, choice.departmentId) : 'All departments',
      usesCategory && choice.categoryId ? name(state.categories, choice.categoryId) : null,
    ].filter(Boolean).join(', ');
    const hasData = report.rows.length > 0;

    return [
      h('div', { class: 'no-print' },
        parts.pageHeader('Reports',
          h('button', { type: 'button', class: 'button', disabled: !hasData, onclick: () => downloadCsv(`report-${choice.kind}`, reports.toCsv(report)) }, 'Download CSV'),
          h('button', { type: 'button', class: 'button primary', disabled: !hasData, onclick: () => window.print() }, 'Save as PDF')),
        h('section', { class: 'filters', 'aria-label': 'Report options' },
          h('label', {}, 'Report', h('select', { 'data-focus': 'report-kind', value: choice.kind, onchange: (e) => set({ kind: e.target.value }, 'report-kind') },
            parts.options(Object.entries(reports.KINDS)))),
          h('div', { class: 'filter' }, h('span', {}, 'Period'), parts.periodPicker(choice.period, (period) => set({ period }, 'period-type'), true)),
          h('label', {}, 'Department', h('select', { 'data-focus': 'report-department', value: choice.departmentId, onchange: (e) => set({ departmentId: e.target.value }, 'report-department') },
            parts.options([['', 'All departments'], ...state.departments.map((d) => [d.id, d.name])]))),
          usesCategory && h('label', {}, 'Category', h('select', { 'data-focus': 'report-category', value: choice.categoryId, onchange: (e) => set({ categoryId: e.target.value }, 'report-category') },
            parts.options([['', 'All categories'], ...state.categories.map((c) => [c.id, `${c.name} (${c.type})`])])))),
        h('p', { class: 'hint' }, 'For a PDF, choose "Save as PDF" as the printer in the window that opens.')),
      hasData
        ? h('article', { class: 'panel report' },
          h('header', {}, h('p', { class: 'report-org' }, state.settings.organisation), h('h2', {}, report.title), h('p', {}, scope),
            h('p', { class: 'muted' }, `Prepared ${D.formatDate(D.today())}`)),
          parts.table(report.title, report.columns.map((c) => ({ label: c.label, align: ['text', 'status'].includes(c.type) ? '' : 'right', cell: cell(c) })), report.rows, report.total))
        : parts.empty('No matching records', 'Choose a different period or clear the filters.'),
    ];
  }

  BT.views.reports = { title: 'Reports', render };
})((globalThis.BT = globalThis.BT || {}));

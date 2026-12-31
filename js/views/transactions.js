(function (BT) {
  'use strict';
  const { h, downloadCsv } = BT.dom;
  const { money, dates: D, calc, parts, forms } = BT;

  const PAGE = 25;
  const noFilters = () => ({ search: '', type: '', departmentId: '', categoryId: '', from: '', to: '', sort: 'newest' });
  let filters = noFilters();
  let page = 1;
  let moreOpen = false;

  // Used by links elsewhere, such as a department on the dashboard.
  function filterBy(next) {
    filters = { ...noFilters(), ...next };
    page = 1;
    moreOpen = false;
  }

  function render() {
    const { state } = BT.app;
    // Forget filters that point at something since deleted.
    if (!state.departments.some((d) => d.id === filters.departmentId)) filters.departmentId = '';
    if (!state.categories.some((c) => c.id === filters.categoryId)) filters.categoryId = '';

    const results = h('div', {});
    // Only the results are redrawn while typing, so the search box keeps its focus.
    const refresh = () => results.replaceChildren(...resultList(state, refresh));
    const change = (key) => (e) => {
      filters[key] = e.target.value;
      page = 1;
      refresh();
    };
    const select = (label, key, list) => h('label', {}, label,
      h('select', { 'data-focus': `filter-${key}`, value: filters[key], onchange: change(key) }, parts.options(list)));
    const categories = state.categories.map((c) => [c.id, `${c.name} (${c.type})`]);
    const setType = (value) => { filters.type = value; page = 1; refresh(); };

    refresh();
    return [
      parts.pageHeader('Transactions', parts.addButtons()),
      h('section', { class: 'filters', 'aria-label': 'Filters' },
        h('label', { class: 'grow' }, 'Search', h('input', { type: 'search', 'data-focus': 'filter-search', placeholder: 'Title, category or department', value: filters.search, oninput: change('search') })),
        h('div', { class: 'filter' }, h('span', { 'aria-hidden': 'true' }, 'Show'), parts.segmented('Show', 'type-filter', [['', 'All'], ['income', 'Income'], ['expense', 'Expenses']], filters.type, setType)),
        select('Department', 'departmentId', [['', 'All departments'], ...state.departments.map((d) => [d.id, d.name])]),
        h('details', { class: 'more-filters', open: moreOpen, ontoggle: (e) => { moreOpen = e.target.open; } },
          h('summary', { class: 'button' }, 'Category and dates'),
          h('div', { class: 'filters' },
            select('Category', 'categoryId', [['', 'All categories'], ...categories]),
            h('label', {}, 'From', h('input', { type: 'date', value: filters.from, onchange: change('from') })),
            h('label', {}, 'To', h('input', { type: 'date', value: filters.to, onchange: change('to') }))))),
      results,
    ];
  }

  // Says in words which filters are on, so hidden ones are never a surprise.
  function activeFilters(state) {
    const name = (list, id) => list.find((x) => x.id === id)?.name;
    const active = [
      filters.search && `"${filters.search}"`,
      filters.type && (filters.type === 'income' ? 'income only' : 'expenses only'),
      filters.departmentId && name(state.departments, filters.departmentId),
      filters.categoryId && name(state.categories, filters.categoryId),
      filters.from && `from ${D.formatDate(filters.from)}`,
      filters.to && `to ${D.formatDate(filters.to)}`,
    ].filter(Boolean);
    return active.length > 0 && h('p', { class: 'active-filters' }, `Filtered by ${active.join(', ')}. `,
      h('button', { type: 'button', class: 'link', onclick: () => { filters = { ...noFilters(), sort: filters.sort }; page = 1; BT.app.render('filter-search'); } }, 'Clear filters'));
  }

  function resultList(state, refresh) {
    if (filters.from && filters.to && filters.from > filters.to) {
      return [activeFilters(state), parts.empty('Check the dates', 'The "From" date is after the "To" date.')];
    }
    const rows = calc.filterTransactions(state, filters);
    if (!rows.length) {
      return [activeFilters(state), state.transactions.length
        ? parts.empty('No matching transactions', 'Change or clear the filters to see more.')
        : parts.empty('No transactions yet', 'Add income or an expense to begin.')].filter(Boolean);
    }
    const pages = Math.ceil(rows.length / PAGE);
    page = Math.min(page, pages);
    const departments = new Map(state.departments.map((d) => [d.id, d.name]));
    const categories = new Map(state.categories.map((c) => [c.id, c.name]));
    const place = (t) => departments.get(t.departmentId) || 'Whole organisation';
    const total = (type) => calc.sum(rows.filter((t) => t.type === type).map((t) => t.amount));
    const go = (to) => () => { page = to; refresh(); document.getElementById('page-status').focus(); };

    return [
      activeFilters(state),
      h('div', { class: 'result-bar' },
        h('p', { role: 'status' }, `${rows.length} transaction${rows.length === 1 ? '' : 's'}: ${money.format(total('income'))} income, ${money.format(total('expense'))} expenses`),
        h('div', { class: 'button-row' }, h('label', { class: 'inline-label' }, 'Sort by',
          h('select', { id: 'sort', value: filters.sort, onchange: (e) => { filters.sort = e.target.value; page = 1; refresh(); document.getElementById('sort').focus(); } },
            parts.options([['newest', 'Newest first'], ['oldest', 'Oldest first'], ['largest', 'Largest amount'], ['smallest', 'Smallest amount']]))),
        h('button', { type: 'button', class: 'button', onclick: () => downloadCsv('transactions', BT.reports.toCsv(BT.reports.transactionTable(state, rows))) }, 'Download CSV'))),
      h('div', { class: 'panel flush' }, parts.table('Transactions', [
        { label: 'Title', cell: (t) => [t.title, h('span', { class: 'only-small sub' }, `${D.formatDate(t.date)}, ${place(t)}, ${categories.get(t.categoryId)}`)] },
        { label: 'Date', class: 'hide-small nowrap', cell: (t) => D.formatDate(t.date) },
        { label: 'Category', class: 'hide-small', cell: (t) => categories.get(t.categoryId) },
        { label: 'Department', class: 'hide-small', cell: place },
        { label: 'Last changed', class: 'hide-medium', cell: (t) => D.formatTime(t.updatedAt) },
        { label: 'Amount', align: 'right', cell: (t) => h('span', { class: t.type }, `${t.type === 'income' ? '+' : '−'}${money.format(t.amount)}`) },
        { label: 'Actions', class: 'row-actions', cell: (t) => [
          parts.iconButton('edit', `Edit ${t.title}, ${D.formatDate(t.date)}`, { 'data-focus': `edit-${t.id}`, onclick: () => forms.transaction(t) }),
          parts.iconButton('delete', `Delete ${t.title}, ${D.formatDate(t.date)}`, { 'data-focus': `delete-${t.id}`, onclick: () => forms.deleteTransaction(t) })] },
      ], rows.slice((page - 1) * PAGE, page * PAGE))),
      pages > 1 && h('nav', { class: 'pager', 'aria-label': 'Pages' },
        h('button', { type: 'button', class: 'button', disabled: page === 1, onclick: go(page - 1) }, 'Previous'),
        h('span', { id: 'page-status', tabindex: '-1' }, `Page ${page} of ${pages}`),
        h('button', { type: 'button', class: 'button', disabled: page === pages, onclick: go(page + 1) }, 'Next')),
    ].filter(Boolean);
  }

  BT.views.transactions = { title: 'Transactions', render, filterBy };
})((globalThis.BT = globalThis.BT || {}));

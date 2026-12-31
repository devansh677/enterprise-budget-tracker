// Pieces shared by several pages: tables, status badges, budget rails, period picker.
(function (BT) {
  'use strict';
  const { h, icon } = BT.dom;
  const { money, dates: D } = BT;

  function badge(status) {
    return h('span', { class: `badge ${status}` }, BT.reports.STATUS_LABEL[status]);
  }

  const amount = (paise, empty = 'Not set') => (paise === null ? h('span', { class: 'muted' }, empty) : money.format(paise));
  const percent = (value) => (value === null ? '–' : `${value.toFixed(1)}%`);

  function pageHeader(title, ...actions) {
    return h('div', { class: 'page-header' }, h('h1', { tabindex: '-1' }, title), h('div', { class: 'actions' }, actions));
  }

  function empty(title, text, action) {
    return h('div', { class: 'empty' }, h('h2', {}, title), h('p', {}, text), action);
  }

  // columns: [{ label, align: 'right', class, cell: (row) => content }]
  function table(caption, columns, rows, footer) {
    const cells = (tag, row) => columns.map((c, i) => h(i === 0 && tag === 'td' ? 'th' : tag, {
      class: [c.align === 'right' ? 'num' : '', c.class || ''].join(' ').trim() || null,
      scope: i === 0 && tag === 'td' ? 'row' : null,
    }, c.cell(row)));
    return h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': caption },
      h('table', {},
        h('caption', { class: 'visually-hidden' }, caption),
        h('thead', {}, h('tr', {}, columns.map((c) =>
          h('th', { scope: 'col', class: [c.align === 'right' ? 'num' : '', c.class || ''].join(' ').trim() || null }, c.label)))),
        h('tbody', {}, rows.map((row) => h('tr', {}, cells('td', row)))),
        footer && h('tfoot', {}, h('tr', {}, cells('td', footer)))));
  }

  // How much of a budget is used. A full red bar means it is overspent.
  function rail(row) {
    const used = row.used ?? (row.status === 'exceeded' ? 100 : 0);
    return h('div', { class: `rail ${row.status}`, 'aria-hidden': 'true' },
      h('div', { class: 'rail-fill', style: { width: `${Math.min(used, 100)}%` } }));
  }

  // The budget table on the dashboard. Each name opens the transactions behind it.
  function budgetTable(rows, period) {
    return table(`Department budgets for ${D.label(period)}`, [
      { label: 'Department', cell: (r) => transactionsLink({ departmentId: r.department.id, ...D.range(period) }, 'name-link', r.department.name) },
      { label: 'Spent', align: 'right', cell: (r) => money.rounded(r.expense) },
      { label: 'Budget', align: 'right', class: 'hide-small', cell: (r) => amount(r.budget) },
      { label: 'Used', class: 'rail-cell', cell: (r) => h('div', { class: 'used' }, rail(r), h('span', {}, percent(r.used))) },
      { label: 'Remaining', align: 'right', class: 'hide-medium', cell: (r) => (r.remaining === null ? '–' : h('span', { class: r.remaining < 0 ? 'over' : null }, money.rounded(r.remaining))) },
      { label: 'Status', class: 'hide-small', cell: (r) => badge(r.status) },
    ], rows);
  }

  // Each rail opens the transactions behind it.
  function railList(rows, period) {
    return h('ul', { class: 'rails' }, rows.map((row) => h('li', {}, transactionsLink({ departmentId: row.department.id, ...D.range(period) }, 'rail-link',
      h('div', { class: 'rail-head' }, h('strong', {}, row.department.name, icon('next')), badge(row.status),
        h('span', { class: 'rail-percent' }, percent(row.used))),
      rail(row),
      h('div', { class: 'rail-foot' },
        row.budget === null
          ? `${money.rounded(row.expense)} spent, no budget set`
          : `${money.rounded(row.expense)} of ${money.rounded(row.budget)}`,
        row.remaining !== null && h('span', {}, row.remaining < 0
          ? `${money.rounded(-row.remaining)} over`
          : `${money.rounded(row.remaining)} left`))))));
  }

  // A link that opens the Transactions page already filtered.
  function transactionsLink(filters, className, ...content) {
    return h('a', { href: '#/transactions', class: className, onclick: () => BT.views.transactions.filterBy(filters) }, content);
  }

  function iconButton(name, label, props) {
    return h('button', { type: 'button', class: `icon-button ${name === 'delete' ? 'delete' : ''}`, 'aria-label': label, title: label, ...props }, icon(name));
  }

  function addButtons() {
    const add = (type, className) => h('button', {
      type: 'button', class: `button ${className}`, 'data-focus': `add-${type}`, onclick: () => BT.forms.transaction(null, type),
    }, icon('plus'), `Add ${type}`);
    return h('div', { class: 'add-buttons' }, add('income', ''), add('expense', 'primary'));
  }

  // A small set of choices shown side by side.
  function segmented(legend, name, list, selected, onChange) {
    return h('fieldset', { class: 'segmented' }, h('legend', { class: 'visually-hidden' }, legend),
      list.map(([value, label]) => h('label', {},
        h('input', { type: 'radio', name, value, checked: value === selected, onchange: () => onChange(value) }), h('span', {}, label))));
  }

  function railKey(thresholds) {
    return h('p', { class: 'hint' }, `Warning from ${thresholds.warning}%, critical above ${thresholds.critical}%, exceeded above ${thresholds.exceeded}%. Select a department to see its transactions.`);
  }

  function options(list, selected) {
    return list.map(([value, label]) => h('option', { value, selected: value === selected }, label));
  }

  // All months, quarters or years that have data, newest first.
  function periodValues(type, extraMonths = 0) {
    const known = BT.calc.knownMonths(BT.app.state, D.today());
    const months = D.monthRange(known[0], D.shiftMonth(known[known.length - 1], extraMonths));
    return [...new Set(months.map((m) => D.bucket(m, type)))].reverse();
  }

  // Two linked lists: the kind of period, then which one.
  function periodPicker(period, onChange, withAll = false) {
    const types = [['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year']];
    if (withAll) types.push(['all', 'All time']);
    const newest = (type) => {
      // Stay close to what was being viewed: December 2026 -> Oct–Dec 2026 -> 2026.
      const values = periodValues(type);
      const month = period.type === 'month' ? period.value
        : period.type === 'quarter' ? D.monthsInQuarter(period.value)[2]
          : `${period.value || D.yearOf(D.today())}-12`;
      const near = D.bucket(month, type);
      return values.includes(near) ? near : values[0];
    };
    // Lists run newest first, so the earlier period is the next item.
    const all = period.type === 'all' ? [] : periodValues(period.type);
    const step = (name, label, by) => {
      const value = all[all.indexOf(period.value) + by];
      return iconButton(name, label, { 'data-focus': `period-${name}`, disabled: !value, onclick: () => onChange({ type: period.type, value }) });
    };
    return h('div', { class: 'period-picker', role: 'group', 'aria-label': 'Period' },
      period.type !== 'all' && step('previous', 'Earlier period', 1),
      h('select', {
        'aria-label': 'Period type', 'data-focus': 'period-type', value: period.type,
        onchange: (e) => onChange({ type: e.target.value, value: e.target.value === 'all' ? null : newest(e.target.value) }),
      }, options(types)),
      period.type !== 'all' && h('select', {
        'aria-label': 'Period', 'data-focus': 'period-value', value: period.value,
        onchange: (e) => onChange({ type: period.type, value: e.target.value }),
      }, options(all.map((v) => [v, D.label({ type: period.type, value: v })]))),
      period.type !== 'all' && step('next', 'Later period', -1));
  }

  BT.parts = { badge, amount, percent, pageHeader, empty, table, rail, budgetTable, railList, railKey, transactionsLink, iconButton, addButtons, segmented, options, periodValues, periodPicker };
})((globalThis.BT = globalThis.BT || {}));

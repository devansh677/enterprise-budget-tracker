// Pieces shared by several pages: tables, status badges, budget rails, period picker.
(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { money, dates: D } = BT;

  const ICONS = { normal: '✓', warning: '!', critical: '!!', exceeded: '×', none: '–' };

  function badge(status) {
    return h('span', { class: `badge ${status}` },
      h('span', { class: 'badge-icon', 'aria-hidden': 'true' }, ICONS[status]), BT.reports.STATUS_LABEL[status]);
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

  // The budget rail: spending drawn against the alert levels.
  // The rail runs to 125% so an overrun visibly crosses the 100% line.
  const RAIL_MAX = 125;
  function rail(row, thresholds) {
    const at = (value) => `${(Math.min(value, RAIL_MAX) / RAIL_MAX) * 100}%`;
    const used = row.used ?? (row.status === 'exceeded' ? RAIL_MAX : 0);
    return h('div', { class: `rail ${row.status}`, 'aria-hidden': 'true' },
      h('div', { class: 'rail-fill', style: { width: at(Math.min(used, 100)) } }),
      used > 100 && h('div', { class: 'rail-over', style: { left: at(100), width: `calc(${at(used)} - ${at(100)})` } }),
      [thresholds.warning, thresholds.critical].map((t) => h('i', { class: 'rail-tick', style: { left: at(t) } })),
      h('i', { class: 'rail-tick limit', style: { left: at(100) } }));
  }

  function railList(rows, thresholds) {
    return h('ul', { class: 'rails' }, rows.map((row) => h('li', {},
      h('div', { class: 'rail-head' }, h('strong', {}, row.department.name), badge(row.status),
        h('span', { class: 'rail-percent' }, percent(row.used))),
      rail(row, thresholds),
      h('div', { class: 'rail-foot' },
        row.budget === null
          ? `${money.format(row.expense)} spent, no budget set`
          : `${money.format(row.expense)} of ${money.format(row.budget)}`,
        row.remaining !== null && h('span', {}, row.remaining < 0
          ? `${money.format(-row.remaining)} over`
          : `${money.format(row.remaining)} left`)))));
  }

  function railKey(thresholds) {
    return h('p', { class: 'hint' }, `Marks on each bar show warning (${thresholds.warning}%), critical (${thresholds.critical}%) and the full budget (100%).`);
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
    return h('div', { class: 'period-picker', role: 'group', 'aria-label': 'Period' },
      h('select', {
        'aria-label': 'Period type', 'data-focus': 'period-type', value: period.type,
        onchange: (e) => onChange({ type: e.target.value, value: e.target.value === 'all' ? null : newest(e.target.value) }),
      }, options(types)),
      period.type !== 'all' && h('select', {
        'aria-label': 'Period', 'data-focus': 'period-value', value: period.value,
        onchange: (e) => onChange({ type: period.type, value: e.target.value }),
      }, options(periodValues(period.type).map((v) => [v, D.label({ type: period.type, value: v })]))));
  }

  BT.parts = { badge, amount, percent, pageHeader, empty, table, rail, railList, railKey, options, periodValues, periodPicker };
})((globalThis.BT = globalThis.BT || {}));

(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { dates: D, parts } = BT;

  const STEP = 50;
  let shown = STEP;
  let entity = '';

  function describe(detail) {
    if (!detail.from) return `${detail.field}: ${detail.to}`;
    if (!detail.to) return `${detail.field}: ${detail.from}`;
    return `${detail.field}: ${detail.from} changed to ${detail.to}`;
  }

  function render() {
    const { state } = BT.app;
    const rows = state.changes.filter((c) => !entity || c.entity === entity);
    return [
      parts.pageHeader('Change history'),
      h('p', { class: 'intro' }, 'Every record added, edited or deleted in this browser. Budget changes are listed under Departments and budgets.'),
      h('section', { class: 'filters', 'aria-label': 'Filters' },
        h('label', {}, 'Show', h('select', { 'data-focus': 'history-entity', value: entity, onchange: (e) => { entity = e.target.value; shown = STEP; BT.app.render('history-entity'); } },
          parts.options([['', 'All changes'], ['Transaction', 'Transactions'], ['Department', 'Departments'], ['Category', 'Categories'], ['Settings', 'Settings']])))),
      rows.length
        ? h('div', { class: 'panel flush' }, parts.table('Change history', [
          { label: 'Record', cell: (c) => [c.name, h('span', { class: 'sub' }, c.entity)] },
          { label: 'Action', cell: (c) => c.action },
          { label: 'Details', cell: (c) => (c.details.length ? c.details.map((d) => h('div', {}, describe(d))) : '–') },
          { label: 'When', cell: (c) => D.formatTime(c.at) },
        ], rows.slice(0, shown)))
        : parts.empty('No changes yet', 'Add or edit a record and it will be listed here.'),
      rows.length > shown && h('button', { type: 'button', class: 'button', 'data-focus': 'history-more', onclick: () => { shown += STEP; BT.app.render('history-more'); } }, 'Show more'),
    ];
  }

  BT.views.history = { title: 'Change history', render };
})((globalThis.BT = globalThis.BT || {}));

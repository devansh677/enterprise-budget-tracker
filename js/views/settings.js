(function (BT) {
  'use strict';
  const { h, toast, download } = BT.dom;
  const { dates: D, parts, forms, actions } = BT;

  // A form that stays on the page (not in a dialog).
  function inlineForm(content, submit, onSubmit) {
    const form = h('form', {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        const result = onSubmit(forms.values(form));
        if (!result.ok) forms.showErrors(form, result.errors);
      },
    }, content, h('p', { class: 'form-error error', role: 'alert' }), h('button', { type: 'submit', class: 'button primary', 'data-focus': `submit-${submit}` }, submit));
    return form;
  }

  function general(state) {
    return h('section', { class: 'panel' }, h('h2', {}, 'General'),
      inlineForm([
        forms.field('Organisation name', h('input', { name: 'organisation', maxlength: 80, value: state.settings.organisation }), 'Shown in the sidebar and on reports.'),
        forms.field('Theme', h('select', { name: 'theme', value: state.settings.theme }, parts.options([['system', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']]))),
      ], 'Save general settings', (input) => forms.run((draft) => {
        const result = actions.saveOrganisation(draft, input);
        return result.ok ? actions.setTheme(draft, input.theme) : result;
      }, 'Settings saved')));
  }

  function alerts(state) {
    const t = state.settings.thresholds;
    const input = (name) => h('input', { name, type: 'number', min: 1, max: 200, step: 1, value: t[name] });
    return h('section', { class: 'panel' }, h('h2', {}, 'Budget alerts'),
      h('p', {}, 'Choose how much of a budget can be used before its status changes.'),
      inlineForm(h('div', { class: 'three' },
        forms.field('Warning from %', input('warning')),
        forms.field('Critical above %', input('critical')),
        forms.field('Exceeded above %', input('exceeded'))),
      'Save alert levels', (values) => forms.run((draft) => actions.saveThresholds(draft, values), 'Alert levels saved')));
  }

  function categories(state) {
    const used = new Set(state.transactions.map((t) => t.categoryId));
    const list = (type, title) => h('div', {}, h('h3', {}, title), h('ul', { class: 'plain-list' },
      state.categories.filter((c) => c.type === type).map((c) => h('li', {}, c.name,
        used.has(c.id)
          ? h('span', { class: 'muted' }, 'In use')
          : h('button', {
            type: 'button', class: 'link delete', 'data-focus': `delete-${c.id}`, 'aria-label': `Delete ${c.name}`,
            onclick: () => forms.confirmDelete({
              title: `Delete ${c.name}?`, text: 'No transactions use this category.',
              onConfirm: () => forms.run((draft) => actions.deleteCategory(draft, c.id), 'Category deleted'),
            }),
          }, 'Delete')))));
    return h('section', { class: 'panel' }, h('h2', {}, 'Categories'),
      h('div', { class: 'two' }, list('expense', 'Expense'), list('income', 'Income')),
      inlineForm(h('div', { class: 'two' },
        forms.field('New category', h('input', { name: 'name', maxlength: 40, autocomplete: 'off' })),
        forms.field('For', h('select', { name: 'type' }, parts.options([['expense', 'Expenses'], ['income', 'Income']])))),
      'Add category', (input) => forms.run((draft) => actions.addCategory(draft, input), 'Category added')));
  }

  async function restore(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const read = BT.app.store.readBackup(await file.text());
    if (!read.ok) {
      document.getElementById('restore-error').textContent = read.message;
      return;
    }
    document.getElementById('restore-error').textContent = '';
    replaceData('Restore this backup?',
      `${file.name} has ${read.state.departments.length} departments and ${read.state.transactions.length} transactions.`,
      'Restore backup', read.state, 'Backup restored');
  }

  function replaceData(title, text, submit, next, message) {
    forms.openDialog({
      title, submit, danger: true,
      content: h('p', {}, `${text} It replaces everything now in the app. Download a backup first if you want to keep it.`),
      onSubmit: () => {
        const result = BT.app.store.replace(next);
        if (result.ok) {
          BT.app.resetPeriod();
          toast(message);
        }
        return result;
      },
    });
  }

  function loadSample() {
    replaceData('Load the sample data?', 'This loads 12 months of made-up records for a demo.', 'Load sample data', BT.sample(), 'Sample data loaded');
  }

  function data() {
    const { store } = BT.app;
    const damaged = store.damagedCopy();
    const file = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true', onchange: restore });
    return h('section', { class: 'panel' }, h('h2', {}, 'Your data'),
      h('p', {}, 'Everything is stored only in this browser. Clearing the browser\'s data deletes it, so download a backup regularly.'),
      h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'button primary', onclick: () => { download(`budget-tracker-backup-${D.today()}.json`, store.backup(), 'application/json'); toast('Backup downloaded'); } }, 'Download backup'),
        h('button', { type: 'button', class: 'button', 'data-focus': 'restore', onclick: () => file.click() }, 'Restore from a backup'), file,
        damaged && h('button', { type: 'button', class: 'button', onclick: () => download('budget-tracker-damaged-copy.txt', damaged, 'text/plain') }, 'Download damaged copy')),
      h('p', { class: 'error', id: 'restore-error', role: 'alert' }),
      h('h3', {}, 'Start again'),
      h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'button', 'data-focus': 'load-sample', onclick: loadSample }, 'Load sample data'),
        h('button', { type: 'button', class: 'button danger', 'data-focus': 'erase', onclick: () => replaceData('Erase all data?', 'This removes every department, budget and transaction.', 'Erase all data', BT.store.emptyState(), 'All data erased') }, 'Erase all data')));
  }

  function render() {
    const { state } = BT.app;
    return [parts.pageHeader('Settings'), h('div', { class: 'settings' }, general(state), alerts(state), categories(state), data())];
  }

  BT.views.settings = { title: 'Settings', render };
  BT.settingsActions = { replaceData, loadSample };
})((globalThis.BT = globalThis.BT || {}));

// Dialogs and forms for adding, editing and deleting records.
(function (BT) {
  'use strict';
  const { h, toast } = BT.dom;
  const { options } = BT.parts;
  const { dates: D, money, actions } = BT;

  let fieldCount = 0;

  // A labelled control with a place for its error message.
  function field(label, control, hint) {
    const id = `field-${(fieldCount += 1)}`;
    control.id = id;
    control.setAttribute('aria-describedby', `${id}-hint ${id}-error`);
    return h('div', { class: 'field' },
      h('label', { for: id }, label), control,
      h('p', { class: 'hint', id: `${id}-hint` }, hint || ''),
      h('p', { class: 'error', id: `${id}-error` }));
  }

  // Shows each message under its field and moves to the first problem.
  function showErrors(form, errors) {
    form.querySelectorAll('.error').forEach((el) => { el.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    let first = null;
    for (const [name, message] of Object.entries(errors)) {
      const control = name === 'form' ? null : form.elements[name];
      if (control && control.id) {
        control.setAttribute('aria-invalid', 'true');
        document.getElementById(`${control.id}-error`).textContent = message;
        first = first || control;
      } else {
        form.querySelector('.form-error').textContent = message;
      }
    }
    if (first) first.focus();
  }

  const values = (form) => Object.fromEntries(new FormData(form));

  // onSubmit(values, form) returns an action result. The dialog closes when it is ok.
  function openDialog({ title, content, submit, danger = false, onSubmit, another }) {
    const form = h('form', {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        const result = onSubmit(values(form), form);
        if (result.ok && another && e.submitter?.value === 'another') {
          showErrors(form, {});
          another(form);
        } else if (result.ok) dialog.close();
        else showErrors(form, result.errors);
      },
    },
    h('h2', { id: 'dialog-title' }, title), content,
    h('p', { class: 'form-error error', role: 'alert' }),
    h('div', { class: 'dialog-actions' },
      h('button', { type: 'button', class: 'button', onclick: () => dialog.close() }, 'Cancel'),
      another && h('button', { type: 'submit', class: 'button', value: 'another' }, 'Save and add another'),
      h('button', { type: 'submit', class: `button ${danger ? 'danger' : 'primary'}` }, submit)));

    const opener = document.activeElement?.dataset?.focus;
    const dialog = h('dialog', {
      'aria-labelledby': 'dialog-title',
      onclose: () => {
        dialog.remove();
        BT.app.restoreFocus(opener);
      },
    }, form);
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }

  function confirmDelete({ title, text, extra, onConfirm }) {
    openDialog({ title, content: [h('p', {}, text), extra], submit: 'Delete', danger: true, onSubmit: onConfirm });
  }

  function run(action, message) {
    const result = BT.app.store.update(action);
    if (result.ok) toast(message);
    return result;
  }

  function transaction(existing, type = 'expense') {
    const state = BT.app.state;
    if (!existing && type === 'expense' && !state.departments.length) {
      toast('Add a department first, so the expense can be assigned to it.');
      location.hash = '#/departments';
      return;
    }
    const t = existing || { type, title: '', amount: null, categoryId: '', departmentId: '', date: D.today() };
    let duplicateShownFor = null;

    const category = h('select', { name: 'categoryId' });
    const department = h('select', { name: 'departmentId' });
    const amount = h('input', { name: 'amount', class: 'amount-input', inputmode: 'decimal', autocomplete: 'off', autofocus: true, value: t.amount === null ? '' : money.toDecimal(t.amount) });
    const date = h('input', { type: 'date', name: 'date', max: D.today(), value: t.date });
    const impact = h('div', { class: 'impact', role: 'status' });
    let chosenType = t.type;

    // Shows what the expense would do to the budget while there is still time to change it.
    const preview = () => {
      const paise = money.parse(amount.value);
      if (chosenType !== 'expense' || !paise || !department.value || !D.isValid(date.value)) {
        impact.replaceChildren();
        return;
      }
      const now = BT.app.state;
      const result = BT.calc.budgetImpact(now, { departmentId: department.value, amount: paise, date: date.value, excludeId: existing?.id });
      const name = now.departments.find((d) => d.id === department.value).name;
      if (result.budget === null) {
        impact.replaceChildren(h('p', {}, `${name} has no budget for ${D.label(result.period)}.`));
        return;
      }
      impact.replaceChildren(
        h('div', { class: 'rail-head' }, h('strong', {}, `${name}, ${D.label(result.period)}`), BT.parts.badge(result.status),
          h('span', { class: 'rail-percent' }, BT.parts.percent(result.used))),
        BT.parts.rail(result, now.settings.thresholds),
        h('p', {}, `Was ${BT.parts.percent(result.usedBefore)}. This leaves the department ${result.remaining < 0
          ? `${money.format(-result.remaining)} over budget.` : `with ${money.format(result.remaining)}.`}`));
    };

    // Categories depend on the type, and only income may belong to the whole organisation.
    const fill = (chosen, categoryId, departmentId) => {
      category.replaceChildren(...options([['', 'Choose a category'],
        ...state.categories.filter((c) => c.type === chosen).map((c) => [c.id, c.name])], categoryId));
      department.replaceChildren(...options([['', chosen === 'income' ? 'Whole organisation' : 'Choose a department'],
        ...state.departments.map((d) => [d.id, d.name])], departmentId));
    };
    fill(t.type, t.categoryId, t.departmentId || '');
    [department, date].forEach((el) => el.addEventListener('change', preview));
    amount.addEventListener('input', preview);
    preview();
    const saved = h('p', { class: 'saved', role: 'status' });

    openDialog({
      title: existing ? 'Edit transaction' : 'Add transaction',
      submit: existing ? 'Save changes' : 'Add transaction',
      content: h('div', { class: 'form-grid' },
        h('div', { class: 'wide' }, BT.parts.segmented('Type', 'type', [['expense', 'Expense'], ['income', 'Income']], t.type, (type) => {
          chosenType = type;
          fill(type, '', department.value);
          preview();
        })),
        h('div', { class: 'wide' }, field('Amount in ₹', amount)),
        h('div', { class: 'wide' }, field('Title', h('input', { name: 'title', maxlength: 100, value: t.title, autocomplete: 'off' }), 'What it was for, such as "Cloud hosting".')),
        field('Category', category),
        field('Department', department),
        h('div', { class: 'wide' }, field('Date', date)),
        h('div', { class: 'wide' }, impact, saved)),
      // Keeps the type, category, department and date, which are often the same for a stack of bills.
      another: !existing && ((form) => {
        saved.textContent = `Saved "${form.elements.title.value.trim()}". Add the next one.`;
        form.elements.title.value = '';
        amount.value = '';
        preview();
        amount.focus();
      }),
      onSubmit: (input, form) => {
        const key = JSON.stringify(input);
        const result = BT.app.store.update((draft) =>
          actions.saveTransaction(draft, { ...input, id: existing?.id }, { allowDuplicate: duplicateShownFor === key }));
        const button = form.querySelector('[type=submit].primary');
        saved.textContent = '';
        if (result.duplicate) {
          duplicateShownFor = key;
          button.textContent = 'Save anyway';
          return { ok: false, errors: { form: 'A transaction with the same title, amount, date and department already exists. Save it anyway?' } };
        }
        button.textContent = existing ? 'Save changes' : 'Add transaction';
        if (result.ok) toast(existing ? 'Changes saved' : 'Transaction added');
        return result;
      },
    });
  }

  function deleteTransaction(t) {
    confirmDelete({
      title: 'Delete this transaction?',
      text: `${t.title}, ${money.format(t.amount)}, ${D.formatDate(t.date)}. This cannot be undone, but the deletion is kept in the change history.`,
      onConfirm: () => run((draft) => actions.deleteTransaction(draft, t.id), 'Transaction deleted'),
    });
  }

  function department(existing) {
    openDialog({
      title: existing ? 'Edit department' : 'Add department',
      submit: existing ? 'Save changes' : 'Add department',
      content: [
        field('Department name', h('input', { name: 'name', maxlength: 60, value: existing?.name || '', autocomplete: 'off', autofocus: true })),
        field('Department head (optional)', h('input', { name: 'head', maxlength: 60, value: existing?.head || '', autocomplete: 'off' })),
      ],
      onSubmit: (input) => run((draft) => actions.saveDepartment(draft, { ...input, id: existing?.id }),
        existing ? 'Changes saved' : 'Department added'),
    });
  }

  function deleteDepartment(d) {
    const state = BT.app.state;
    const count = state.transactions.filter((t) => t.departmentId === d.id).length;
    const others = state.departments.filter((o) => o.id !== d.id);
    if (count && !others.length) {
      toast(`${d.name} has transactions. Add another department to move them to first.`);
      return;
    }
    confirmDelete({
      title: `Delete ${d.name}?`,
      text: count
        ? `Its budgets will be removed. Choose where its ${count} transaction${count === 1 ? '' : 's'} should go.`
        : 'Its budgets will be removed. This cannot be undone.',
      extra: count > 0 && field('Move transactions to', h('select', { name: 'moveTo' },
        options([['', 'Choose a department'], ...others.map((o) => [o.id, o.name])]))),
      onConfirm: (input) => run((draft) => actions.deleteDepartment(draft, d.id, input.moveTo), 'Department deleted'),
    });
  }

  function budget(d, period) {
    const state = BT.app.state;
    const type = period.type === 'month' ? 'month' : 'quarter';
    const value = period.type === 'year' ? D.quarterOf(D.today()) : period.value;
    const own = (p) => {
      const current = BT.calc.ownBudget(state, d.id, p);
      return current === null ? '' : money.toDecimal(current);
    };
    const amount = h('input', { name: 'amount', inputmode: 'decimal', autocomplete: 'off', value: own(value), autofocus: true });
    const periods = h('select', { name: 'period', onchange: (e) => { amount.value = own(e.target.value); } });
    // Budgets can be planned up to a year ahead.
    const fill = (kind, selected) => periods.replaceChildren(...options(
      BT.parts.periodValues(kind, 12).map((v) => [v, D.label({ type: kind, value: v })]), selected));
    fill(type, value);

    openDialog({
      title: `Set budget for ${d.name}`,
      submit: 'Save budget',
      content: h('div', { class: 'form-grid' },
        field('Budget for a', h('select', {
          name: 'kind', value: type,
          onchange: (e) => {
            fill(e.target.value, e.target.value === 'month' ? D.monthOf(D.today()) : D.quarterOf(D.today()));
            amount.value = own(periods.value);
          },
        }, options([['month', 'Month'], ['quarter', 'Quarter']]))),
        field('Period', periods),
        h('div', { class: 'wide' }, field('Amount in ₹', amount, 'Leave this empty to remove the budget.')),
        h('div', { class: 'wide' }, field('Reason for the change (optional)', h('input', { name: 'reason', maxlength: 120, autocomplete: 'off' })))),
      onSubmit: (input) => run((draft) => actions.setBudget(draft, { ...input, departmentId: d.id }), 'Budget saved'),
    });
  }

  BT.forms = { field, showErrors, values, run, openDialog, confirmDelete, transaction, deleteTransaction, department, deleteDepartment, budget };
})((globalThis.BT = globalThis.BT || {}));

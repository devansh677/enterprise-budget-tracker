// The only functions that change data. Each one checks its input first, then
// edits the draft state it is given and records the change.
// They return { ok: true, ... } or { ok: false, errors: { field: message } }.
(function (BT) {
  'use strict';
  const D = BT.dates;
  const M = BT.money;

  const COLOURS = 8;
  const MAX_CHANGES = 2000; // older history is dropped so storage does not fill up

  let counter = 0;
  function newId(prefix) {
    counter += 1;
    return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }
  const now = () => new Date().toISOString();
  const clean = (text) => String(text ?? '').trim().replace(/\s+/g, ' ');
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const fail = (errors) => ({ ok: false, errors });

  function log(state, action, entity, name, details = []) {
    state.changes.unshift({ id: newId('chg'), at: now(), action, entity, name, details });
    state.changes.length = Math.min(state.changes.length, MAX_CHANGES);
  }

  // Lists the fields whose value changed, for the history page.
  function differences(before, after, labels, show = (key, value) => value) {
    return Object.keys(labels)
      .filter((key) => before[key] !== after[key])
      .map((key) => ({ field: labels[key], from: show(key, before[key]), to: show(key, after[key]) }));
  }

  // ---- Departments ----

  function saveDepartment(state, input) {
    const name = clean(input.name);
    const head = clean(input.head);
    const errors = {};
    if (!name) errors.name = 'Enter a department name.';
    else if (name.length > 60) errors.name = 'Keep the name under 60 characters.';
    else if (state.departments.some((d) => d.id !== input.id && same(d.name, name))) {
      errors.name = 'Another department already has this name.';
    }
    if (head.length > 60) errors.head = 'Keep the name under 60 characters.';
    if (Object.keys(errors).length) return fail(errors);

    if (!input.id) {
      const usedColours = state.departments.map((d) => d.colour);
      const free = [...Array(COLOURS).keys()].find((c) => !usedColours.includes(c));
      const department = { id: newId('dep'), name, head, colour: free ?? null, createdAt: now(), updatedAt: now() };
      state.departments.push(department);
      log(state, 'Added', 'Department', name);
      return { ok: true, record: department };
    }
    const department = state.departments.find((d) => d.id === input.id);
    if (!department) return fail({ form: 'This department no longer exists.' });
    const changed = differences(department, { name, head }, { name: 'Name', head: 'Head' });
    if (changed.length) {
      Object.assign(department, { name, head, updatedAt: now() });
      log(state, 'Edited', 'Department', name, changed);
    }
    return { ok: true, record: department };
  }

  // Transactions are never lost with a department: they must move to another one.
  function deleteDepartment(state, id, moveToId) {
    const department = state.departments.find((d) => d.id === id);
    if (!department) return fail({ form: 'This department no longer exists.' });
    const owned = state.transactions.filter((t) => t.departmentId === id);
    const target = state.departments.find((d) => d.id === moveToId && d.id !== id);
    if (owned.length && !target) return fail({ moveTo: 'Choose a department to receive the transactions.' });

    for (const t of owned) {
      t.departmentId = target.id;
      t.updatedAt = now();
    }
    state.departments = state.departments.filter((d) => d.id !== id);
    state.budgets = state.budgets.filter((b) => b.departmentId !== id);
    const details = owned.length ? [{ field: 'Transactions moved', from: String(owned.length), to: target.name }] : [];
    log(state, 'Deleted', 'Department', department.name, details);
    return { ok: true };
  }

  // ---- Budgets ----

  // An empty amount removes the budget for that month or quarter.
  function setBudget(state, input) {
    const { departmentId, period } = input;
    const reason = clean(input.reason);
    const department = state.departments.find((d) => d.id === departmentId);
    const errors = {};
    if (!department) errors.departmentId = 'Choose a department.';
    if (!/^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/.test(period || '')) errors.period = 'Choose a month or quarter.';
    const blank = clean(input.amount) === '';
    const amount = blank ? null : M.parse(input.amount);
    if (!blank && amount === null) errors.amount = 'Enter an amount such as 250000 or 2,50,000.50 (up to ₹1,000 crore).';
    if (reason.length > 120) errors.reason = 'Keep the reason under 120 characters.';
    if (Object.keys(errors).length) return fail(errors);

    const existing = state.budgets.find((b) => b.departmentId === departmentId && b.period === period);
    const from = existing ? existing.amount : null;
    if (from === amount) return { ok: true };

    // Replacing the list (not editing it) tells the calculations to refresh their index.
    state.budgets = state.budgets.filter((b) => b !== existing);
    if (amount !== null) state.budgets.push({ id: existing?.id || newId('bud'), departmentId, period, amount, updatedAt: now() });
    state.budgetRevisions.unshift({
      id: newId('rev'), departmentId, departmentName: department.name, period, from, to: amount, reason, at: now(),
    });
    return { ok: true };
  }

  // Gives every department without a budget this month the same figure as the month before.
  function copyBudgets(state, month) {
    const before = { type: 'month', value: D.shiftMonth(month, -1) };
    const missing = state.departments
      .filter((d) => BT.calc.budgetFor(state, d.id, { type: 'month', value: month }) === null)
      .map((d) => ({ d, amount: BT.calc.budgetFor(state, d.id, before) }))
      .filter((x) => x.amount !== null);
    if (!missing.length) return fail({ form: 'There are no budgets to copy.' });
    for (const { d, amount } of missing) {
      setBudget(state, { departmentId: d.id, period: month, amount: M.toDecimal(amount), reason: `Copied from ${D.label(before)}` });
    }
    return { ok: true, count: missing.length };
  }

  // ---- Transactions ----

  function findDuplicate(state, t) {
    return state.transactions.find((o) =>
      o.id !== t.id && o.type === t.type && o.amount === t.amount && o.date === t.date &&
      o.departmentId === t.departmentId && same(o.title, t.title));
  }

  function saveTransaction(state, input, { today = D.today(), allowDuplicate = false } = {}) {
    const record = {
      id: input.id || null,
      type: input.type,
      title: clean(input.title),
      amount: M.parse(input.amount),
      categoryId: input.categoryId,
      departmentId: input.departmentId || null,
      date: input.date,
    };
    const errors = {};
    if (!['income', 'expense'].includes(record.type)) errors.type = 'Choose income or expense.';
    if (!record.title) errors.title = 'Enter a title.';
    else if (record.title.length > 100) errors.title = 'Keep the title under 100 characters.';
    if (record.amount === null) errors.amount = 'Enter an amount such as 12500 or 12,500.50 (up to ₹1,000 crore).';
    else if (record.amount === 0) errors.amount = 'The amount must be more than zero.';
    const category = state.categories.find((c) => c.id === record.categoryId);
    if (!category || category.type !== record.type) errors.categoryId = 'Choose a category.';
    if (record.type === 'expense' && !record.departmentId) errors.departmentId = 'Choose the department that spent this.';
    else if (record.departmentId && !state.departments.some((d) => d.id === record.departmentId)) {
      errors.departmentId = 'Choose a department from the list.';
    }
    if (!D.isValid(record.date)) errors.date = 'Enter a valid date.';
    else if (record.date > today) errors.date = 'The date cannot be in the future.';
    if (Object.keys(errors).length) return fail(errors);

    if (!allowDuplicate && findDuplicate(state, record)) return { ok: false, duplicate: true, errors: {} };

    if (!record.id) {
      Object.assign(record, { id: newId('txn'), createdAt: now(), updatedAt: now() });
      state.transactions.push(record);
      log(state, 'Added', 'Transaction', record.title, [{ field: 'Amount', from: '', to: M.format(record.amount) }]);
      return { ok: true, record };
    }
    const existing = state.transactions.find((t) => t.id === record.id);
    if (!existing) return fail({ form: 'This transaction no longer exists.' });
    const labels = { type: 'Type', title: 'Title', amount: 'Amount', categoryId: 'Category', departmentId: 'Department', date: 'Date' };
    const show = (key, value) => {
      if (key === 'amount') return M.format(value);
      if (key === 'date') return D.formatDate(value);
      if (key === 'categoryId') return state.categories.find((c) => c.id === value)?.name || 'Unknown';
      if (key === 'departmentId') return state.departments.find((d) => d.id === value)?.name || 'Whole organisation';
      return value;
    };
    const changed = differences(existing, record, labels, show);
    if (changed.length) {
      Object.assign(existing, record, { updatedAt: now() });
      log(state, 'Edited', 'Transaction', record.title, changed);
    }
    return { ok: true, record: existing };
  }

  function deleteTransaction(state, id) {
    const existing = state.transactions.find((t) => t.id === id);
    if (!existing) return fail({ form: 'This transaction no longer exists.' });
    state.transactions = state.transactions.filter((t) => t.id !== id);
    log(state, 'Deleted', 'Transaction', existing.title, [{ field: 'Amount', from: M.format(existing.amount), to: '' }]);
    return { ok: true };
  }

  // ---- Categories and settings ----

  function addCategory(state, input) {
    const name = clean(input.name);
    if (!['income', 'expense'].includes(input.type)) return fail({ type: 'Choose income or expense.' });
    if (!name) return fail({ name: 'Enter a category name.' });
    if (name.length > 40) return fail({ name: 'Keep the name under 40 characters.' });
    if (state.categories.some((c) => c.type === input.type && same(c.name, name))) {
      return fail({ name: 'This category already exists.' });
    }
    state.categories.push({ id: newId('cat'), name, type: input.type });
    log(state, 'Added', 'Category', name);
    return { ok: true };
  }

  function deleteCategory(state, id) {
    const category = state.categories.find((c) => c.id === id);
    if (!category) return fail({ form: 'This category no longer exists.' });
    if (state.transactions.some((t) => t.categoryId === id)) {
      return fail({ form: `${category.name} is used by transactions, so it cannot be deleted.` });
    }
    state.categories = state.categories.filter((c) => c.id !== id);
    log(state, 'Deleted', 'Category', category.name);
    return { ok: true };
  }

  function saveThresholds(state, input) {
    const next = {};
    const errors = {};
    for (const key of ['warning', 'critical', 'exceeded']) {
      next[key] = Number(input[key]);
      if (String(input[key] ?? '').trim() === '' || !Number.isInteger(next[key]) || next[key] < 1 || next[key] > 200) {
        errors[key] = 'Enter a whole number from 1 to 200.';
      }
    }
    if (!Object.keys(errors).length) {
      if (next.critical <= next.warning) errors.critical = 'Critical must be higher than warning.';
      if (next.exceeded < next.critical) errors.exceeded = 'Exceeded cannot be lower than critical.';
    }
    if (Object.keys(errors).length) return fail(errors);
    const changed = differences(state.settings.thresholds, next, { warning: 'Warning %', critical: 'Critical %', exceeded: 'Exceeded %' });
    if (changed.length) log(state, 'Edited', 'Settings', 'Alert thresholds', changed);
    state.settings.thresholds = next;
    return { ok: true };
  }

  function saveOrganisation(state, input) {
    const name = clean(input.organisation);
    if (!name) return fail({ organisation: 'Enter an organisation name.' });
    if (name.length > 80) return fail({ organisation: 'Keep the name under 80 characters.' });
    state.settings.organisation = name;
    return { ok: true };
  }

  function setTheme(state, theme) {
    if (!['light', 'dark', 'system'].includes(theme)) return fail({ theme: 'Choose a theme from the list.' });
    state.settings.theme = theme;
    return { ok: true };
  }

  BT.actions = {
    newId, saveDepartment, deleteDepartment, setBudget, copyBudgets, findDuplicate, saveTransaction, deleteTransaction,
    addCategory, deleteCategory, saveThresholds, saveOrganisation, setTheme,
  };
})((globalThis.BT = globalThis.BT || {}));

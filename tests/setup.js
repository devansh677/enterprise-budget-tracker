// Loads the app's logic files in the same order as index.html.
for (const f of ['core/money', 'core/dates', 'core/calc', 'core/reports', 'core/actions', 'core/store', 'data/sample']) {
  require(`../js/${f}.js`);
}

// A stand-in for LocalStorage. Set `full` to imitate a full browser.
class FakeStorage {
  constructor(items = {}) { this.items = { ...items }; this.full = false; }
  getItem(key) { return this.items[key] ?? null; }
  setItem(key, value) {
    if (this.full) throw new Error('QuotaExceededError');
    this.items[key] = String(value);
  }
}

// A small state: two departments, ready for budgets and transactions.
function twoDepartments() {
  const state = BT.store.emptyState();
  const a = BT.actions.saveDepartment(state, { name: 'Engineering' }).record;
  const b = BT.actions.saveDepartment(state, { name: 'Marketing' }).record;
  const spend = (departmentId, amount, date, extra = {}) => BT.actions.saveTransaction(state, {
    type: 'expense', title: 'Test', amount, categoryId: 'cat_expense_1', departmentId, date, ...extra,
  }, { today: '2026-12-31', allowDuplicate: true });
  return { state, a, b, spend };
}

module.exports = { BT: globalThis.BT, FakeStorage, twoDepartments };

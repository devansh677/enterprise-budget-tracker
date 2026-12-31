const test = require('node:test');
const assert = require('node:assert/strict');
const { BT, twoDepartments } = require('./setup');
const { actions } = BT;

const expense = (departmentId, extra = {}) => ({
  type: 'expense', title: 'Laptop', amount: '50,000', categoryId: 'cat_expense_5', departmentId, date: '2026-12-10', ...extra,
});
const TODAY = { today: '2026-12-31' };

test('transactions: invalid entries are blocked with a message for each field', () => {
  const { state, a } = twoDepartments();
  const errorsFor = (extra) => Object.keys(actions.saveTransaction(state, expense(a.id, extra), TODAY).errors);
  assert.deepEqual(errorsFor({ title: '   ' }), ['title']);
  assert.deepEqual(errorsFor({ amount: '-10' }), ['amount']);
  assert.deepEqual(errorsFor({ amount: '0' }), ['amount']);
  assert.deepEqual(errorsFor({ date: '2027-01-01' }), ['date']);
  assert.deepEqual(errorsFor({ date: '2026-02-30' }), ['date']);
  assert.deepEqual(errorsFor({ departmentId: '' }), ['departmentId']);
  assert.deepEqual(errorsFor({ categoryId: 'cat_income_1' }), ['categoryId']);
  assert.equal(state.transactions.length, 0);
});

test('transactions: a duplicate needs confirmation', () => {
  const { state, a } = twoDepartments();
  assert.equal(actions.saveTransaction(state, expense(a.id), TODAY).ok, true);
  const second = actions.saveTransaction(state, expense(a.id, { title: 'laptop ' }), TODAY);
  assert.equal(second.duplicate, true);
  assert.equal(state.transactions.length, 1);
  assert.equal(actions.saveTransaction(state, expense(a.id), { ...TODAY, allowDuplicate: true }).ok, true);
  assert.equal(state.transactions.length, 2);
});

test('transactions: edits record what changed, and an unchanged save records nothing', () => {
  const { state, a, b } = twoDepartments();
  const { record } = actions.saveTransaction(state, expense(a.id), TODAY);
  const before = state.changes.length;
  actions.saveTransaction(state, expense(a.id, { id: record.id }), TODAY);
  assert.equal(state.changes.length, before);
  actions.saveTransaction(state, expense(b.id, { id: record.id, amount: '60000' }), TODAY);
  assert.deepEqual(state.changes[0].details, [
    { field: 'Amount', from: '₹50,000', to: '₹60,000' },
    { field: 'Department', from: 'Engineering', to: 'Marketing' },
  ]);
  assert.equal(state.transactions.length, 1);
  actions.deleteTransaction(state, record.id);
  assert.equal(state.transactions.length, 0);
  assert.equal(state.changes[0].action, 'Deleted');
});

test('departments: names are required and unique', () => {
  const { state } = twoDepartments();
  assert.ok(actions.saveDepartment(state, { name: '' }).errors.name);
  assert.ok(actions.saveDepartment(state, { name: ' engineering ' }).errors.name);
});

test('departments: deleting one never loses its transactions', () => {
  const { state, a, b } = twoDepartments();
  actions.saveTransaction(state, expense(a.id), TODAY);
  actions.setBudget(state, { departmentId: a.id, period: '2026-12', amount: '1000' });
  assert.ok(actions.deleteDepartment(state, a.id).errors.moveTo);
  assert.ok(actions.deleteDepartment(state, a.id, a.id).errors.moveTo);
  assert.equal(state.departments.length, 2);
  assert.equal(actions.deleteDepartment(state, a.id, b.id).ok, true);
  assert.equal(state.transactions[0].departmentId, b.id);
  assert.equal(state.budgets.length, 0);
});

test('budgets: every change is kept as a revision', () => {
  const { state, a } = twoDepartments();
  const set = (amount, reason) => actions.setBudget(state, { departmentId: a.id, period: '2026-12', amount, reason });
  set('1000');
  set('1500', 'New hire');
  set('1500'); // no change
  set('');
  assert.deepEqual(state.budgetRevisions.map((r) => [r.from, r.to]), [[150000, null], [100000, 150000], [null, 100000]]);
  assert.equal(state.budgetRevisions[1].reason, 'New hire');
  assert.equal(state.budgets.length, 0);
  assert.ok(set('lots').errors.amount);
  assert.ok(actions.setBudget(state, { departmentId: a.id, period: '2026-13', amount: '5' }).errors.period);
});

test('settings: thresholds must be in order', () => {
  const { state } = twoDepartments();
  assert.equal(actions.saveThresholds(state, { warning: '60', critical: '80', exceeded: '100' }).ok, true);
  assert.equal(state.settings.thresholds.warning, 60);
  assert.ok(actions.saveThresholds(state, { warning: '90', critical: '80', exceeded: '100' }).errors.critical);
  assert.ok(actions.saveThresholds(state, { warning: '', critical: '80', exceeded: '100' }).errors.warning);
});

test('settings: a category in use cannot be deleted', () => {
  const { state, a } = twoDepartments();
  actions.saveTransaction(state, expense(a.id), TODAY);
  assert.equal(actions.deleteCategory(state, 'cat_expense_5').ok, false);
  assert.equal(actions.deleteCategory(state, 'cat_expense_7').ok, true);
  assert.ok(actions.addCategory(state, { name: 'travel', type: 'expense' }).errors.name);
});

test('budgets: copying last month fills only the gaps', () => {
  const { state, a, b } = twoDepartments();
  actions.setBudget(state, { departmentId: a.id, period: '2026-12', amount: '1000.50' });
  actions.setBudget(state, { departmentId: b.id, period: '2026-Q4', amount: '300' });
  actions.setBudget(state, { departmentId: a.id, period: '2027-01', amount: '5' });
  assert.equal(actions.copyBudgets(state, '2027-01').count, 1);
  assert.equal(BT.calc.ownBudget(state, a.id, '2027-01'), 500);
  assert.equal(BT.calc.ownBudget(state, b.id, '2027-01'), 10000);
  assert.equal(actions.copyBudgets(state, '2027-01').ok, false);
});

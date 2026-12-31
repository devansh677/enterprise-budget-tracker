const test = require('node:test');
const assert = require('node:assert/strict');
const { BT, FakeStorage, twoDepartments } = require('./setup');
const { store, reports, actions } = BT;

const open = (storage) => {
  const s = store.createStore(storage, () => BT.sample('2026-12-31'));
  s.load();
  return s;
};

test('store: changes survive a reload', () => {
  const storage = new FakeStorage();
  open(storage).update((d) => actions.saveDepartment(d, { name: 'Legal' }));
  assert.ok(open(storage).state.departments.some((d) => d.name === 'Legal'));
});

test('store: a failed action or a full browser changes nothing', () => {
  const storage = new FakeStorage();
  const s = open(storage);
  const before = JSON.stringify(s.state);
  s.update((d) => { d.departments = []; return { ok: false, errors: {} }; });
  storage.full = true;
  const result = s.update((d) => actions.saveDepartment(d, { name: 'Legal' }));
  assert.match(result.errors.form, /could not save/);
  assert.equal(JSON.stringify(s.state), before);
});

test('store: unreadable data is set aside, not lost', () => {
  const storage = new FakeStorage({ [store.KEY]: '{"version":1, broken' });
  const s = open(storage);
  assert.equal(s.problem, 'damaged');
  assert.equal(s.state.departments.length, 0);
  assert.equal(s.damagedCopy(), '{"version":1, broken');
});

test('store: damaged records are dropped and the good ones kept', () => {
  const state = BT.sample('2026-12-31');
  const count = state.transactions.length;
  state.transactions[0].amount = 'free';
  state.transactions[1].departmentId = 'missing';
  state.transactions[2].id = state.transactions[3].id;
  const s = open(new FakeStorage({ [store.KEY]: JSON.stringify(state) }));
  assert.equal(s.problem, 'repaired');
  assert.equal(s.dropped, 3);
  assert.equal(s.state.transactions.length, count - 3);
});

test('store: a backup restores exactly, and other files are refused', () => {
  const s = open(new FakeStorage());
  const read = s.readBackup(s.backup());
  assert.equal(read.ok, true);
  assert.deepEqual(read.state, s.state);
  for (const bad of ['', 'hello', '[]', 'null', '{"app":"other","data":{}}', '{"app":"budget-tracker"}']) {
    assert.equal(s.readBackup(bad).ok, false, bad);
  }
});

test('reports: every type adds up to the same spending', () => {
  const state = BT.sample('2026-12-31');
  const period = { type: 'year', value: '2026' };
  const expected = BT.calc.totals(state, period).expense;
  for (const kind of Object.keys(reports.KINDS)) {
    const report = reports.build(state, { kind, period });
    assert.equal(report.total.expense, expected, kind);
    assert.equal(BT.calc.sum(report.rows.map((r) => r.expense)), expected, kind);
  }
});

test('reports: filters narrow the figures', () => {
  const { state, a, b, spend } = twoDepartments();
  spend(a.id, '100', '2026-12-01');
  spend(b.id, '40', '2026-12-01', { categoryId: 'cat_expense_3' });
  const total = (extra) => reports.build(state, { kind: 'category', period: { type: 'all' }, ...extra }).total.expense;
  assert.equal(total({}), 14000);
  assert.equal(total({ departmentId: a.id }), 10000);
  assert.equal(total({ categoryId: 'cat_expense_3' }), 4000);
});

test('reports: CSV quotes text and disarms spreadsheet formulas', () => {
  const csv = reports.toCsv({
    columns: [{ key: 'name', label: 'Name', type: 'text' }, { key: 'net', label: 'Net', type: 'money' }],
    rows: [{ name: 'Rent, "HQ"', net: -12550 }, { name: '=1+1', net: null }],
  });
  assert.equal(csv, 'Name,Net (INR)\r\n"Rent, ""HQ""",-125.50\r\n\'=1+1,');
});

test('speed: 10,000 transactions are totalled in well under a second', () => {
  const { state, a } = twoDepartments();
  const base = { type: 'expense', title: 'Bulk', amount: 100, categoryId: 'cat_expense_1', departmentId: a.id, date: '2026-12-01', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' };
  state.transactions = Array.from({ length: 10000 }, (_, i) => ({ ...base, id: `t${i}` }));
  const start = performance.now();
  assert.equal(BT.calc.totals(state, { type: 'month', value: '2026-12' }).expense, 1000000);
  BT.calc.filterTransactions(state, { search: 'bulk' });
  assert.ok(performance.now() - start < 1000);
});

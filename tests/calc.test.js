const test = require('node:test');
const assert = require('node:assert/strict');
const { BT, twoDepartments } = require('./setup');
const { calc, actions } = BT;

const month = (value) => ({ type: 'month', value });
const quarter = (value) => ({ type: 'quarter', value });
const year = (value) => ({ type: 'year', value });
const LIMITS = { warning: 70, critical: 90, exceeded: 100 };

test('status: matches the brief at every boundary', () => {
  const at = (spent) => calc.status(spent, 10000, LIMITS);
  assert.equal(at(0), 'normal');
  assert.equal(at(6999), 'normal');
  assert.equal(at(7000), 'warning');
  assert.equal(at(9000), 'warning');
  assert.equal(at(9001), 'critical');
  assert.equal(at(10000), 'critical');
  assert.equal(at(10001), 'exceeded');
});

test('status: no budget is different from a zero budget', () => {
  assert.equal(calc.status(500, null, LIMITS), 'none');
  assert.equal(calc.status(500, 0, LIMITS), 'exceeded');
  assert.equal(calc.status(0, 0, LIMITS), 'normal');
});

test('budget: a quarter without its own figure is the sum of its months', () => {
  const { state, a } = twoDepartments();
  assert.equal(calc.budgetFor(state, a.id, quarter('2026-Q4')), null);
  actions.setBudget(state, { departmentId: a.id, period: '2026-10', amount: '100' });
  actions.setBudget(state, { departmentId: a.id, period: '2026-11', amount: '250' });
  assert.equal(calc.budgetFor(state, a.id, quarter('2026-Q4')), 35000);
  assert.equal(calc.budgetFor(state, a.id, month('2026-12')), null);
});

test('budget: months share a quarterly figure exactly, with no lost paise', () => {
  const { state, a } = twoDepartments();
  actions.setBudget(state, { departmentId: a.id, period: '2026-Q4', amount: '100' });
  const shares = ['2026-10', '2026-11', '2026-12'].map((m) => calc.budgetFor(state, a.id, month(m)));
  assert.deepEqual(shares, [3333, 3333, 3334]);
  actions.setBudget(state, { departmentId: a.id, period: '2026-10', amount: '40' });
  assert.equal(calc.budgetFor(state, a.id, month('2026-11')), 3000);
  assert.equal(calc.budgetFor(state, a.id, quarter('2026-Q4')), 10000);
  assert.equal(calc.budgetFor(state, a.id, year('2026')), 10000);
  assert.equal(calc.monthsExceedQuarter(state, a.id, '2026-Q4'), false);
  actions.setBudget(state, { departmentId: a.id, period: '2026-11', amount: '90' });
  assert.equal(calc.monthsExceedQuarter(state, a.id, '2026-Q4'), true);
  assert.equal(calc.budgetFor(state, a.id, month('2026-12')), 0);
});

test('totals: budget, spending, remaining and percentage agree', () => {
  const { state, a, b, spend } = twoDepartments();
  actions.setBudget(state, { departmentId: a.id, period: '2026-12', amount: '1000' });
  actions.setBudget(state, { departmentId: b.id, period: '2026-12', amount: '500' });
  spend(a.id, '950', '2026-12-05');
  spend(b.id, '600.50', '2026-12-31');
  spend(b.id, '9999', '2026-11-30'); // another month: must not count
  actions.saveTransaction(state, { type: 'income', title: 'Sale', amount: '5000', categoryId: 'cat_income_1', date: '2026-12-01' }, { today: '2026-12-31' });

  const t = calc.totals(state, month('2026-12'));
  assert.equal(t.budget, 150000);
  assert.equal(t.expense, 155050);
  assert.equal(t.income, 500000);
  assert.equal(t.remaining, -5050);
  assert.equal(t.net, 344950);
  assert.equal(t.used.toFixed(2), '103.37');

  const alerts = calc.alerts(state, month('2026-12'));
  assert.deepEqual(alerts.map((r) => [r.department.name, r.status]), [['Marketing', 'exceeded'], ['Engineering', 'critical']]);
});

test('filters: combine, and search covers title, category and department', () => {
  const { state, a, b, spend } = twoDepartments();
  spend(a.id, '10', '2026-12-01', { title: 'Cloud hosting' });
  spend(a.id, '30', '2026-12-10', { title: 'Laptops' });
  spend(b.id, '20', '2026-12-20', { title: 'Banner ads' });
  const titles = (f) => calc.filterTransactions(state, f).map((t) => t.title);
  assert.deepEqual(titles({}), ['Banner ads', 'Laptops', 'Cloud hosting']);
  assert.deepEqual(titles({ sort: 'largest' }), ['Laptops', 'Banner ads', 'Cloud hosting']);
  assert.deepEqual(titles({ search: 'CLOUD' }), ['Cloud hosting']);
  assert.deepEqual(titles({ search: 'marketing' }), ['Banner ads']);
  assert.deepEqual(titles({ departmentId: a.id, from: '2026-12-05' }), ['Laptops']);
  assert.deepEqual(titles({ from: '2026-12-10', to: '2026-12-10' }), ['Laptops']);
});

test('sample data: valid, repeatable, and shows all four alert levels', () => {
  const state = BT.sample('2026-12-31');
  assert.equal(BT.store.check(structuredClone(state)).dropped, 0);
  assert.deepEqual(BT.sample('2026-12-31'), state);
  const levels = new Set(calc.departmentRows(state, month('2026-12')).map((r) => r.status));
  assert.deepEqual([...levels].sort(), ['critical', 'exceeded', 'normal', 'warning']);
});

test('sample data: never contains future dates, on any day of the year', () => {
  for (const today of ['2027-01-01', '2027-01-19', '2027-01-20', '2027-02-28', '2028-02-29', '2027-06-30']) {
    const state = BT.sample(today);
    assert.ok(state.transactions.every((t) => t.date <= today), today);
    assert.equal(BT.store.check(state).dropped, 0, today);
  }
});

test('budget impact: shows the level an expense would reach before saving', () => {
  const { state, a, spend } = twoDepartments();
  actions.setBudget(state, { departmentId: a.id, period: '2026-12', amount: '1000' });
  const { record } = spend(a.id, '800', '2026-12-05');
  const preview = (extra) => calc.budgetImpact(state, { departmentId: a.id, amount: 15000, date: '2026-12-20', ...extra });
  assert.deepEqual([preview().usedBefore, preview().used, preview().status, preview().remaining], [80, 95, 'critical', 5000]);
  assert.equal(preview({ excludeId: record.id }).used, 15);
  assert.equal(preview({ date: '2026-11-20' }).status, 'none');
  assert.equal(state.transactions.length, 1);
});

test('pace: adds up spending day by day beside the month before', () => {
  const { state, a, spend } = twoDepartments();
  spend(a.id, '100', '2026-12-02');
  spend(a.id, '50', '2026-12-04');
  spend(a.id, '70', '2026-11-03');
  const days = calc.pace(state, { type: 'month', value: '2026-12' }, '2026-12-10');
  assert.equal(days.length, 31);
  assert.deepEqual(days.slice(0, 4).map((d) => d.spent), [0, 10000, 10000, 15000]);
  assert.deepEqual([days[9].spent, days[10].spent], [15000, null]);
  assert.deepEqual([days[1].before, days[2].before, days[30].before], [0, 7000, null]);
});

test('sample data: looks like real records', () => {
  const state = BT.sample('2026-12-31');
  assert.ok(state.transactions.every((t) => t.amount > 0 && Number.isInteger(t.amount)));
  const key = (t) => [t.title, t.date, t.amount, t.departmentId].join();
  assert.equal(new Set(state.transactions.map(key)).size, state.transactions.length);
  const weekend = state.transactions.filter((t) => [0, 6].includes(new Date(t.date).getUTCDay()));
  assert.equal(weekend.length, 0);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { BT } = require('./setup');
const { money, dates } = BT;

test('money: reads plain, comma and decimal amounts as paise', () => {
  assert.equal(money.parse('12500'), 1250000);
  assert.equal(money.parse('1,25,000.50'), 12500050);
  assert.equal(money.parse('₹ 99.9'), 9990);
  assert.equal(money.parse('1,250,000'), 125000000);
  assert.equal(money.parse('0'), 0);
});

test('money: rejects anything that is not a clear amount', () => {
  for (const bad of ['', 'abc', '-5', '1.234', '1e5', '12..5', '1,2', '.', null, undefined, 'NaN', '99999999999999']) {
    assert.equal(money.parse(bad), null, String(bad));
  }
});

test('money: small decimals add up exactly', () => {
  assert.equal(money.parse('0.1') + money.parse('0.2'), money.parse('0.3'));
});

test('money: formats with Indian grouping', () => {
  assert.equal(money.format(12500000), '₹1,25,000');
  assert.equal(money.format(12500050), '₹1,25,000.50');
  assert.equal(money.short(125000000), '₹12.5 L');
  assert.equal(money.short(1200000000), '₹1.2 Cr');
  assert.equal(money.short(-150000), '-₹1.5K');
  assert.equal(money.toDecimal(12500005), '125000.05');
  assert.equal(money.toDecimal(-50), '-0.50');
});

test('dates: rejects impossible dates', () => {
  assert.equal(dates.isValid('2026-02-28'), true);
  assert.equal(dates.isValid('2028-02-29'), true);
  for (const bad of ['2026-02-29', '2026-13-01', '2026-00-10', '31-12-2026', '', null, '0026-01-01']) {
    assert.equal(dates.isValid(bad), false, String(bad));
  }
});

test('dates: finds quarters and crosses year ends', () => {
  assert.equal(dates.quarterOf('2026-03-31'), '2026-Q1');
  assert.equal(dates.quarterOf('2026-04-01'), '2026-Q2');
  assert.deepEqual(dates.monthsInQuarter('2026-Q4'), ['2026-10', '2026-11', '2026-12']);
  assert.equal(dates.shiftMonth('2026-12', 1), '2027-01');
  assert.equal(dates.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(dates.previous({ type: 'quarter', value: '2026-Q1' }).value, '2025-Q4');
  assert.equal(dates.label({ type: 'quarter', value: '2026-Q4' }), 'Oct–Dec 2026');
});

test('dates: gives the first and last day of a period', () => {
  assert.deepEqual(dates.range({ type: 'month', value: '2028-02' }), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(dates.range({ type: 'quarter', value: '2026-Q4' }), { from: '2026-10-01', to: '2026-12-31' });
  assert.deepEqual(dates.range({ type: 'year', value: '2026' }), { from: '2026-01-01', to: '2026-12-31' });
});

test('money: rounds headline figures to the rupee', () => {
  assert.equal(money.rounded(118408991), '₹11,84,090');
  assert.equal(money.rounded(-10272475), '-₹1,02,725');
});

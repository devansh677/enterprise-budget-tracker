// Every figure in the app is worked out here. These functions only read the state.
(function (BT) {
  'use strict';
  const D = BT.dates;

  const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

  // Looking budgets up by key is faster than searching the list each time.
  // The index is rebuilt whenever the budgets list is replaced.
  const indexes = new WeakMap();
  function budgetIndex(state) {
    if (!indexes.has(state.budgets)) {
      indexes.set(state.budgets, new Map(state.budgets.map((b) => [`${b.departmentId}|${b.period}`, b.amount])));
    }
    return indexes.get(state.budgets);
  }

  // The budget typed in for this exact month or quarter, or null.
  function ownBudget(state, departmentId, period) {
    return budgetIndex(state).get(`${departmentId}|${period}`) ?? null;
  }

  // A month without its own budget gets an equal share of what is left of its quarter.
  function monthBudget(state, departmentId, month) {
    const own = ownBudget(state, departmentId, month);
    if (own !== null) return own;
    const quarter = D.quarterOf(month);
    const quarterBudget = ownBudget(state, departmentId, quarter);
    if (quarterBudget === null) return null;
    const months = D.monthsInQuarter(quarter);
    const open = months.filter((m) => ownBudget(state, departmentId, m) === null);
    const used = sum(months.map((m) => ownBudget(state, departmentId, m) ?? 0));
    const left = Math.max(0, quarterBudget - used);
    const share = Math.floor(left / open.length);
    // The last open month takes the rounding remainder, so the shares add up exactly.
    return month === open[open.length - 1] ? left - share * (open.length - 1) : share;
  }

  // A quarter uses its own budget, otherwise the sum of its months.
  function quarterBudget(state, departmentId, quarter) {
    const own = ownBudget(state, departmentId, quarter);
    if (own !== null) return own;
    return addKnown(D.monthsInQuarter(quarter).map((m) => ownBudget(state, departmentId, m)));
  }

  function addKnown(values) {
    const known = values.filter((v) => v !== null);
    return known.length ? sum(known) : null;
  }

  // Budget for any period. null means "no budget has been set", which is not the same as ₹0.
  function budgetFor(state, departmentId, period) {
    if (period.type === 'month') return monthBudget(state, departmentId, period.value);
    if (period.type === 'quarter') return quarterBudget(state, departmentId, period.value);
    const years = period.type === 'year' ? [period.value] : [...new Set(state.budgets.map((b) => D.yearOf(b.period)))];
    return addKnown(years.flatMap((y) => [1, 2, 3, 4].map((q) => quarterBudget(state, departmentId, `${y}-Q${q}`))));
  }

  // normal, warning, critical, exceeded, or none when there is no budget.
  function status(spent, budget, thresholds) {
    if (budget === null) return 'none';
    if (budget === 0) return spent > 0 ? 'exceeded' : 'normal';
    const used = spent * 100;
    if (used > thresholds.exceeded * budget) return 'exceeded';
    if (used > thresholds.critical * budget) return 'critical';
    if (used >= thresholds.warning * budget) return 'warning';
    return 'normal';
  }

  const percent = (part, total) => (total > 0 ? (part / total) * 100 : null);

  function transactionsIn(state, period, filter = {}) {
    return state.transactions.filter((t) =>
      D.inPeriod(t.date, period) &&
      (!filter.departmentId || t.departmentId === filter.departmentId) &&
      (!filter.categoryId || t.categoryId === filter.categoryId));
  }

  // Groups transactions and adds up income and expense for each group.
  function groupTotals(transactions, keyOf) {
    const groups = new Map();
    for (const t of transactions) {
      const key = keyOf(t);
      if (!groups.has(key)) groups.set(key, { income: 0, expense: 0, count: 0 });
      const group = groups.get(key);
      group[t.type] += t.amount;
      group.count += 1;
    }
    return groups;
  }

  const emptyTotals = () => ({ income: 0, expense: 0, count: 0 });

  // One row per department: budget, spending, what is left and the alert status.
  function departmentRows(state, period) {
    const groups = groupTotals(transactionsIn(state, period), (t) => t.departmentId);
    return state.departments.map((department) => {
      const totals = groups.get(department.id) || emptyTotals();
      const budget = budgetFor(state, department.id, period);
      return {
        department, budget, ...totals,
        remaining: budget === null ? null : budget - totals.expense,
        used: budget === null ? null : percent(totals.expense, budget),
        status: status(totals.expense, budget, state.settings.thresholds),
      };
    });
  }

  function totals(state, period) {
    const all = groupTotals(transactionsIn(state, period), () => 'all').get('all') || emptyTotals();
    const budget = addKnown(state.departments.map((d) => budgetFor(state, d.id, period)));
    return {
      ...all, budget,
      net: all.income - all.expense,
      remaining: budget === null ? null : budget - all.expense,
      used: budget === null ? null : percent(all.expense, budget),
    };
  }

  const SEVERITY = { exceeded: 3, critical: 2, warning: 1, normal: 0, none: 0 };

  function alerts(state, period) {
    return departmentRows(state, period)
      .filter((row) => SEVERITY[row.status] > 0)
      .sort((a, b) => SEVERITY[b.status] - SEVERITY[a.status] || (b.used ?? Infinity) - (a.used ?? Infinity));
  }

  // Income and expense for a list of months, quarters or years, including empty ones.
  function series(state, type, values) {
    const groups = groupTotals(state.transactions, (t) => D.bucket(t.date, type));
    return values.map((value) => ({ value, label: D.label({ type, value }), ...(groups.get(value) || emptyTotals()) }));
  }

  // Every month from the first transaction or budget up to the current month.
  function knownMonths(state, today) {
    const current = D.monthOf(today);
    const months = state.transactions.map((t) => D.monthOf(t.date));
    for (const b of state.budgets) months.push(b.period.includes('Q') ? D.monthsInQuarter(b.period)[0] : b.period);
    const first = months.reduce((a, b) => (b < a ? b : a), current);
    return D.monthRange(first, current);
  }

  // The newest month that has transactions, so the dashboard never opens on an empty month.
  function latestMonth(state, today) {
    const months = state.transactions.map((t) => D.monthOf(t.date));
    return months.length ? months.reduce((a, b) => (b > a ? b : a)) : D.monthOf(today);
  }

  // Spending added up day by day, beside the same day of the period before.
  // Days after today have no figure yet.
  function pace(state, period, today) {
    const running = (p) => {
      const byDay = groupTotals(transactionsIn(state, p), (t) => t.date);
      let total = 0;
      return D.days(p).map((date) => ({ date, total: (total += byDay.get(date)?.expense || 0) }));
    };
    const before = running(D.previous(period));
    return running(period).map(({ date, total }, i) => ({
      date, spent: date > today ? null : total, before: before[i] ? before[i].total : null,
    }));
  }

  // What an expense would do to its department's budget that month, before it is saved.
  // When editing, `excludeId` leaves out the old version of the same transaction.
  function budgetImpact(state, { departmentId, amount, date, excludeId }) {
    const period = { type: 'month', value: D.monthOf(date) };
    const budget = budgetFor(state, departmentId, period);
    const before = sum(transactionsIn(state, period, { departmentId })
      .filter((t) => t.type === 'expense' && t.id !== excludeId).map((t) => t.amount));
    const after = before + amount;
    return {
      period, budget, before, after,
      usedBefore: budget === null ? null : percent(before, budget),
      used: budget === null ? null : percent(after, budget),
      remaining: budget === null ? null : budget - after,
      status: status(after, budget, state.settings.thresholds),
    };
  }

  // True when the months typed in add up to more than the quarter's own budget.
  function monthsExceedQuarter(state, departmentId, quarter) {
    const own = ownBudget(state, departmentId, quarter);
    if (own === null) return false;
    return sum(D.monthsInQuarter(quarter).map((m) => ownBudget(state, departmentId, m) ?? 0)) > own;
  }

  function filterTransactions(state, f) {
    const text = (f.search || '').trim().toLowerCase();
    const categories = new Map(state.categories.map((c) => [c.id, c.name.toLowerCase()]));
    const departments = new Map(state.departments.map((d) => [d.id, d.name.toLowerCase()]));
    const rows = state.transactions.filter((t) =>
      (!f.type || t.type === f.type) &&
      (!f.departmentId || t.departmentId === f.departmentId) &&
      (!f.categoryId || t.categoryId === f.categoryId) &&
      (!f.from || t.date >= f.from) &&
      (!f.to || t.date <= f.to) &&
      (!text || t.title.toLowerCase().includes(text) ||
        (categories.get(t.categoryId) || '').includes(text) ||
        (departments.get(t.departmentId) || '').includes(text)));
    const newest = (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
    const orders = {
      newest,
      oldest: (a, b) => newest(b, a),
      largest: (a, b) => b.amount - a.amount || newest(a, b),
      smallest: (a, b) => a.amount - b.amount || newest(a, b),
    };
    return rows.sort(orders[f.sort] || newest);
  }

  BT.calc = {
    sum, ownBudget, budgetFor, status, percent, transactionsIn, groupTotals, departmentRows, totals,
    alerts, budgetImpact, pace, series, knownMonths, latestMonth, monthsExceedQuarter, filterTransactions,
  };
})((globalThis.BT = globalThis.BT || {}));

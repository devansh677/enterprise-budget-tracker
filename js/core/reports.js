// Builds report tables. The page, the CSV file and the PDF all use the same result.
(function (BT) {
  'use strict';
  const D = BT.dates;
  const C = BT.calc;

  const KINDS = {
    department: 'By department',
    month: 'By month',
    quarter: 'By quarter',
    year: 'By year',
    category: 'By expense category',
    budget: 'Budget vs actual',
  };

  const text = (key, label) => ({ key, label, type: 'text' });
  const money = (key, label) => ({ key, label, type: 'money' });
  const number = (key, label) => ({ key, label, type: 'number' });
  const share = (key, label) => ({ key, label, type: 'percent' });

  const FLOW = [money('income', 'Income'), money('expense', 'Expenses'), money('net', 'Net'), number('count', 'Transactions')];

  // options: { kind, period, departmentId, categoryId }
  // Returns { title, columns, rows, total }.
  function build(state, options) {
    const { kind, period } = options;
    if (kind === 'budget') return budgetReport(state, options);
    const rows = C.transactionsIn(state, period, options);
    if (kind === 'category') return categoryReport(state, rows);
    if (kind === 'department') return departmentReport(state, rows);
    return periodReport(kind, rows);
  }

  function flowRow(name, group) {
    return { name, ...group, net: group.income - group.expense };
  }

  function flowTotal(rows) {
    const add = (key) => C.sum(rows.map((r) => r[key]));
    return { name: 'Total', income: add('income'), expense: add('expense'), net: add('net'), count: add('count') };
  }

  function departmentReport(state, transactions) {
    const names = new Map(state.departments.map((d) => [d.id, d.name]));
    const rows = [...C.groupTotals(transactions, (t) => t.departmentId)]
      .map(([id, group]) => flowRow(names.get(id) || 'Whole organisation', group))
      .sort((a, b) => b.expense - a.expense || b.income - a.income);
    return { title: KINDS.department, columns: [text('name', 'Department'), ...FLOW], rows, total: flowTotal(rows) };
  }

  function periodReport(kind, transactions) {
    const rows = [...C.groupTotals(transactions, (t) => D.bucket(t.date, kind))]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, group]) => flowRow(D.label({ type: kind, value }), group));
    const heading = { month: 'Month', quarter: 'Quarter', year: 'Year' }[kind];
    return { title: KINDS[kind], columns: [text('name', heading), ...FLOW], rows, total: flowTotal(rows) };
  }

  function categoryReport(state, transactions) {
    const names = new Map(state.categories.map((c) => [c.id, c.name]));
    const expenses = transactions.filter((t) => t.type === 'expense');
    const all = C.sum(expenses.map((t) => t.amount));
    const rows = [...C.groupTotals(expenses, (t) => t.categoryId)]
      .map(([id, g]) => ({ name: names.get(id) || 'Unknown', expense: g.expense, share: C.percent(g.expense, all), count: g.count }))
      .sort((a, b) => b.expense - a.expense);
    return {
      title: KINDS.category,
      columns: [text('name', 'Category'), money('expense', 'Expenses'), share('share', 'Share of spending'), number('count', 'Transactions')],
      rows,
      total: { name: 'Total', expense: all, share: all ? 100 : null, count: expenses.length },
    };
  }

  function budgetReport(state, { period, departmentId }) {
    const rows = C.departmentRows(state, period)
      .filter((r) => !departmentId || r.department.id === departmentId)
      .map((r) => ({
        name: r.department.name, budget: r.budget, expense: r.expense, remaining: r.remaining, used: r.used, status: r.status,
      }));
    const planned = rows.filter((r) => r.budget !== null);
    const budget = planned.length ? C.sum(planned.map((r) => r.budget)) : null;
    const expense = C.sum(rows.map((r) => r.expense));
    return {
      title: KINDS.budget,
      columns: [text('name', 'Department'), money('budget', 'Budget'), money('expense', 'Actual spending'),
        money('remaining', 'Remaining'), share('used', 'Used'), { key: 'status', label: 'Status', type: 'status' }],
      rows,
      total: {
        name: 'Total', budget, expense,
        remaining: budget === null ? null : budget - expense,
        used: budget === null ? null : C.percent(expense, budget),
        status: C.status(expense, budget, state.settings.thresholds),
      },
    };
  }

  const STATUS_LABEL = { normal: 'Normal', warning: 'Warning', critical: 'Critical', exceeded: 'Exceeded', none: 'No budget' };

  // Quotes a value for CSV. Text starting with = + - @ could run as a formula
  // in Excel, so it gets a leading apostrophe.
  function csvText(value) {
    let out = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(out)) out = "'" + out;
    return /[",\n\r]/.test(out) ? `"${out.replace(/"/g, '""')}"` : out;
  }

  function csvCell(value, type) {
    if (value === null || value === undefined) return '';
    if (type === 'money') return BT.money.toDecimal(value);
    if (type === 'percent') return value.toFixed(1);
    if (type === 'number') return String(value);
    if (type === 'status') return STATUS_LABEL[value];
    return csvText(value);
  }

  function toCsv({ columns, rows, total }) {
    const unit = { money: ' (INR)', percent: ' (%)' };
    const lines = [columns.map((c) => csvText(c.label + (unit[c.type] || ''))).join(',')];
    for (const row of total ? [...rows, total] : rows) {
      lines.push(columns.map((c) => csvCell(row[c.key], c.type)).join(','));
    }
    return lines.join('\r\n');
  }

  function transactionTable(state, transactions) {
    const departments = new Map(state.departments.map((d) => [d.id, d.name]));
    const categories = new Map(state.categories.map((c) => [c.id, c.name]));
    return {
      columns: [text('date', 'Date'), text('title', 'Title'), text('type', 'Type'), text('category', 'Category'),
        text('department', 'Department'), money('amount', 'Amount'), text('createdAt', 'Created'), text('updatedAt', 'Last changed')],
      rows: transactions.map((t) => ({
        ...t, category: categories.get(t.categoryId), department: departments.get(t.departmentId) || 'Whole organisation',
      })),
    };
  }

  BT.reports = { KINDS, STATUS_LABEL, build, toCsv, transactionTable };
})((globalThis.BT = globalThis.BT || {}));

// Sample data for the first run and for demos: 12 months for one company.
// It has no randomness, so every group member sees the same figures.
(function (BT) {
  'use strict';
  const D = BT.dates;

  const L = 1e5 * 100; // one lakh, in paise

  // expenses: [title, category number, share of the month's spending, day]
  const DEPARTMENTS = [
    { name: 'Engineering', head: 'Ananya Rao', budget: 18 * L, last: 0.82, expenses: [
      ['Engineering salaries', 1, 0.7, 1], ['Cloud hosting', 2, 0.18, 5], ['Developer laptops', 5, 0.12, 14]] },
    { name: 'Marketing', head: 'Rohan Mehta', budget: 9 * L, last: 1.12, expenses: [
      ['Digital ad campaign', 4, 0.5, 6], ['Marketing salaries', 1, 0.32, 1], ['Trade fair stall', 4, 0.18, 17]] },
    { name: 'Sales', head: 'Priya Nair', budget: 11 * L, last: 0.94, expenses: [
      ['Sales salaries', 1, 0.6, 1], ['Client visits', 3, 0.28, 12], ['CRM licences', 2, 0.12, 4]] },
    { name: 'Operations', head: 'Imran Shaikh', budget: 12 * L, last: 0.61, quarterly: true, expenses: [
      ['Office rent', 6, 0.48, 2], ['Operations salaries', 1, 0.4, 1], ['Electricity and internet', 6, 0.12, 10]] },
    { name: 'Human Resources', head: 'Kavya Iyer', budget: 6 * L, last: 0.48, expenses: [
      ['HR salaries', 1, 0.62, 1], ['Skills workshop', 7, 0.24, 15], ['Recruitment portal', 2, 0.14, 7]] },
    { name: 'Finance', head: 'Arjun Verma', budget: 5 * L, last: 0.74, expenses: [
      ['Finance salaries', 1, 0.72, 1], ['Accounting software', 2, 0.16, 3], ['Audit fees', 8, 0.12, 18]] },
  ];

  const INCOME = [
    ['Client project payments', 1, 48 * L, 8],
    ['Annual subscriptions', 2, 17 * L, 3],
    ['Interest on deposits', 3, 1.5 * L, 19],
  ];

  const rupees = (paise) => Math.round(paise / 10000) * 10000; // round to ₹100

  function sample(today = D.today()) {
    const state = BT.store.emptyState();
    state.settings.organisation = 'Meridian Technologies';
    state.settings.sample = true;

    // Early in a month there is little to show, so the sample ends with the month before.
    const current = D.monthOf(today);
    const last = Number(today.slice(8)) >= 20 ? current : D.shiftMonth(current, -1);
    const months = D.monthRange(D.shiftMonth(last, -11), last);
    let n = 0;
    const id = (prefix) => `${prefix}_sample_${(n += 1)}`;
    const stamp = (date) => `${date}T09:30:00.000Z`;

    const add = (type, title, category, amount, departmentId, date) => state.transactions.push({
      id: id('txn'), type, title, amount, categoryId: `cat_${type}_${category}`, departmentId, date,
      createdAt: stamp(date), updatedAt: stamp(date),
    });

    DEPARTMENTS.forEach((d, colour) => {
      const start = `${months[0]}-01`;
      const department = { id: id('dep'), name: d.name, head: d.head, colour, createdAt: stamp(start), updatedAt: stamp(start) };
      state.departments.push(department);

      const setBudget = (period, amount) => state.budgets.push({
        id: id('bud'), departmentId: department.id, period, amount, updatedAt: stamp(start),
      });
      if (d.quarterly) new Set(months.map(D.quarterOf)).forEach((q) => setBudget(q, d.budget * 3));
      else months.forEach((m) => setBudget(m, d.budget));

      months.forEach((month, i) => {
        // Spending drifts gently between about 65% and 90% of budget, then ends on a set figure.
        const level = i === 11 ? d.last : 0.77 + 0.12 * Math.sin(i * 1.7 + colour * 2.3);
        for (const [title, category, share, day] of d.expenses) {
          add('expense', title, category, rupees(d.budget * level * share), department.id, `${month}-${String(day).padStart(2, '0')}`);
        }
      });
    });

    months.forEach((month, i) => {
      for (const [title, category, amount, day] of INCOME) {
        const level = category === 3 ? 1 : 0.92 + i * 0.012 + 0.07 * Math.sin(i * 1.3 + category);
        add('income', title, category, rupees(amount * level), null, `${month}-${String(day).padStart(2, '0')}`);
      }
    });

    const marketing = state.departments[1];
    state.budgetRevisions.push({
      id: id('rev'), departmentId: marketing.id, departmentName: marketing.name, period: last,
      from: 8 * L, to: 9 * L, reason: 'Extra spend approved for the trade fair', at: stamp(`${last}-04`),
    });
    return state;
  }

  BT.sample = sample;
})((globalThis.BT = globalThis.BT || {}));

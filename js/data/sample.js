// Sample data for the first run and for demos: 12 months for one made-up company.
// It uses a fixed random seed, so every group member sees the same figures.
(function (BT) {
  'use strict';
  const D = BT.dates;

  const RUPEE = 100;
  const L = 1e5 * RUPEE; // one lakh, in paise

  // expenses: [title, category number, share of the budget, day, options]
  //   fixed: the same price every month     metered: billed to the paisa
  //   times: how many payments in a month   chance: how often it happens (always in the last month if `last`)
  // `usual` is the normal share of budget spent, and `final` the share in the last month.
  const DEPARTMENTS = [
    { name: 'Engineering', head: 'Ananya Rao', budget: 17.25, raised: [6, 18.5, 'Two developers joining the platform team'], usual: 0.82, final: 0.8137, expenses: [
      ['Engineering payroll', 1, 0.5, 1, { fixed: true }], ['AWS hosting', 2, 0.1, 3, { metered: true }], ['GitHub seats', 2, 0.0118, 5, { fixed: true }],
      ['Monitoring and logs', 2, 0.024, 8, { metered: true }], ['Mobile app contractor', 8, 0.06, 11, { times: 2 }], ['Laptop for new joiner', 5, 0.045, 14, { chance: 0.5, last: true }],
      ['Test devices', 5, 0.018, 17, { chance: 0.4 }], ['Security review', 8, 0.04, 21, { chance: 0.3 }], ['SMS and email API', 2, 0.013, 24, { metered: true }]] },
    { name: 'Marketing', head: 'Rohan Mehta', budget: 8, raised: [11, 8.75, 'Trade fair stall approved by the board'], usual: 0.87, final: 1.1174, expenses: [
      ['Marketing payroll', 1, 0.33, 1, { fixed: true }], ['Google Ads', 4, 0.1, 4, { metered: true, times: 3 }], ['LinkedIn campaign', 4, 0.09, 9, { metered: true, times: 2 }],
      ['Creative agency retainer', 4, 0.1, 5, { fixed: true }], ['SEO tool subscription', 2, 0.016, 7, { fixed: true }], ['Brochure printing', 4, 0.025, 16, { chance: 0.5, last: true }],
      ['Product photography', 4, 0.03, 19, { chance: 0.4 }], ['Trade fair stall', 4, 0.2, 14, { chance: 0.1, last: true }]] },
    { name: 'Sales', head: 'Priya Nair', budget: 11, usual: 0.84, final: 0.9362, expenses: [
      ['Sales payroll', 1, 0.46, 1, { fixed: true }], ['CRM licences', 2, 0.062, 4, { fixed: true }], ['Sales commission', 1, 0.11, 7],
      ['Flights to client site', 3, 0.03, 6, { times: 3 }], ['Hotel stay', 3, 0.022, 10, { times: 2 }], ['Client lunch', 3, 0.005, 9, { times: 3 }],
      ['Cab rides', 3, 0.004, 12, { times: 4 }], ['Lead database', 2, 0.03, 15, { chance: 0.6 }]] },
    { name: 'Operations', head: 'Imran Shaikh', budget: 12, quarterly: true, usual: 0.71, final: 0.6318, expenses: [
      ['Office rent', 6, 0.235, 2, { fixed: true }], ['Operations payroll', 1, 0.24, 1, { fixed: true }], ['Electricity bill', 6, 0.028, 11, { metered: true }],
      ['Internet lines', 6, 0.0068, 6, { fixed: true }], ['Housekeeping', 6, 0.03, 5], ['Security staff', 6, 0.036, 7], ['Courier charges', 8, 0.003, 9, { times: 3, metered: true }],
      ['Pantry supplies', 8, 0.005, 8, { times: 3 }], ['AC repair', 6, 0.014, 18, { chance: 0.3 }], ['Office chairs', 5, 0.03, 20, { chance: 0.25 }]] },
    { name: 'Human Resources', head: 'Kavya Iyer', budget: 5.75, usual: 0.6, final: 0.4793, expenses: [
      ['HR payroll', 1, 0.32, 1, { fixed: true }], ['Job portal subscription', 2, 0.042, 3, { fixed: true }], ['Background checks', 8, 0.01, 12, { times: 2 }],
      ['Onboarding kits', 8, 0.018, 9], ['Leadership workshop', 7, 0.08, 16, { chance: 0.4 }], ['Team event', 8, 0.05, 22, { chance: 0.35 }], ['First aid training', 7, 0.02, 15, { chance: 0.3 }]] },
    { name: 'Finance', head: 'Arjun Verma', budget: 5.2, usual: 0.77, final: 0.7486, expenses: [
      ['Finance payroll', 1, 0.52, 1, { fixed: true }], ['Accounting software', 2, 0.038, 4, { fixed: true }], ['GST filing fee', 8, 0.024, 18], ['Bank charges', 8, 0.003, 10, { times: 2, metered: true }],
      ['Tax consultant', 8, 0.05, 13], ['Internal audit', 8, 0.08, 21, { chance: 0.35 }], ['Stationery', 8, 0.004, 9]] },
  ];

  const CLIENTS = [['Kaveri Foods', 15.4], ['Northline Logistics', 12.2], ['Suryan Textiles', 9.6], ['Bluepeak Hotels', 11.3], ['Aarogya Clinics', 7.8], ['Vistara Interiors', 6.1], ['Meghdoot Travels', 8.7]];

  // A small random number generator that always gives the same sequence for the same seed.
  function randomFrom(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function sample(today = D.today()) {
    const random = randomFrom(2611);
    const state = BT.store.emptyState();
    state.settings.organisation = 'Meridian Technologies';
    state.settings.sample = true;

    // Early in a month there is little to show, so the sample ends with the month before.
    const current = D.monthOf(today);
    const last = Number(today.slice(8)) >= 20 ? current : D.shiftMonth(current, -1);
    const months = D.monthRange(D.shiftMonth(last, -11), last);
    let n = 0;
    const id = (prefix) => `${prefix}_sample_${(n += 1)}`;
    const pad = (value) => String(value).padStart(2, '0');

    // Office hours in India. Today's entries are early, so none is in the future.
    const stamp = (date) => `${date}T${date === today ? '03' : pad(4 + Math.floor(random() * 8))}:${pad(Math.floor(random() * 60))}:${pad(Math.floor(random() * 60))}.000Z`;

    // A working day near the one given, never after today.
    const dateIn = (month, day) => {
      const lastDay = month === current ? Number(today.slice(8)) : D.daysInMonth(month);
      const wanted = Math.max(1, Math.min(lastDay, day));
      const weekday = new Date(`${month}-${pad(wanted)}T00:00:00Z`).getUTCDay();
      const shift = weekday === 0 ? 1 : weekday === 6 ? 2 : 0;
      return `${month}-${pad(wanted + shift <= lastDay ? wanted + shift : Math.max(1, wanted - (weekday === 0 ? 2 : 1)))}`;
    };

    const add = (type, title, category, amount, departmentId, date) => {
      const at = stamp(date);
      state.transactions.push({ id: id('txn'), type, title, amount, categoryId: `cat_${type}_${category}`, departmentId, date, createdAt: at, updatedAt: at });
    };

    DEPARTMENTS.forEach((d, colour) => {
      const start = stamp(`${months[0]}-01`);
      const department = { id: id('dep'), name: d.name, head: d.head, colour, createdAt: start, updatedAt: start };
      state.departments.push(department);

      const budgetIn = (i) => Math.round((d.raised && i >= d.raised[0] ? d.raised[1] : d.budget) * L);
      const setBudget = (period, amount) => state.budgets.push({ id: id('bud'), departmentId: department.id, period, amount, updatedAt: start });
      if (d.quarterly) new Set(months.map(D.quarterOf)).forEach((q) => setBudget(q, budgetIn(0) * 3));
      else months.forEach((m, i) => setBudget(m, budgetIn(i)));

      if (d.raised) {
        state.budgetRevisions.unshift({
          id: id('rev'), departmentId: department.id, departmentName: d.name, period: months[d.raised[0]],
          from: Math.round(d.budget * L), to: Math.round(d.raised[1] * L), reason: d.raised[2], at: stamp(dateIn(months[d.raised[0]], 3)),
        });
      }

      months.forEach((month, i) => {
        const budget = budgetIn(i);
        const isLast = i === months.length - 1;
        const target = budget * (isLast ? d.final : d.usual + (random() - 0.5) * 0.17);
        const fixed = [];
        const varying = [];
        for (const [title, category, share, day, options = {}] of d.expenses) {
          const { times = 1, chance = 1 } = options;
          const happens = random() < chance;
          if (!(isLast && 'last' in options ? options.last : happens)) continue;
          for (let k = 0; k < times; k += 1) {
            const item = { title, category, date: dateIn(month, day + k * 7 + Math.floor(random() * 3) * (options.fixed ? 0 : 1)), metered: options.metered };
            if (options.fixed) fixed.push({ ...item, amount: Math.round((d.budget * L * share) / RUPEE) * RUPEE });
            else varying.push({ ...item, weight: share * (0.7 + random() * 0.6) });
          }
        }
        // Payments that vary share out what is left of the month's spending.
        const left = target - BT.calc.sum(fixed.map((x) => x.amount));
        const weights = varying.reduce((total, x) => total + x.weight, 0);
        for (const x of varying) {
          const step = x.metered ? 1 : 10 * RUPEE;
          x.amount = Math.round((left * x.weight) / weights / step) * step;
        }
        for (const x of [...fixed, ...varying]) add('expense', x.title, x.category, x.amount, department.id, x.date);
      });
    });

    let invoice = 1041;
    months.forEach((month, i) => {
      const clients = CLIENTS.filter((_, c) => (c + i) % 7 < 4 + (i % 2));
      clients.forEach(([client, lakhs], c) => {
        invoice += 1;
        const amount = Math.round(lakhs * L * (0.88 + random() * 0.3 + i * 0.008) / (50 * RUPEE)) * 50 * RUPEE;
        add('income', `Invoice ${invoice}, ${client}`, 1, amount, null, dateIn(month, 4 + c * 5 + Math.floor(random() * 3)));
      });
      add('income', 'Subscription renewals', 2, Math.round(L * (13.5 + i * 0.35 + random() * 2.2)), null, dateIn(month, 6));
      add('income', 'Interest on fixed deposit', 3, Math.round(L * (1.12 + random() * 0.06)), null, dateIn(month, 28));
    });

    // A few corrections, so the change history has something to show.
    const recent = state.transactions.filter((t) => t.type === 'expense' && t.date.startsWith(last) && t.categoryId !== 'cat_expense_1');
    [5, 13, 22, 31].map((at) => recent[at]).filter(Boolean).forEach((t) => {
      const before = Math.round((t.amount * (0.9 + random() * 0.15)) / (10 * RUPEE)) * 10 * RUPEE;
      state.changes.push({ id: id('chg'), at: t.updatedAt, action: 'Edited', entity: 'Transaction', name: t.title, details: [{ field: 'Amount', from: BT.money.format(before), to: BT.money.format(t.amount) }] });
    });
    state.changes.sort((a, b) => (a.at < b.at ? 1 : -1));
    return state;
  }

  BT.sample = sample;
})((globalThis.BT = globalThis.BT || {}));

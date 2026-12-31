// Chart.js set-up. Each chart comes with a text summary and a table of the same figures.
(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { money } = BT;

  let live = []; // charts on the page now
  let waiting = []; // charts whose canvas is not on the page yet

  const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  // A department keeps its colour everywhere. Beyond eight, departments share grey.
  const departmentColour = (department) => token(department.colour === null ? '--series-other' : `--series-${department.colour + 1}`);

  function destroyAll() {
    live.forEach((chart) => chart.destroy());
    live = [];
    waiting = [];
  }

  // Chart.js needs to measure the canvas, so app.js calls this once the page is in place.
  function drawAll() {
    waiting.forEach(({ canvas, config }) => live.push(new Chart(canvas, config())));
    waiting = [];
  }

  function baseOptions() {
    const ink = token('--muted');
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 350 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', align: 'start', labels: { color: token('--ink'), boxWidth: 12, boxHeight: 12, font: { family: token('--font'), size: 14 } } },
        tooltip: {
          titleFont: { family: token('--font') }, bodyFont: { family: token('--font') }, padding: 10,
          callbacks: { label: (item) => ` ${item.dataset.label || item.label}: ${money.format(item.raw)}` },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: token('--line') }, ticks: { color: ink, font: { family: token('--font') } } },
        y: {
          beginAtZero: true, border: { display: false }, grid: { color: token('--line') },
          ticks: { color: ink, maxTicksLimit: 6, font: { family: token('--font') }, callback: (v) => money.short(v) },
        },
      },
    };
  }

  // Builds the chart's panel. `table` is the same data as a table.
  function figure({ title, summary, height = 280, config, table }) {
    const canvas = h('canvas', { role: 'img', 'aria-label': `${title}. ${summary}` });
    waiting.push({ canvas, config });
    return h('section', { class: 'panel' },
      h('h2', {}, title),
      h('div', { class: 'chart', style: { height: `${height}px` } }, canvas),
      table && h('details', {}, h('summary', {}, 'Show figures'), table));
  }

  // "Jan" with the year underneath, shown only where the year changes.
  function shortLabels(rows) {
    return rows.map((r, i) => {
      const [name, year] = r.label.split(' ');
      return i === 0 || !rows[i - 1].label.endsWith(year) ? [name, year] : name;
    });
  }

  const line = (label, colour, data) => ({
    label, data, borderColor: token(colour), backgroundColor: token(colour), borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, tension: 0,
  });
  const bar = (label, colour, data) => ({
    label, data, backgroundColor: token(colour), borderRadius: 4, maxBarThickness: 28, borderWidth: 1, borderColor: token('--surface'),
  });

  function withTitles(options, titles) {
    options.plugins.tooltip.callbacks.title = (items) => titles[items[0].dataIndex];
    options.scales.x.ticks.maxRotation = 0;
    return options;
  }

  function flowTable(caption, rows) {
    return BT.parts.table(caption, [
      { label: 'Period', cell: (r) => r.label },
      { label: 'Income', align: 'right', cell: (r) => money.format(r.income) },
      { label: 'Expenses', align: 'right', cell: (r) => money.format(r.expense) },
      { label: 'Net', align: 'right', cell: (r) => money.format(r.income - r.expense) },
    ], rows);
  }

  // Income and expenses over time, as a line or as grouped bars.
  function flow(title, rows, type = 'line') {
    const make = type === 'line' ? line : bar;
    const last = rows[rows.length - 1];
    return figure({
      title,
      summary: `${rows.length} periods, ending ${last.label} with income ${money.format(last.income)} and expenses ${money.format(last.expense)}.`,
      config: () => ({
        type,
        data: {
          labels: shortLabels(rows),
          datasets: [make('Income', '--series-1', rows.map((r) => r.income)), make('Expenses', '--series-2', rows.map((r) => r.expense))],
        },
        options: withTitles(baseOptions(), rows.map((r) => r.label)),
      }),
      table: flowTable(title, rows),
    });
  }

  function spendingPie(rows, periodLabel) {
    const spent = rows.filter((r) => r.expense > 0);
    const total = BT.calc.sum(spent.map((r) => r.expense));
    const coloured = spent.filter((r) => r.department.colour !== null);
    const others = spent.filter((r) => r.department.colour === null);
    const slices = coloured.map((r) => ({ name: r.department.name, value: r.expense, colour: () => departmentColour(r.department) }));
    if (others.length) slices.push({ name: 'Other departments', value: BT.calc.sum(others.map((r) => r.expense)), colour: () => token('--series-other') });
    const share = (value) => BT.parts.percent(BT.calc.percent(value, total));
    return figure({
      title: `Spending by department, ${periodLabel}`,
      summary: slices.map((s) => `${s.name} ${share(s.value)}`).join(', '),
      config: () => {
        const base = baseOptions();
        const narrow = matchMedia('(max-width: 640px)').matches;
        return {
          type: 'pie',
          data: {
            labels: slices.map((s) => `${s.name} (${share(s.value)})`),
            datasets: [{ data: slices.map((s) => s.value), backgroundColor: slices.map((s) => s.colour()), borderColor: token('--surface'), borderWidth: 2 }],
          },
          options: {
            ...base, scales: {}, interaction: { mode: 'nearest', intersect: true },
            plugins: { ...base.plugins, legend: { ...base.plugins.legend, position: narrow ? 'bottom' : 'right', align: narrow ? 'start' : 'center' } },
          },
        };
      },
      height: 300,
      table: BT.parts.table('Spending by department', [
        { label: 'Department', cell: (r) => r.department.name },
        { label: 'Spent', align: 'right', cell: (r) => money.format(r.expense) },
        { label: 'Share', align: 'right', cell: (r) => share(r.expense) },
      ], spent),
    });
  }

  // Horizontal bars leave room for full department names.
  function sideways(options) {
    const { x, y } = options.scales;
    return { ...options, indexAxis: 'y', interaction: { mode: 'index', axis: 'y', intersect: false }, scales: { x: y, y: { ...x, ticks: { ...x.ticks, color: token('--ink'), font: { family: token('--font'), size: 14 } } } } };
  }

  function budgetBars(rows, periodLabel) {
    return figure({
      title: `Budget vs actual spending, ${periodLabel}`,
      summary: rows.map((r) => `${r.department.name}: ${money.format(r.expense)} of ${r.budget === null ? 'no budget' : money.format(r.budget)}`).join('; '),
      height: Math.max(300, rows.length * 52 + 60),
      config: () => ({
        type: 'bar',
        data: {
          labels: rows.map((r) => r.department.name),
          datasets: [bar('Budget', '--series-1', rows.map((r) => r.budget ?? 0)), bar('Actual', '--series-2', rows.map((r) => r.expense))],
        },
        options: sideways(baseOptions()),
      }),
      table: BT.parts.table('Budget vs actual', [
        { label: 'Department', cell: (r) => r.department.name },
        { label: 'Budget', align: 'right', cell: (r) => BT.parts.amount(r.budget) },
        { label: 'Actual', align: 'right', cell: (r) => money.format(r.expense) },
        { label: 'Used', align: 'right', cell: (r) => BT.parts.percent(r.used) },
      ], rows),
    });
  }

  BT.charts = { destroyAll, drawAll, flow, spendingPie, budgetBars };
})((globalThis.BT = globalThis.BT || {}));

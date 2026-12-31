// Small helpers for building the page.
(function (BT) {
  'use strict';

  // h('button', { class: 'x', onclick: fn }, 'Save') creates an element.
  // Text is always added as text, so user input can never run as HTML.
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    const { value, ...rest } = props || {};
    for (const [key, val] of Object.entries(rest)) {
      if (val === null || val === undefined || val === false) continue;
      if (key.startsWith('on')) el.addEventListener(key.slice(2), val);
      else if (key === 'style') for (const [name, v] of Object.entries(val)) el.style.setProperty(name, v);
      else el.setAttribute(key, val === true ? '' : val);
    }
    el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
    if (value !== undefined) el.value = value; // set last, so a select already has its options
    return el;
  }

  // Line icons, drawn on a 24 by 24 grid. They are decoration: the label says the same thing.
  const ICONS = {
    dashboard: 'M4 18a8.5 8.5 0 1 1 16 0M12 17l4-6',
    transactions: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
    departments: 'M4 21V4h9v17M13 10h7v11M2.5 21h19M7 8h3M7 12h3M7 16h3',
    analytics: 'M4 4v16h16M8.5 16v-4M13 16V7M17.5 16v-6',
    reports: 'M6 3h8l4 4v14H6zM9.5 12h5M9.5 16h5',
    history: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 3.5v4h4M12 8v4.5l3 1.5',
    settings: 'M4 7h8M17 7h3M4 17h3M12 17h8M14.5 4.5v5M9.5 14.5v5',
    theme: 'M12 4a8 8 0 1 0 0 16zM12 4a8 8 0 0 1 0 16',
    edit: 'M4 20l1-4.5L16 4.500l3.500 3.500L8.500 19z',
    delete: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
    previous: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    plus: 'M12 5v14M5 12h14',
    menu: 'M4 7h16M4 12h16M4 17h16',
    alert: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.500 4.500',
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }

  let toastTimer;
  function toast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }

  function download(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = h('a', { href: url, download: filename });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // The byte-order mark makes Excel read ₹ and accented letters correctly.
  function downloadCsv(name, csv) {
    download(`${name}-${BT.dates.today()}.csv`, '\ufeff' + csv, 'text/csv;charset=utf-8');
  }

  BT.dom = { h, icon, toast, download, downloadCsv };
})((globalThis.BT = globalThis.BT || {}));

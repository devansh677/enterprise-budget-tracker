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

  BT.dom = { h, toast, download, downloadCsv };
})((globalThis.BT = globalThis.BT || {}));

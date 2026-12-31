// Starts the app: loads the data, shows the right page, and redraws after each change.
(function (BT) {
  'use strict';
  const { h } = BT.dom;
  const { dates: D } = BT;

  let storage = null;
  try {
    storage = window.localStorage;
  } catch { /* blocked by the browser: handled below */ }
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const store = BT.store.createStore(storage || blocked, BT.sample);
  store.load();

  const PAGES = [
    ['dashboard', 'Dashboard'], ['transactions', 'Transactions'], ['departments', 'Departments and budgets'],
    ['analytics', 'Analytics'], ['reports', 'Reports'], ['history', 'Change history'], ['settings', 'Settings'],
  ];
  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  const menuButton = document.getElementById('menu-button');
  const nav = document.getElementById('nav');

  let period;
  function resetPeriod() {
    period = { type: 'month', value: BT.calc.latestMonth(store.state, D.today()) };
    render();
  }

  function currentPage() {
    const name = location.hash.replace('#/', '');
    return PAGES.some(([id]) => id === name) ? name : 'dashboard';
  }

  function applyTheme() {
    const { theme } = store.state.settings;
    document.documentElement.dataset.theme = theme === 'system' ? (darkMode.matches ? 'dark' : 'light') : theme;
  }

  // Puts keyboard focus back on the control that was used, after a redraw.
  function restoreFocus(name) {
    const target = name && document.querySelector(`[data-focus="${CSS.escape(name)}"]`);
    (target || document.querySelector('#view h1'))?.focus({ preventScroll: true });
  }

  function notice() {
    const { state, problem } = store;
    const settings = h('a', { href: '#/settings' }, 'Open settings');
    if (problem === 'unavailable') return h('p', { class: 'message critical' }, 'This browser is not letting the app save data. Changes will not be kept.');
    if (problem === 'damaged') return h('p', { class: 'message critical' }, 'The saved data could not be read, so the app started empty. A copy was kept. ', settings, ' to download it or restore a backup.');
    if (problem === 'repaired') return h('p', { class: 'message warning' }, `${store.dropped} damaged record(s) were left out. A copy of the original data was kept. `, settings, ' to download it.');
    if (state.settings.sample) {
      return h('p', { class: 'message' }, 'You are looking at sample data. ',
        h('button', { type: 'button', class: 'link', onclick: () => BT.settingsActions.replaceData('Start with an empty tracker?', 'This removes the sample records.', 'Start empty', BT.store.emptyState(), 'Ready for your own data') }, 'Start with an empty tracker'));
    }
    return '';
  }

  function render(focus) {
    const page = currentPage();
    const view = BT.views[page];
    const scroll = window.scrollY;
    applyTheme();
    BT.charts.destroyAll();
    document.title = `${view.title} | Budget Tracker`;
    document.getElementById('organisation').textContent = store.state.settings.organisation;
    nav.replaceChildren(...PAGES.map(([id, label]) => h('a', { href: `#/${id}`, 'aria-current': id === page ? 'page' : null }, label)));
    document.getElementById('notice').replaceChildren(notice());
    document.getElementById('view').replaceChildren(...view.render().flat().filter(Boolean));
    BT.charts.drawAll();
    window.scrollTo(0, scroll);
    if (focus) restoreFocus(focus);
  }

  function closeMenu() {
    menuButton.setAttribute('aria-expanded', 'false');
  }

  BT.app = {
    store,
    get state() { return store.state; },
    get period() { return period; },
    setPeriod(next) {
      const focus = document.activeElement?.dataset?.focus;
      period = next;
      render(focus);
    },
    resetPeriod,
    render,
    restoreFocus,
  };

  store.subscribe(() => render());
  darkMode.addEventListener('change', () => render());
  menuButton.addEventListener('click', () => {
    menuButton.setAttribute('aria-expanded', String(menuButton.getAttribute('aria-expanded') !== 'true'));
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#main') return;
    closeMenu();
    render();
    window.scrollTo(0, 0);
    restoreFocus();
  });
  // Another tab changed the data: load it, so this tab cannot overwrite it with old figures.
  window.addEventListener('storage', (e) => {
    if (e.key === BT.store.KEY && !document.querySelector('dialog[open]')) {
      store.load();
      render();
    }
  });

  resetPeriod();
})((globalThis.BT = globalThis.BT || {}));

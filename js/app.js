// Starts the app: loads the data, shows the right page, and redraws after each change.
(function (BT) {
  'use strict';
  const { h, icon } = BT.dom;
  const { dates: D } = BT;

  let storage = null;
  try {
    storage = window.localStorage;
  } catch { /* blocked by the browser: handled below */ }
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const store = BT.store.createStore(storage || blocked, BT.sample);
  store.load();

  const PAGES = [
    ['dashboard', 'Dashboard'], ['transactions', 'Transactions'], ['departments', 'Budgets'],
    ['analytics', 'Analytics'], ['reports', 'Reports'], ['history', 'Change history'], ['settings', 'Settings'],
  ];
  const TABS = [['dashboard', 'Dashboard'], ['transactions', 'Transactions'], ['departments', 'Budgets'], ['reports', 'Reports']];
  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  const menuButton = document.getElementById('menu-button');
  const nav = document.getElementById('nav');
  const themeButton = document.getElementById('theme-button');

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
    const label = document.documentElement.dataset.theme === 'dark' ? 'Use light theme' : 'Use dark theme';
    themeButton.replaceChildren(icon('theme'));
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
  }

  // Puts keyboard focus back on the control that was used, after a redraw.
  function restoreFocus(name) {
    const target = name && document.querySelector(`[data-focus="${CSS.escape(name)}"]`);
    // An arrow button turns off at the last period, so move to the list beside it.
    const usable = target?.disabled ? target.parentElement.querySelector('select') : target;
    (usable || document.querySelector('#view h1'))?.focus({ preventScroll: true });
  }

  function startEmpty() {
    BT.settingsActions.replaceData('Start with an empty tracker?', 'This removes the sample records.', 'Start empty', BT.store.emptyState(), 'Ready for your own data');
  }

  // Top right: whether this is sample data, and how many departments need attention.
  function topbarItems() {
    const { state } = store;
    const count = BT.calc.alerts(state, period).length;
    const label = count ? `${count} department${count === 1 ? '' : 's'} need attention in ${D.label(period)}` : `No budget alerts for ${D.label(period)}`;
    return [
      state.settings.sample && h('span', { class: 'sample-note' }, h('span', { class: 'hide-small' }, 'Sample data'), h('button', { type: 'button', class: 'link', onclick: startEmpty }, 'Start empty')),
      h('a', { class: 'icon-button alerts', href: '#/departments', 'aria-label': label, title: label }, icon('alert'), count > 0 && h('span', { class: 'count' }, String(count))),
    ].filter(Boolean);
  }

  function workspace(name) {
    const initials = name.split(/\s+/).map((word) => word[0]).join('').slice(0, 2).toUpperCase();
    return [h('span', { class: 'avatar', 'aria-hidden': 'true' }, initials), h('span', {}, name)];
  }

  function notice() {
    const { state, problem } = store;
    const settings = h('a', { href: '#/settings' }, 'Open settings');
    if (problem === 'unavailable') return h('p', { class: 'message critical' }, 'This browser is not letting the app save data. Changes will not be kept.');
    if (problem === 'damaged') return h('p', { class: 'message critical' }, 'The saved data could not be read, so the app started empty. A copy was kept. ', settings, ' to download it or restore a backup.');
    if (problem === 'repaired') return h('p', { class: 'message warning' }, `${store.dropped} damaged record(s) were left out. A copy of the original data was kept. `, settings, ' to download it.');
    return '';
  }

  function render(focus) {
    const page = currentPage();
    const view = BT.views[page];
    const scroll = window.scrollY;
    applyTheme();
    BT.charts.destroyAll();
    document.title = `${view.title} | Budget Tracker`;
    document.getElementById('workspace').replaceChildren(...workspace(store.state.settings.organisation));
    document.getElementById('topbar-end').replaceChildren(...topbarItems());
    const link = ([id, label]) => h('a', { href: `#/${id}`, class: id === 'history' ? 'group' : null, 'aria-current': id === page ? 'page' : null }, icon(id), h('span', {}, label));
    nav.replaceChildren(...PAGES.map(link));
    document.getElementById('tab-bar').replaceChildren(...TABS.map(link));
    document.getElementById('notice').replaceChildren(notice());
    document.getElementById('view').replaceChildren(...view.render().flat().filter(Boolean));
    BT.charts.drawAll();
    window.scrollTo(0, scroll);
    if (focus) restoreFocus(focus);
  }

  function closeMenu() {
    menuButton.setAttribute('aria-expanded', 'false');
    document.getElementById('sidebar').classList.remove('open');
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
  menuButton.append(icon('menu'));
  const searchForm = document.getElementById('search');
  searchForm.prepend(icon('search'));
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('search-text');
    BT.views.transactions.filterBy({ search: input.value.trim() });
    input.value = '';
    if (currentPage() === 'transactions') render('filter-search');
    else location.hash = '#/transactions';
  });
  menuButton.addEventListener('click', () => {
    const open = document.getElementById('sidebar').classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
  themeButton.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    store.update((draft) => BT.actions.setTheme(draft, next));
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

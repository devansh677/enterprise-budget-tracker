// Loads, checks and saves the data. The rest of the app never touches LocalStorage.
(function (BT) {
  'use strict';
  const D = BT.dates;

  const KEY = 'budget-tracker';
  const RECOVERY_KEY = 'budget-tracker-damaged';
  const VERSION = 1;

  function emptyState() {
    const category = (type) => (name, i) => ({ id: `cat_${type}_${i + 1}`, name, type });
    return {
      version: VERSION,
      departments: [],
      categories: [
        ...['Client payments', 'Subscriptions', 'Investments', 'Other income'].map(category('income')),
        ...['Salaries', 'Software and tools', 'Travel', 'Marketing', 'Equipment', 'Utilities and rent', 'Training', 'Other expense']
          .map(category('expense')),
      ],
      budgets: [],
      budgetRevisions: [],
      transactions: [],
      changes: [],
      settings: {
        organisation: 'My organisation', theme: 'system', sample: false,
        thresholds: { warning: 70, critical: 90, exceeded: 100 },
      },
    };
  }

  const isText = (v) => typeof v === 'string' && v.length > 0;
  const isAmount = (v) => Number.isSafeInteger(v) && v >= 0 && v <= BT.money.MAX_PAISE;
  const isOptionalAmount = (v) => v === null || isAmount(v);
  const isPeriod = (v) => /^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/.test(String(v));
  const isTime = (v) => isText(v) && !Number.isNaN(Date.parse(v));

  // Checks saved or imported data one record at a time. Good records are kept,
  // damaged ones are dropped and counted. Returns null if it is not our data at all.
  function check(raw) {
    if (!raw || typeof raw !== 'object' || raw.version !== VERSION) return null;
    const base = emptyState();
    let dropped = 0;
    const keep = (list, test) => {
      if (!Array.isArray(list)) {
        dropped += 1;
        return [];
      }
      const seen = new Set();
      return list.filter((item) => {
        const good = item && typeof item === 'object' && isText(item.id) && !seen.has(item.id) && test(item);
        if (good) seen.add(item.id);
        else dropped += 1;
        return good;
      });
    };

    const departments = keep(raw.departments, (d) => isText(d.name));
    for (const d of departments) {
      if (typeof d.head !== 'string') d.head = '';
      if (!Number.isInteger(d.colour) || d.colour < 0 || d.colour > 7) d.colour = null;
    }
    const departmentIds = new Set(departments.map((d) => d.id));
    const categories = keep(raw.categories, (c) => isText(c.name) && ['income', 'expense'].includes(c.type));
    const categoryTypes = new Map(categories.map((c) => [c.id, c.type]));

    const transactions = keep(raw.transactions, (t) =>
      isText(t.title) && isAmount(t.amount) && t.amount > 0 && D.isValid(t.date) &&
      categoryTypes.has(t.categoryId) && categoryTypes.get(t.categoryId) === t.type &&
      (t.departmentId === null ? t.type === 'income' : departmentIds.has(t.departmentId)) &&
      isTime(t.createdAt) && isTime(t.updatedAt));

    const budgetKeys = new Set();
    const budgets = keep(raw.budgets, (b) => {
      const key = `${b.departmentId}|${b.period}`;
      if (!departmentIds.has(b.departmentId) || !isPeriod(b.period) || !isAmount(b.amount) || budgetKeys.has(key)) return false;
      budgetKeys.add(key);
      return true;
    });
    const budgetRevisions = keep(raw.budgetRevisions, (r) =>
      isText(r.departmentName) && isPeriod(r.period) && isOptionalAmount(r.from) && isOptionalAmount(r.to) && isTime(r.at));
    const changes = keep(raw.changes, (c) => isTime(c.at) && isText(c.action) && isText(c.entity) && isText(c.name) && Array.isArray(c.details) &&
      c.details.every((x) => x && isText(x.field)));

    const saved = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const settings = { ...base.settings };
    if (isText(saved.organisation)) settings.organisation = saved.organisation;
    if (['light', 'dark', 'system'].includes(saved.theme)) settings.theme = saved.theme;
    settings.sample = saved.sample === true;
    const t = saved.thresholds;
    if (t && [t.warning, t.critical, t.exceeded].every(Number.isInteger) && t.warning > 0 && t.warning < t.critical && t.critical <= t.exceeded) {
      settings.thresholds = { warning: t.warning, critical: t.critical, exceeded: t.exceeded };
    }
    return {
      dropped,
      state: { version: VERSION, departments, categories, budgets, budgetRevisions, transactions, changes, settings },
    };
  }

  // storage: window.localStorage, or a stand-in during tests.
  function createStore(storage, makeSample) {
    let state = emptyState();
    let problem = null; // 'damaged' | 'repaired' | 'unavailable' | null
    let dropped = 0;
    const listeners = [];

    function write(next) {
      try {
        storage.setItem(KEY, JSON.stringify(next));
        return true;
      } catch {
        return false; // full, or blocked by the browser
      }
    }

    function read() {
      let text;
      try {
        text = storage.getItem(KEY);
      } catch {
        problem = 'unavailable';
        return makeSample();
      }
      if (text === null) return makeSample();
      let checked = null;
      try {
        checked = check(JSON.parse(text));
      } catch {
        checked = null;
      }
      if (checked && checked.dropped === 0) return checked.state;
      // Keep the damaged copy, so nothing is lost for good.
      try {
        storage.setItem(RECOVERY_KEY, text);
      } catch { /* no room for a copy; carry on with what can be read */ }
      problem = checked ? 'repaired' : 'damaged';
      dropped = checked ? checked.dropped : 0;
      return checked ? checked.state : emptyState();
    }

    function load() {
      problem = null;
      dropped = 0;
      state = read();
      if (!write(state)) problem = 'unavailable';
      return state;
    }

    function commit(next) {
      if (!write(next)) {
        return { ok: false, errors: { form: 'The browser could not save this. Its storage may be full or blocked. Download a backup from Settings.' } };
      }
      state = next;
      listeners.forEach((fn) => fn());
      return { ok: true };
    }

    // Runs an action on a copy. The copy replaces the real data only if the
    // action succeeds and is saved, so a failure can never leave half a change.
    function update(action) {
      const draft = structuredClone(state);
      const result = action(draft);
      if (!result.ok) return result;
      const saved = commit(draft);
      return saved.ok ? result : saved;
    }

    function backup() {
      return JSON.stringify({ app: KEY, exportedAt: new Date().toISOString(), data: state }, null, 2);
    }

    // Reads a backup file without applying it, so the user can confirm first.
    function readBackup(text) {
      let file;
      try {
        file = JSON.parse(text);
      } catch {
        return { ok: false, message: 'This file is not a valid backup. Choose a .json file downloaded from this app.' };
      }
      const checked = file && file.app === KEY ? check(file.data) : null;
      if (!checked) return { ok: false, message: 'This file is not a Budget Tracker backup.' };
      if (checked.dropped) return { ok: false, message: `This backup has ${checked.dropped} damaged record(s), so it was not restored.` };
      return { ok: true, state: checked.state };
    }

    return {
      load, update, backup, readBackup,
      replace: commit,
      get state() { return state; },
      get problem() { return problem; },
      get dropped() { return dropped; },
      subscribe: (fn) => listeners.push(fn),
      damagedCopy() {
        try {
          return storage.getItem(RECOVERY_KEY);
        } catch {
          return null;
        }
      },
    };
  }

  BT.store = { KEY, RECOVERY_KEY, emptyState, check, createStore };
})((globalThis.BT = globalThis.BT || {}));

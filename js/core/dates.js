// Dates are "YYYY-MM-DD" text, months "YYYY-MM", quarters "YYYY-Q1".
// Text avoids time-zone shifts, and it sorts correctly.
// A period is { type: 'month' | 'quarter' | 'year' | 'all', value }.
(function (BT) {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');

  function today(now = new Date()) {
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  // Rejects impossible dates such as 2026-02-30.
  function isValid(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    if (!match) return false;
    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return year >= 2000 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  const monthOf = (iso) => iso.slice(0, 7);
  const yearOf = (text) => text.slice(0, 4);
  const quarterOf = (iso) => `${yearOf(iso)}-Q${Math.ceil(Number(iso.slice(5, 7)) / 3)}`;

  function monthsInQuarter(quarter) {
    const first = (Number(quarter.slice(6)) - 1) * 3 + 1;
    return [0, 1, 2].map((i) => `${yearOf(quarter)}-${pad(first + i)}`);
  }

  function shiftMonth(month, by) {
    const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + by;
    return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
  }

  function monthRange(from, to) {
    const list = [];
    for (let m = from; m <= to; m = shiftMonth(m, 1)) list.push(m);
    return list;
  }

  function daysInMonth(month) {
    return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  }

  // The month, quarter or year that a date falls in.
  function bucket(iso, type) {
    if (type === 'month') return monthOf(iso);
    if (type === 'quarter') return quarterOf(iso);
    return yearOf(iso);
  }

  function inPeriod(iso, period) {
    return period.type === 'all' || bucket(iso, period.type) === period.value;
  }

  // First and last day of a period, for date filters.
  function range(period) {
    if (period.type === 'all') return { from: '', to: '' };
    const months = period.type === 'month' ? [period.value]
      : period.type === 'quarter' ? monthsInQuarter(period.value) : [`${period.value}-01`, `${period.value}-12`];
    const last = months[months.length - 1];
    return { from: `${months[0]}-01`, to: `${last}-${daysInMonth(last)}` };
  }

  // Every day of a month, quarter or year.
  function days(period) {
    const { from, to } = range(period);
    return monthRange(monthOf(from), monthOf(to))
      .flatMap((m) => Array.from({ length: daysInMonth(m) }, (_, i) => `${m}-${pad(i + 1)}`));
  }

  function previous(period) {
    if (period.type === 'month') return { type: 'month', value: shiftMonth(period.value, -1) };
    if (period.type === 'quarter') {
      return { type: 'quarter', value: quarterOf(shiftMonth(monthsInQuarter(period.value)[0], -1)) };
    }
    if (period.type === 'year') return { type: 'year', value: String(Number(period.value) - 1) };
    return null;
  }

  // "Dec 2026", "Oct–Dec 2026", "2026", "All time"
  function label(period) {
    if (period.type === 'month') return `${MONTHS[Number(period.value.slice(5, 7)) - 1]} ${yearOf(period.value)}`;
    if (period.type === 'quarter') {
      const months = monthsInQuarter(period.value).map((m) => MONTHS[Number(m.slice(5)) - 1]);
      return `${months[0]}–${months[2]} ${yearOf(period.value)}`;
    }
    return period.type === 'year' ? period.value : 'All time';
  }

  function formatDate(iso) {
    return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${yearOf(iso)}`;
  }

  function formatTime(timestamp) {
    return new Date(timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }

  BT.dates = {
    today, isValid, monthOf, yearOf, quarterOf, monthsInQuarter, shiftMonth, monthRange,
    daysInMonth, bucket, inPeriod, range, days, daysInMonth, previous, label, formatDate, formatTime,
  };
})((globalThis.BT = globalThis.BT || {}));

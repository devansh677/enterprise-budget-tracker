// Money is stored as a whole number of paise, so sums are always exact.
(function (BT) {
  'use strict';

  const MAX_PAISE = 1000 * 1e7 * 100; // ₹1,000 crore per entry

  const PLAIN = /^\d+(\.\d{1,2})?$/;
  const WITH_COMMAS = /^\d{1,3}(,\d{2,3})+(\.\d{1,2})?$/;

  // "1,25,000.50" -> 12500050. Returns null when the text is not a valid amount.
  function parse(text) {
    const clean = String(text ?? '').replace(/[₹\s]/g, '');
    if (!PLAIN.test(clean) && !WITH_COMMAS.test(clean)) return null;
    const [rupees, decimals = ''] = clean.replace(/,/g, '').split('.');
    const paise = Number(rupees) * 100 + Number(decimals.padEnd(2, '0'));
    return paise <= MAX_PAISE ? paise : null;
  }

  const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const exact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

  // 12500050 -> "₹1,25,000.50". Paise are shown only when there are some.
  function format(paise) {
    return (paise % 100 === 0 ? whole : exact).format(paise / 100);
  }

  // To the nearest rupee, for headline figures. Tables of records show the exact amount.
  function rounded(paise) {
    return format(Math.round(paise / 100) * 100);
  }

  // Short form for chart axes: "₹12.5 L", "₹1.2 Cr".
  function short(paise) {
    const rupees = Math.abs(paise) / 100;
    const sign = paise < 0 ? '-' : '';
    const trim = (n) => String(Number(n.toFixed(1)));
    if (rupees >= 1e7) return `${sign}₹${trim(rupees / 1e7)} Cr`;
    if (rupees >= 1e5) return `${sign}₹${trim(rupees / 1e5)} L`;
    if (rupees >= 1e3) return `${sign}₹${trim(rupees / 1e3)}K`;
    return `${sign}₹${trim(rupees)}`;
  }

  // Plain decimal for form fields and CSV files.
  function toDecimal(paise) {
    const sign = paise < 0 ? '-' : '';
    const abs = Math.abs(paise);
    const rest = abs % 100;
    return sign + Math.floor(abs / 100) + (rest ? '.' + String(rest).padStart(2, '0') : '');
  }

  BT.money = { MAX_PAISE, parse, format, rounded, short, toDecimal };
})((globalThis.BT = globalThis.BT || {}));

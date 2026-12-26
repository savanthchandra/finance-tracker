// All the money maths lives here. No page code, so it is easy to test:
//   node test.js

const Calc = {
  // Local date as YYYY-MM-DD (toISOString would give the wrong day in India before 5:30 am)
  today(d = new Date()) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },

  shiftMonth(month, by) {
    const [y, m] = month.split('-').map(Number);
    return Calc.today(new Date(y, m - 1 + by, 1)).slice(0, 7);
  },

  // One row per category: limit, spent, left and a status
  budgetRows(categories, budgets, expenses, month) {
    const limits = Object.fromEntries(budgets.map((b) => [b.category, Number(b.monthly_limit)]));
    const spent = {};
    for (const e of expenses) {
      if (e.spent_on.startsWith(month)) spent[e.category] = (spent[e.category] || 0) + Number(e.amount);
    }
    return categories.map((category) => {
      const limit = limits[category] || 0;
      const used = Math.round((spent[category] || 0) * 100) / 100;
      const ratio = limit ? used / limit : 0;
      let status = 'ok';
      if (!limit) status = 'none';
      else if (ratio > 1) status = 'over';
      else if (ratio >= 0.8) status = 'near';
      return { category, limit, spent: used, left: limit - used, ratio, status };
    });
  },

  // How far through the month we are: 0 to 1. Null unless it is the current month.
  monthProgress(month, now = new Date()) {
    if (Calc.today(now).slice(0, 7) !== month) return null;
    return now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  },

  // Totals for one stock or fund, from its list of purchases
  holding(holding, lots, asOf = Calc.today()) {
    const mine = lots.filter((l) => l.holding_id === holding.id);
    const units = mine.reduce((s, l) => s + Number(l.units), 0);
    const invested = mine.reduce((s, l) => s + Number(l.units) * Number(l.price), 0);
    const value = units * Number(holding.current_price);
    const gain = value - invested;
    const flows = mine.map((l) => ({ date: l.bought_on, amount: -Number(l.units) * Number(l.price) }));
    if (value > 0) flows.push({ date: asOf, amount: value });
    const first = mine.map((l) => l.bought_on).sort()[0];
    return {
      units, invested, value, gain,
      average: units ? invested / units : 0,
      gainPct: invested ? (gain / invested) * 100 : 0,
      xirr: Calc.xirr(flows),
      daysHeld: first ? Calc.days(first, asOf) : 0,
      lots: mine.sort((a, b) => b.bought_on.localeCompare(a.bought_on)),
    };
  },

  days(from, to) {
    return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
  },

  // XIRR: the yearly rate r that makes the sum of amount / (1 + r)^(years) equal zero.
  // Found by bisection: keep halving a range that must contain the answer.
  xirr(flows) {
    if (!flows.some((f) => f.amount > 0) || !flows.some((f) => f.amount < 0)) return null;
    const start = flows.map((f) => f.date).sort()[0];
    const timed = flows.map((f) => ({ t: Calc.days(start, f.date) / 365, a: f.amount }));
    if (timed.every((f) => f.t === timed[0].t)) return null;
    const npv = (r) => timed.reduce((s, f) => s + f.a / Math.pow(1 + r, f.t), 0);
    let lo = -0.9999;
    let hi = 100; // 10,000% a year; anything beyond is not a meaningful figure
    if (npv(lo) * npv(hi) > 0) return null;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (npv(lo) * npv(mid) <= 0) hi = mid; else lo = mid;
    }
    return ((lo + hi) / 2) * 100;
  },
};

if (typeof module !== 'undefined') module.exports = Calc;

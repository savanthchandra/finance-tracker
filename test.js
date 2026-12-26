// Run with: node test.js
const assert = require('node:assert');
const Calc = require('./calc.js');
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) < tol, `${a} is not close to ${b}`);

// XIRR: 100 grows to 110 in exactly one year = 10%
near(Calc.xirr([{ date: '2025-01-01', amount: -100 }, { date: '2026-01-01', amount: 110 }]), 10);
// A loss: 100 falls to 80 in one year = -20%
near(Calc.xirr([{ date: '2025-01-01', amount: -100 }, { date: '2026-01-01', amount: 80 }]), -20);
// Microsoft's published XIRR example = 37.3362535%
near(Calc.xirr([
  { date: '2008-01-01', amount: -10000 }, { date: '2008-03-01', amount: 2750 },
  { date: '2008-10-30', amount: 4250 }, { date: '2009-02-15', amount: 3250 },
  { date: '2009-04-01', amount: 2750 },
]), 37.3362535, 0.001);
// Bought today: no meaningful yearly rate
assert.equal(Calc.xirr([{ date: '2026-01-01', amount: -100 }, { date: '2026-01-01', amount: 100 }]), null);

// Holding totals
const h = Calc.holding({ id: 'a', current_price: 120 }, [
  { holding_id: 'a', bought_on: '2025-01-01', units: 10, price: 100 },
  { holding_id: 'a', bought_on: '2025-06-01', units: 10, price: 110 },
  { holding_id: 'b', bought_on: '2025-06-01', units: 99, price: 1 },
], '2026-01-01');
assert.equal(h.invested, 2100); assert.equal(h.value, 2400); assert.equal(h.average, 105);
near(h.gainPct, 14.2857);

// Budgets: exact limit is "near", one rupee more is "over", other months ignored
const rows = Calc.budgetRows(['Food', 'Travel', 'Other'],
  [{ category: 'Food', monthly_limit: 1000 }, { category: 'Travel', monthly_limit: 500 }],
  [{ category: 'Food', amount: 1000, spent_on: '2026-02-10' }, { category: 'Food', amount: 50, spent_on: '2026-01-31' },
    { category: 'Travel', amount: 501, spent_on: '2026-02-28' }], '2026-02');
assert.deepEqual(rows.map((r) => r.status), ['near', 'over', 'none']);
assert.equal(rows[1].left, -1);

// Dates
assert.equal(Calc.shiftMonth('2026-01', -1), '2025-12');
assert.equal(Calc.shiftMonth('2026-12', 1), '2027-01');
near(Calc.monthProgress('2026-02', new Date(2026, 1, 14)), 0.5);
assert.equal(Calc.monthProgress('2026-01', new Date(2026, 1, 14)), null);

console.log('All tests passed');

// Where data is saved. Both stores have the same functions, so app.js does not care which is used.

// 1. The real one: Supabase
function supabaseStore(client) {
  const check = ({ data, error }) => { if (error) throw error; return data; };
  return {
    demo: false,
    // Supabase returns at most 1,000 rows at a time, so ask for page after page
    async all(table) {
      const key = table === 'budgets' ? 'category' : 'id';
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const page = check(await client.from(table).select('*').order(key).range(from, from + 999));
        rows.push(...page);
        if (page.length < 1000) return rows;
      }
    },
    async insert(table, row) { return check(await client.from(table).insert(row).select().single()); },
    async update(table, id, row) { return check(await client.from(table).update(row).eq('id', id).select().single()); },
    async remove(table, id) { check(await client.from(table).delete().eq('id', id)); },
    async setBudget(category, limit) {
      if (!limit) check(await client.from('budgets').delete().eq('category', category));
      else check(await client.from('budgets').upsert({ category, monthly_limit: limit }, { onConflict: 'user_id,category' }));
    },
  };
}

// 2. Demo mode: sample data kept in this browser only
function demoStore() {
  const KEY = 'finance-tracker-demo';
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage blocked: keep in memory */ }
  db = db || sampleData();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* same */ } };
  return {
    demo: true,
    async all(table) { return db[table].map((r) => ({ ...r })); },
    async insert(table, row) {
      const saved = { id: 'd' + Date.now() + Math.random().toString(36).slice(2), ...row };
      db[table].push(saved); save(); return { ...saved };
    },
    async update(table, id, row) {
      const found = db[table].find((r) => r.id === id);
      Object.assign(found, row); save(); return { ...found };
    },
    async remove(table, id) {
      db[table] = db[table].filter((r) => r.id !== id);
      if (table === 'holdings') db.lots = db.lots.filter((l) => l.holding_id !== id);
      save();
    },
    async setBudget(category, limit) {
      db.budgets = db.budgets.filter((b) => b.category !== category);
      if (limit) db.budgets.push({ category, monthly_limit: limit });
      save();
    },
  };
}

function sampleData() {
  const now = new Date();
  const month = Calc.today(now).slice(0, 7);
  const day = (n) => `${month}-${String(Math.min(n, now.getDate())).padStart(2, '0')}`;
  const ago = (months, d) => `${Calc.shiftMonth(month, -months)}-${d}`;
  const rows = [
    [1240, 'Food', 'UPI', 'Mess extras', 3], [860, 'Food', 'UPI', 'Dinner with friends', 9],
    [540, 'Food', 'Cash', 'Canteen', 14], [1450, 'Travel', 'Card', 'Train ticket', 5],
    [320, 'Travel', 'UPI', 'Auto', 12], [499, 'Subscriptions', 'Card', 'Music and storage', 2],
    [780, 'Academics', 'UPI', 'Lab manual and prints', 7], [2150, 'Shopping', 'Card', 'Shoes', 11],
    [600, 'Fitness', 'UPI', 'Shuttlecocks', 8], [450, 'Going out', 'UPI', 'Movie', 13],
  ];
  const instalments = [[7, 81.2], [6, 83.9], [5, 82.4], [4, 86.1], [3, 88.7], [2, 87.3], [1, 90.5]];
  return {
    expenses: rows.map(([amount, category, mode, note, d], i) => ({ id: 'e' + i, amount, category, mode, note, spent_on: day(d) })),
    budgets: Object.entries({ Food: 3000, Travel: 2500, Academics: 1500, Subscriptions: 600, Shopping: 2000, Fitness: 1000, 'Going out': 1200 })
      .map(([category, monthly_limit]) => ({ category, monthly_limit })),
    holdings: [
      { id: 'h1', kind: 'fund', name: 'Sample Index Fund', current_price: 92.6, price_date: Calc.today(now) },
      { id: 'h2', kind: 'stock', name: 'Sample Motors', current_price: 688, price_date: Calc.today(now) },
      { id: 'h3', kind: 'stock', name: 'Sample Bank', current_price: 1712, price_date: Calc.today(now) },
    ],
    lots: [
      ...instalments.map(([m, nav], i) => ({ id: 'l' + i, holding_id: 'h1', bought_on: ago(m, '05'), units: 1000 / nav, price: nav })),
      { id: 'l8', holding_id: 'h2', bought_on: ago(5, '18'), units: 4, price: 742 },
      { id: 'l9', holding_id: 'h3', bought_on: ago(8, '12'), units: 2, price: 1530 },
    ],
  };
}

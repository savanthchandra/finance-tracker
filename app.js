// The page: sign-in, the three screens, and the pop-up forms.

const CATEGORIES = ['Food', 'Travel', 'Academics', 'Subscriptions', 'Shopping', 'Fitness', 'Going out', 'Other'];
const MODES = ['UPI', 'Cash', 'Card'];

const $ = (id) => document.getElementById(id);
// Text typed by people must never be treated as HTML
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupees = (n, digits = 0) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
const signed = (n) => (n > 0 ? '+' : '') + rupees(n);
const percent = (n) => (n > 0 ? '+' : '') + n.toFixed(1) + '%';
const tone = (n) => (n > 0 ? 'gain' : n < 0 ? 'loss' : '');
const niceDate = (d) => new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const niceMonth = (m) => new Date(m + '-01T00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

let store = null;
let client = null;
let userId = null;
const state = {
  tab: 'budgets', month: Calc.today().slice(0, 7), search: '', category: '', mode: '',
  expenses: [], budgets: [], holdings: [], lots: [],
};

function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { $('toast').hidden = true; }, 3500);
}

async function load() {
  $('view').innerHTML = '<p class="muted">Loading your entries…</p>';
  try {
    const tables = ['expenses', 'budgets', 'holdings', 'lots'];
    const results = await Promise.all(tables.map((t) => store.all(t)));
    tables.forEach((t, i) => { state[t] = results[i]; });
    render();
  } catch (error) {
    $('view').innerHTML = `<div class="panel empty"><h2>Your entries didn't load</h2><p class="muted">${esc(error.message)}</p><button data-act="reload">Try again</button></div>`;
  }
}

/* ---------- Screens ---------- */

function render() {
  document.querySelectorAll('[data-tab]').forEach((b) => {
    if (b.dataset.tab === state.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $('view').innerHTML = { budgets: budgetsView, expenses: expensesView, investments: investmentsView }[state.tab]();
}

const monthPicker = () => `<div class="month">
  <button data-act="month" data-by="-1" aria-label="Previous month">‹</button><strong>${niceMonth(state.month)}</strong>
  <button data-act="month" data-by="1" aria-label="Next month">›</button></div>`;

function budgetsView() {
  const known = [...new Set([...CATEGORIES, ...state.expenses.map((e) => e.category)])];
  const rows = Calc.budgetRows(known, state.budgets, state.expenses, state.month);
  const spent = rows.reduce((s, r) => s + r.spent, 0);
  const limit = rows.reduce((s, r) => s + r.limit, 0);
  // Only count spending in categories that have a limit, so the two figures match
  const left = limit - rows.filter((r) => r.limit).reduce((s, r) => s + r.spent, 0);
  const pace = Calc.monthProgress(state.month);
  const status = {
    none: () => '<span class="muted">Set a limit</span>',
    ok: (r) => `<span>${rupees(r.left)} left</span>`,
    near: (r) => `<span class="warn">${r.left ? rupees(r.left) + ' left, near limit' : 'Limit reached'}</span>`,
    over: (r) => `<span class="loss">${rupees(-r.left)} over limit</span>`,
  };
  return `<div class="top"><h1>Budgets</h1>${monthPicker()}</div>
    <div class="figures">
      <div class="lead"><small>${left < 0 ? 'Over budget by' : 'Left to spend'}</small><strong class="${limit ? (left < 0 ? 'loss' : 'gain') : ''}">${limit ? rupees(Math.abs(left)) : '–'}</strong></div>
      <div><small>Spent</small><strong>${rupees(spent)}</strong></div>
      <div><small>Total budget</small><strong>${limit ? rupees(limit) : '–'}</strong></div>
    </div>
    <div class="ladder">${rows.map((r) => `<button class="rung ${r.status}" data-act="budget" data-category="${esc(r.category)}">
      ${r.limit ? `<i class="fill" style="width:${Math.min(r.ratio, 1) * 100}%"></i>` : ''}
      ${r.limit && pace ? `<i class="pace" style="width:${pace * 100}%"></i>` : ''}
      <span class="name">${esc(r.category)}</span><span>${rupees(r.spent)} spent</span>
      <span class="muted">${r.limit ? 'of ' + rupees(r.limit) : ''}</span>${status[r.status](r)}</button>`).join('')}</div>
    <small>${pace ? `The white tick marks today: ${Math.round(pace * 100)}% of the month has passed. A bar past the tick means you're spending faster than the month. ` : ''}Tap a category to change its limit.</small>`;
}

function filteredExpenses() {
  const q = state.search.trim().toLowerCase();
  return state.expenses
    .filter((e) => e.spent_on.startsWith(state.month)
      && (!state.category || e.category === state.category) && (!state.mode || e.mode === state.mode)
      && (!q || (e.note + ' ' + e.category).toLowerCase().includes(q)))
    .sort((a, b) => b.spent_on.localeCompare(a.spent_on));
}

function expenseList() {
  const list = filteredExpenses();
  if (!list.length) return `<div class="empty"><p class="muted">No expenses match in ${niceMonth(state.month)}.</p><button data-act="add-expense">Add an expense</button></div>`;
  return `<p><strong>${rupees(list.reduce((s, e) => s + Number(e.amount), 0), 2)}</strong> <span class="muted">across ${list.length} ${list.length === 1 ? 'expense' : 'expenses'}</span></p>
    <div>${list.map((e) => `<div class="expense"><time class="muted">${niceDate(e.spent_on).replace(/ \d{4}$/, '')}</time>
      <p>${esc(e.note || e.category)}<br><small>${esc(e.category)}, ${esc(e.mode)}</small></p>
      <strong>${rupees(e.amount, 2)}</strong><button class="icon" data-act="edit-expense" data-id="${esc(e.id)}">Edit</button></div>`).join('')}</div>`;
}

const options = (list, chosen, all) => (all ? `<option value="">${all}</option>` : '')
  + list.map((o) => `<option ${o === chosen ? 'selected' : ''}>${esc(o)}</option>`).join('');

function expensesView() {
  return `<div class="top"><h1>Expenses</h1>${monthPicker()}</div>
    <div class="filters">
      <label>Search <input id="f-search" value="${esc(state.search)}" placeholder="Note or category"></label>
      <label>Category <select id="f-category">${options(CATEGORIES, state.category, 'All')}</select></label>
      <label>Paid by <select id="f-mode">${options(MODES, state.mode, 'All')}</select></label>
    </div><div class="panel" id="expense-list">${expenseList()}</div>`;
}

function investmentsView() {
  const items = state.holdings.map((h) => ({ h, t: Calc.holding(h, state.lots) })).sort((a, b) => b.t.value - a.t.value);
  const top = `<div class="top"><h1>Investments</h1><button data-act="add-holding">Add stock or fund</button></div>`;
  if (!items.length) return `${top}<div class="panel empty"><h2>No investments yet</h2><p class="muted">Add a stock or mutual fund, then record each purchase or SIP instalment.</p></div>`;
  const invested = items.reduce((s, i) => s + i.t.invested, 0);
  const value = items.reduce((s, i) => s + i.t.value, 0);
  const gain = value - invested;
  return `${top}<div class="figures">
      <div class="lead"><small>Current value</small><strong>${rupees(value)}</strong></div>
      <div><small>Invested</small><strong>${rupees(invested)}</strong></div>
      <div><small>Gain or loss</small><strong class="${tone(gain)}">${signed(gain)}${invested ? ` (${percent(gain / invested * 100)})` : ''}</strong></div>
    </div>${items.map(({ h, t }) => holdingCard(h, t)).join('')}
    <small>XIRR is the yearly return, taking each purchase date into account. For anything held under a year it is stretched to a full year, so treat it with caution.</small>`;
}

function holdingCard(h, t) {
  const fund = h.kind === 'fund';
  const id = esc(h.id);
  return `<section class="panel"><div class="holding-head">
      <div><h2>${esc(h.name)}</h2><small>${fund ? 'Mutual fund' : 'Stock'}. ${fund ? 'NAV' : 'Price'} ${rupees(h.current_price, 2)}, updated ${niceDate(h.price_date)}</small></div>
      <div class="holding-value"><h2>${rupees(t.value)}</h2><span class="${tone(t.gain)}">${signed(t.gain)} (${percent(t.gainPct)})</span></div></div>
    <div class="stats">
      <div><small>Invested</small><span>${rupees(t.invested)}</span></div>
      <div><small>${fund ? 'Units' : 'Shares'}</small><span>${Number(t.units.toFixed(3))}</span></div>
      <div><small>Average ${fund ? 'NAV' : 'price'}</small><span>${rupees(t.average, 2)}</span></div>
      <div><small>XIRR${t.daysHeld < 365 ? ' (under a year)' : ''}</small><span class="${tone(t.xirr)}">${t.xirr === null ? '–' : percent(t.xirr)}</span></div></div>
    <div class="row" style="flex-wrap:wrap"><button data-act="add-lot" data-id="${id}">Add ${fund ? 'instalment' : 'purchase'}</button>
      <button data-act="price" data-id="${id}">Update ${fund ? 'NAV' : 'price'}</button><button class="icon" data-act="edit-holding" data-id="${id}">Edit</button></div>
    ${t.lots.length ? `<details><summary>${t.lots.length} ${fund ? 'instalment' : 'purchase'}${t.lots.length > 1 ? 's' : ''}</summary>
      ${t.lots.map((l) => `<div class="lot"><span>${niceDate(l.bought_on)}</span><span class="muted">${Number(Number(l.units).toFixed(3))} at ${rupees(l.price, 2)}</span>
        <span>${rupees(l.units * l.price)}</span><button class="icon" data-act="edit-lot" data-id="${esc(l.id)}">Edit</button></div>`).join('')}</details>` : ''}
  </section>`;
}

/* ---------- Pop-up forms ---------- */

// fields: HTML. onSave gets the form values. onDelete is optional and asks twice.
function openForm({ title, fields, save = 'Save', onSave, remove = 'Delete', warning = '', onDelete }) {
  const form = $('dialog-form');
  form.innerHTML = `<h2>${esc(title)}</h2>${fields}<p id="form-error" class="loss" role="alert" hidden></p>
    <div class="row">${onDelete ? `<button type="button" class="danger" id="form-delete">${remove}</button>` : ''}
    <button type="button" id="form-cancel">Cancel</button><button class="primary" id="form-save">${save}</button></div>`;
  const run = async (job) => {
    form.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try { await job(); $('dialog').close(); render(); } catch (error) {
      $('form-error').textContent = `Not saved: ${error.message}`;
      $('form-error').hidden = false;
      form.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    }
  };
  form.onsubmit = (event) => { event.preventDefault(); const values = Object.fromEntries(new FormData(form)); run(() => onSave(values)); };
  $('form-cancel').onclick = () => $('dialog').close();
  if (onDelete) {
    $('form-delete').onclick = (event) => {
      const button = event.currentTarget;
      if (button.dataset.sure) return run(onDelete);
      button.dataset.sure = 'yes';
      button.textContent = 'Tap again to delete';
      if (warning) { $('form-error').textContent = warning; $('form-error').hidden = false; }
    };
  }
  $('dialog').showModal();
}

const numberField = (label, name, value = '', step = '0.01', min = step) => `<label>${label} <input name="${name}" type="number" inputmode="decimal" min="${min}" step="${step}" value="${esc(value)}" required></label>`;
const dateField = (label, name, value) => `<label>${label} <input name="${name}" type="date" max="${Calc.today()}" value="${esc(value)}" required></label>`;

async function saveRow(table, id, row) {
  const saved = id ? await store.update(table, id, row) : await store.insert(table, row);
  state[table] = [...state[table].filter((r) => r.id !== saved.id), saved];
  return saved;
}
async function deleteRow(table, id) {
  await store.remove(table, id);
  state[table] = state[table].filter((r) => r.id !== id);
}

function expenseForm(e) {
  const categories = e && !CATEGORIES.includes(e.category) ? [...CATEGORIES, e.category] : CATEGORIES;
  openForm({
    title: e ? 'Edit expense' : 'Add expense', save: e ? 'Save' : 'Add expense',
    fields: numberField('Amount (₹)', 'amount', e?.amount)
      + `<label>Category <select name="category">${options(categories, e?.category)}</select></label>
         <label>Paid by <select name="mode">${options(MODES, e?.mode)}</select></label>`
      + dateField('Date', 'spent_on', e?.spent_on || Calc.today())
      + `<label>Note (optional) <input name="note" maxlength="200" value="${esc(e?.note || '')}"></label>`,
    async onSave(v) {
      const saved = await saveRow('expenses', e?.id, { ...v, amount: Number(v.amount), note: v.note.trim() });
      const row = Calc.budgetRows([saved.category], state.budgets, state.expenses, saved.spent_on.slice(0, 7))[0];
      if (row.status === 'over') toast(`${row.category} is ${rupees(-row.left)} over its limit`);
      else if (row.status === 'near') toast(`${row.category} is at ${Math.round(row.ratio * 100)}% of its limit`);
      else toast('Expense saved');
    },
    onDelete: e && (() => deleteRow('expenses', e.id)),
  });
}

function budgetForm(category) {
  const current = state.budgets.find((b) => b.category === category);
  const set = async (limit) => {
    await store.setBudget(category, limit);
    state.budgets = state.budgets.filter((b) => b.category !== category);
    if (limit) state.budgets.push({ category, monthly_limit: limit });
  };
  openForm({
    title: `${category} budget`, save: 'Save limit', remove: 'Remove limit',
    fields: numberField('Monthly limit (₹)', 'limit', current?.monthly_limit) + '<small>Applies to every month.</small>',
    onSave: (v) => set(Number(v.limit)),
    onDelete: current && (() => set(0)),
  });
}

function holdingForm(h) {
  openForm({
    title: h ? 'Edit investment' : 'Add stock or fund',
    fields: `<label>Name <input name="name" maxlength="80" value="${esc(h?.name || '')}" required></label>
      <label>Type <select name="kind"><option value="stock">Stock</option><option value="fund" ${h?.kind === 'fund' ? 'selected' : ''}>Mutual fund or SIP</option></select></label>`
      + (h ? '' : numberField('Current price or NAV (₹)', 'current_price', '', '0.0001')),
    warning: 'This also deletes every purchase recorded under it.',
    async onSave(v) {
      const row = { name: v.name.trim(), kind: v.kind };
      if (!row.name) throw new Error('enter a name');
      if (!h) Object.assign(row, { current_price: Number(v.current_price), price_date: Calc.today() });
      await saveRow('holdings', h?.id, row);
    },
    onDelete: h && (async () => {
      await deleteRow('holdings', h.id);
      state.lots = state.lots.filter((l) => l.holding_id !== h.id);
    }),
  });
}

function priceForm(h) {
  openForm({
    title: `Update ${h.name}`,
    fields: numberField(h.kind === 'fund' ? 'Latest NAV (₹)' : 'Latest price (₹)', 'price', h.current_price, '0.0001', '0'),
    onSave: (v) => saveRow('holdings', h.id, { current_price: Number(v.price), price_date: Calc.today() }),
  });
}

function lotForm(h, lot) {
  const fund = h.kind === 'fund';
  // For funds you know the amount paid and the NAV; units are worked out from those
  const amount = lot && Math.round(lot.units * lot.price * 100) / 100;
  openForm({
    title: `${lot ? 'Edit' : 'Add'} ${fund ? 'instalment' : 'purchase'}`,
    fields: `<p class="muted">${esc(h.name)}</p>` + dateField('Date', 'bought_on', lot?.bought_on || Calc.today())
      + (fund ? numberField('Amount invested (₹)', 'amount', amount) + numberField('NAV on that date (₹)', 'price', lot?.price, '0.0001')
        : numberField('Number of shares', 'units', lot?.units, '0.000001') + numberField('Buy price per share (₹)', 'price', lot?.price, '0.0001')),
    async onSave(v) {
      const price = Number(v.price);
      const units = fund ? Math.round((Number(v.amount) / price) * 1e6) / 1e6 : Number(v.units);
      await saveRow('lots', lot?.id, { holding_id: h.id, bought_on: v.bought_on, price, units });
    },
    onDelete: lot && (() => deleteRow('lots', lot.id)),
  });
}

/* ---------- Clicks and typing ---------- */

const byId = (table, id) => state[table].find((r) => r.id === id);
const actions = {
  reload: load,
  month: (d) => { state.month = Calc.shiftMonth(state.month, Number(d.by)); render(); },
  budget: (d) => budgetForm(d.category),
  'add-expense': () => expenseForm(),
  'edit-expense': (d) => expenseForm(byId('expenses', d.id)),
  'add-holding': () => holdingForm(),
  'edit-holding': (d) => holdingForm(byId('holdings', d.id)),
  price: (d) => priceForm(byId('holdings', d.id)),
  'add-lot': (d) => lotForm(byId('holdings', d.id)),
  'edit-lot': (d) => { const lot = byId('lots', d.id); lotForm(byId('holdings', lot.holding_id), lot); },
};
document.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-tab]');
  if (tab) { state.tab = tab.dataset.tab; render(); return; }
  const button = event.target.closest('[data-act]');
  if (button) actions[button.dataset.act](button.dataset);
});
document.addEventListener('input', (event) => {
  const field = { 'f-search': 'search', 'f-category': 'category', 'f-mode': 'mode' }[event.target.id];
  if (field) { state[field] = event.target.value; $('expense-list').innerHTML = expenseList(); }
});

/* ---------- Sign in ---------- */

let authMode = 'signin';
const AUTH = {
  signin: { title: 'Sign in', button: 'Sign in', other: 'Create an account', help: 'Track budgets, expenses and investments. Only you can see your entries in the app.' },
  signup: { title: 'Create an account', button: 'Create account', other: 'I already have an account', help: 'Use a password of at least 8 characters.' },
  forgot: { title: 'Reset password', button: 'Send reset link', other: 'Back to sign in', help: 'We\'ll email you a link to set a new password.' },
  newpass: { title: 'Set a new password', button: 'Save password', other: '', help: 'Use at least 8 characters.' },
};

function showAuth(mode, message = '') {
  authMode = mode;
  const text = AUTH[mode];
  $('auth').hidden = false;
  $('app').hidden = true;
  $('auth-title').textContent = text.title;
  $('auth-help').textContent = text.help;
  $('auth-submit').textContent = text.button;
  $('auth-switch').textContent = text.other;
  $('auth-switch').hidden = !text.other;
  $('auth-forgot').hidden = mode !== 'signin';
  $('email-row').hidden = mode === 'newpass';
  $('email').disabled = mode === 'newpass';
  $('password-row').hidden = mode === 'forgot';
  $('password').disabled = mode === 'forgot';
  $('password').autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
  $('auth-message').textContent = message;
}

function showApp() {
  $('auth').hidden = true;
  $('app').hidden = false;
  $('password').value = '';
  load();
}

$('auth-switch').onclick = () => showAuth(authMode === 'signin' ? 'signup' : 'signin');
$('auth-forgot').onclick = () => showAuth('forgot');
$('auth-form').onsubmit = async (event) => {
  event.preventDefault();
  const email = $('email').value.trim();
  const password = $('password').value;
  const here = location.origin + location.pathname;
  $('auth-submit').disabled = true;
  $('auth-message').textContent = '';
  try {
    if (authMode === 'signin') {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else if (authMode === 'signup') {
      const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: here } });
      if (error) throw error;
      if (!data.session) showAuth('signin', 'Check your email for a confirmation link, then sign in.');
    } else if (authMode === 'forgot') {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: here });
      if (error) throw error;
      showAuth('signin', 'If that email has an account, a reset link is on its way.');
    } else {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      showApp();
    }
  } catch (error) {
    $('auth-message').textContent = error.message;
  }
  $('auth-submit').disabled = false;
};
$('sign-out').onclick = async () => {
  const { error } = await client.auth.signOut();
  if (error) toast(`Not signed out: ${error.message}`);
};

/* ---------- Start ---------- */

if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_KEY) {
  $('banner').textContent = 'Demo mode: sample data, saved only in this browser. Add your Supabase details in config.js to turn on accounts.';
  $('banner').hidden = false;
  $('sign-out').hidden = true;
  store = demoStore();
  showApp();
} else {
  client = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
  store = supabaseStore(client);
  // Runs on page load, sign in, sign out, and when a password reset link is opened
  client.auth.onAuthStateChange((event, session) => {
    // setTimeout: Supabase advises against calling it again from inside this function
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') { userId = session.user.id; showAuth('newpass'); return; }
      const id = session?.user.id || null;
      if (id && id === userId) return; // only a token refresh
      userId = id;
      for (const table of ['expenses', 'budgets', 'holdings', 'lots']) state[table] = [];
      $('view').innerHTML = '';
      if ($('dialog').open) $('dialog').close();
      if (id) showApp(); else showAuth('signin');
    });
  });
}

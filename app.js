/* MyMoney – expense & income tracker (web app). All data stays in this browser (localStorage). */
'use strict';

// ---------- Data ----------
const KEY = 'mymoney.v1';
const CATS = {
  food: ['🍔', 'Food', '--exp'], coffee: ['☕', 'Coffee', '#c08457'], transport: ['🚌', 'Transport', '--amber'],
  shopping: ['🛍️', 'Shopping', '--inc'], rent: ['🏠', 'Rent', '--acc'], fun: ['🎬', 'Fun', '#5b8cff'],
  health: ['💊', 'Health', '#2ec4b6'], bills: ['🧾', 'Bills', '#e879a6'], other: ['📦', 'Other', '--mut'],
  salary: ['💼', 'Salary', '--inc'], freelance: ['💻', 'Freelance', '--inc'], gift: ['🎁', 'Gift', '--inc'], otherIncome: ['💰', 'Other', '--mut'],
};
const EXPENSE_CATS = ['food', 'coffee', 'transport', 'shopping', 'rent', 'fun', 'health', 'bills', 'other'];
const INCOME_CATS = ['salary', 'freelance', 'gift', 'otherIncome'];
const catColor = c => { const v = (CATS[c] || CATS.other)[2]; return v.startsWith('--') ? `var(${v})` : v; };
const catEmoji = c => (CATS[c] || CATS.other)[0];
const catName = c => (CATS[c] || CATS.other)[1];

const defaults = () => ({
  txns: [],
  settings: { appearance: 'dark', currency: 'EUR', name: '', monthlyBudget: 2000, catBudgets: {}, goal: { name: 'Holiday fund', target: 2000, saved: 0 } },
});
let db = load();
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.txns)) { const base = defaults(); return { txns: d.txns, settings: { ...base.settings, ...d.settings, goal: { ...base.settings.goal, ...(d.settings || {}).goal } } }; }
  } catch (e) { /* fall through */ }
  return defaults();
}
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ---------- Formatting ----------
const S = () => db.settings;
function money(v, { sign = false, cents } = {}) {
  const showCents = cents ?? Math.abs(v) % 1 > 0.004;
  let txt;
  try { txt = new Intl.NumberFormat(undefined, { style: 'currency', currency: S().currency, minimumFractionDigits: showCents ? 2 : 0, maximumFractionDigits: showCents ? 2 : 0 }).format(Math.abs(v)); }
  catch (e) { txt = Math.abs(v).toFixed(showCents ? 2 : 0); }
  if (sign) return (v < 0 ? '−' : '+') + txt;
  return (v < 0 ? '−' : '') + txt;
}
function currencySymbol() {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: S().currency }).formatToParts(0).find(p => p.type === 'currency').value; } catch (e) { return S().currency; }
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const signed = t => t.income ? t.amount : -t.amount;
const title = t => t.note || catName(t.cat);
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monthName = d => d.toLocaleDateString(undefined, { month: 'long' });

// ---------- Sums ----------
function summary(month = new Date()) {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const txns = db.txns.filter(t => { const d = new Date(t.date); return d >= start && d < end; });
  const income = txns.filter(t => t.income).reduce((a, t) => a + t.amount, 0);
  const expense = txns.filter(t => !t.income).reduce((a, t) => a + t.amount, 0);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const now = new Date();
  const isThisMonth = now.getFullYear() === month.getFullYear() && now.getMonth() === month.getMonth();
  const daysLeft = isThisMonth ? days - now.getDate() + 1 : 0;
  const budget = S().monthlyBudget || 0;
  const byCat = {};
  txns.filter(t => !t.income).forEach(t => { byCat[t.cat] = (byCat[t.cat] || 0) + t.amount; });
  const cats = Object.entries(byCat).map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount);
  const weeks = [];
  for (let w = 0; w * 7 < days; w++) {
    const f = new Date(start.getFullYear(), start.getMonth(), 1 + w * 7), to = new Date(start.getFullYear(), start.getMonth(), 8 + w * 7);
    const it = txns.filter(t => { const d = new Date(t.date); return d >= f && d < to; });
    weeks.push({ label: 'W' + (w + 1), income: it.filter(t => t.income).reduce((a, t) => a + t.amount, 0), expense: it.filter(t => !t.income).reduce((a, t) => a + t.amount, 0) });
  }
  return { start, txns, income, expense, net: income - expense, budget, used: budget ? expense / budget : 0, left: Math.max(budget - expense, 0), daysLeft, cats, weeks,
    spent: c => byCat[c] || 0 };
}
const sorted = () => [...db.txns].sort((a, b) => new Date(b.date) - new Date(a.date));

// ---------- Small parts ----------
const ICONS = {
  home: '<path d="M3 10l8-6 8 6v9h-5v-6H8v6H3z"/>', list: '<path d="M4 6h14M4 11h14M4 16h10"/>', chart: '<path d="M4 18V9M10 18V4M16 18v-7"/>',
  pie: '<path d="M11 3a8 8 0 1 0 8 8h-8z"/><path d="M14 2v6h6a6 6 0 0 0-6-6z"/>',
  gear: '<circle cx="11" cy="11" r="3"/><path d="M11 2v3M11 17v3M2 11h3M17 11h3M4.6 4.6l2.1 2.1M15.3 15.3l2.1 2.1M4.6 17.4l2.1-2.1M15.3 6.7l2.1-2.1"/>',
  back: '<path d="M14 4l-7 7 7 7"/>', search: '<circle cx="10" cy="10" r="6"/><path d="M15 15l4 4"/>', del: '<path d="M8 5h11v12H8l-5-6z"/><path d="M11 9l4 4M15 9l-4 4"/>',
};
const icon = n => `<svg viewBox="0 0 22 22">${ICONS[n]}</svg>`;
function ring(p, size, sw, label = '', sub = '') {
  const r = 16, c = 2 * Math.PI * r, v = Math.min(Math.max(p, 0), 1), col = p > 1 ? 'var(--exp)' : 'var(--acc)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}" fill="none" stroke="var(--card2)" stroke-width="${sw}"/>` +
    `<circle cx="20" cy="20" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c * v} ${c}" transform="rotate(-90 20 20)"/>` +
    (label ? `<text x="20" y="${sub ? 20.5 : 23}" text-anchor="middle" font-size="8.5" font-weight="700" fill="var(--tx)">${label}</text>` : '') +
    (sub ? `<text x="20" y="26.5" text-anchor="middle" font-size="3.8" fill="var(--mut)">${sub}</text>` : '') + '</svg>';
}
const pct = v => Math.round(v * 100) + '%';
function txRow(t, timeOnly = false) {
  const d = new Date(t.date), now = new Date(), y = new Date(now - 864e5);
  const when = timeOnly ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) :
    sameDay(d, now) ? 'Today' : sameDay(d, y) ? 'Yesterday' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return `<div class="tx"><span class="ic">${catEmoji(t.cat)}</span><div class="mid"><div class="t">${esc(title(t))}</div><div class="s">${t.note ? catName(t.cat) + ' · ' : ''}${when}</div></div>` +
    `<span class="a num ${t.income ? 'inc' : ''}">${money(signed(t), { sign: true })}</span>` +
    (timeOnly ? `<button class="swipe-del" data-action="delete" data-id="${t.id}" aria-label="Delete ${esc(title(t))}">✕</button>` : '') + '</div>';
}
function toast(msg) { const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }

// ---------- Pages ----------
let ui = { page: 'home', filter: 'all', search: '', statsOffset: 0, add: null, editBudgets: false };

function pageHome() {
  const s = summary(), list = sorted().slice(0, 5), h = new Date().getHours();
  const greet = h >= 5 && h < 12 ? 'Good morning' : h < 18 && h >= 12 ? 'Good afternoon' : 'Good evening';
  return `<div class="page">
  <div class="row"><div><div class="mut" style="font-size:14px">${greet}</div><div style="font-size:26px;font-weight:700">${esc(S().name || 'Your money')}</div></div><span class="sp"></span>
    <button class="iconbtn" data-nav="settings" aria-label="Settings">${icon('gear')}</button></div>
  <div class="card" style="padding:16px"><div class="mut" style="font-size:13px">${monthName(s.start)} balance</div>
    <div class="big num" style="margin:4px 0 14px">${money(s.net)}</div>
    <div class="row gap10"><div class="pill" style="background:color-mix(in srgb,var(--inc) 14%,transparent)"><div class="l">↓ Income</div><div class="v inc num">${money(s.income)}</div></div>
    <div class="pill" style="background:color-mix(in srgb,var(--exp) 14%,transparent)"><div class="l">↑ Expenses</div><div class="v exp num">${money(s.expense)}</div></div></div></div>
  ${backupNudge()}
  <button class="card row" style="width:100%;text-align:left;gap:14px" data-nav="budgets">${ring(s.used, 58, 4.5, pct(s.used))}
    <div><div style="font-weight:600;font-size:15px">Monthly budget</div><div class="mut" style="font-size:13px;margin-top:2px">${money(s.left)} left · ${s.daysLeft} days</div></div></button>
  <div class="row" style="margin:18px 2px 0"><b style="font-size:17px">Recent</b><span class="sp"></span>${list.length ? '<button class="link" data-nav="activity">See all</button>' : ''}</div>
  <div class="card" style="padding:4px 14px">${list.length ? list.map(t => txRow(t)).join('') : '<div class="empty"><div class="e">✨</div>No transactions yet.<br>Tap + to add your first one.</div>'}</div>
  </div>`;
}

function backupNudge() {
  if (!db.txns.length) return '';
  const last = S().lastBackup ? new Date(S().lastBackup) : null, days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  if (last && days < 7) return '';
  return `<div class="card row gap10" style="border:1.5px solid var(--acc)"><span style="font-size:20px">💾</span><div style="flex:1;font-size:13px"><b style="font-size:14px">${last ? `Last backup ${days} days ago` : 'No backup yet'}</b><div class="mut" style="margin-top:2px">Save a copy to Files or iCloud Drive so you never lose your entries.</div></div><button class="chip on" data-action="backup">Back up</button></div>`;
}

function pageActivity() {
  const q = ui.search.toLowerCase();
  const items = sorted().filter(t => (ui.filter === 'all' || (ui.filter === 'income') === t.income) && (!q || title(t).toLowerCase().includes(q) || catName(t.cat).toLowerCase().includes(q)));
  const groups = [];
  items.forEach(t => { const k = startOfDay(new Date(t.date)).getTime(); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, items: [] }); g.items.push(t); });
  const now = new Date(), label = k => { const d = new Date(k); return sameDay(d, now) ? 'Today' : sameDay(d, new Date(now - 864e5)) ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); };
  return `<div class="page"><div class="h1">Activity</div>
  <div class="card row gap8" style="padding:10px 12px"><span class="mut" style="width:18px;height:18px;display:inline-flex">${icon('search').replace('<svg', '<svg style="width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8"')}</span>
    <input id="search" placeholder="Search transactions" value="${esc(ui.search)}" style="flex:1;background:none;border:0;outline:0;font-size:15px"></div>
  <div class="row gap8" style="margin-top:12px">${['all', 'income', 'expenses'].map(f => `<button class="chip ${ui.filter === f ? 'on' : ''}" data-filter="${f}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}</div>
  ${groups.length ? groups.map(g => { const net = g.items.reduce((a, t) => a + signed(t), 0); return `<div class="sec">${label(g.k)} · <span class="${net >= 0 ? 'inc' : 'exp'}">${money(net, { sign: true })}</span></div><div class="card" style="padding:4px 14px">${g.items.map(t => txRow(t, true)).join('')}</div>`; }).join('')
    : `<div class="empty"><div class="e">🗂️</div>${db.txns.length ? 'No matches.' : 'Nothing here yet.<br>Tap + to add a transaction.'}</div>`}
  </div>`;
}

function pageStats() {
  const now = new Date(), month = new Date(now.getFullYear(), now.getMonth() + ui.statsOffset, 1);
  const s = summary(month), prev = summary(new Date(month.getFullYear(), month.getMonth() - 1, 1));
  const max = Math.max(1, ...s.weeks.flatMap(w => [w.income, w.expense]));
  const bars = s.weeks.map(w => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:5px"><div class="row" style="align-items:flex-end;gap:4px;height:110px">
    <span style="width:14px;height:${Math.max(3, w.income / max * 110)}px;background:var(--inc);border-radius:4px"></span><span style="width:14px;height:${Math.max(3, w.expense / max * 110)}px;background:var(--exp);border-radius:4px"></span></div><span class="mut" style="font-size:11px">${w.label}</span></div>`).join('');
  let donut = '';
  if (s.cats.length) {
    const C = 2 * Math.PI * 15; let off = 0;
    donut = `<svg width="124" height="124" viewBox="0 0 40 40" aria-hidden="true">` + s.cats.map(c => { const p = c.amount / s.expense, seg = `<circle cx="20" cy="20" r="15" fill="none" stroke="${catColor(c.cat)}" stroke-width="6" stroke-dasharray="${Math.max(C * p - .8, .1)} ${C}" stroke-dashoffset="${-C * off}" transform="rotate(-90 20 20)"/>`; off += p; return seg; }).join('') +
      `<text x="20" y="22" text-anchor="middle" font-size="5" font-weight="700" fill="var(--tx)">${money(s.expense, { cents: false })}</text></svg>`;
  }
  let tip = '';
  if (prev.expense > 0 && s.expense > 0) {
    let best = null;
    s.cats.forEach(c => { const b = prev.spent(c.cat); if (b > 0) { const ch = (c.amount - b) / b; if (!best || Math.abs(ch) > Math.abs(best.ch)) best = { cat: c.cat, ch }; } });
    if (best && Math.abs(best.ch) >= .05) tip = `<div class="card row gap10"><span style="font-size:20px">💡</span><span style="font-size:14px">You spent <b class="${best.ch < 0 ? 'inc' : 'exp'}">${Math.round(Math.abs(best.ch) * 100)}% ${best.ch < 0 ? 'less' : 'more'}</b> on ${catName(best.cat).toLowerCase()} than the month before.</span></div>`;
  }
  return `<div class="page"><div class="row"><div class="h1">Stats</div><span class="sp"></span>
    <div class="chip row" style="gap:10px"><button data-stats="-1" aria-label="Previous month">‹</button><span>${month.toLocaleDateString(undefined, ui.statsOffset > -12 ? { month: 'long' } : { month: 'short', year: 'numeric' })}</span><button data-stats="1" aria-label="Next month" ${ui.statsOffset >= 0 ? 'disabled style="opacity:.3"' : ''}>›</button></div></div>
  <div class="card" style="padding:16px"><div class="row" style="align-items:flex-start"><div><div class="mut" style="font-size:12px">Net this month</div><div class="num ${s.net >= 0 ? 'inc' : 'exp'}" style="font-size:26px;font-weight:700">${money(s.net, { sign: true })}</div></div><span class="sp"></span>
    <span class="mut" style="font-size:12px"><span class="inc">●</span> In &nbsp;<span class="exp">●</span> Out</span></div>
    <div class="row" style="align-items:flex-end;gap:10px;margin-top:12px">${bars}</div></div>
  <div class="card" style="padding:16px"><b style="font-size:16px">Where it went</b>
    ${s.cats.length ? `<div class="row" style="gap:16px;margin-top:10px">${donut}<div style="flex:1;min-width:0">${s.cats.slice(0, 6).map(c => `<div class="legend"><i style="background:${catColor(c.cat)}"></i>${catName(c.cat)}<b class="num">${money(c.amount, { cents: false })}</b></div>`).join('')}</div></div>`
      : '<div class="empty">No spending this month.</div>'}</div>
  ${tip}</div>`;
}

function pageBudgets() {
  const s = summary(), g = S().goal, budgeted = EXPENSE_CATS.filter(c => (S().catBudgets[c] || 0) > 0);
  const perDay = s.daysLeft ? s.left / s.daysLeft : 0, gp = g.target > 0 ? g.saved / g.target : 0;
  return `<div class="page"><div class="row"><div class="h1">Budgets</div><span class="sp"></span><button class="chip" data-action="edit-budgets">Edit</button></div>
  <div class="card row" style="gap:16px;padding:16px">${ring(s.used, 92, 4.5, pct(s.used), 'used')}
    <div><div class="mut" style="font-size:12px">Monthly budget</div><div style="font-size:22px;font-weight:700" class="num">${money(s.expense, { cents: false })} <span class="mut" style="font-size:14px;font-weight:500">/ ${money(s.budget, { cents: false })}</span></div>
    <div style="font-size:13px;font-weight:600;margin-top:3px" class="${s.left > 0 ? 'inc' : 'exp'}">${s.left > 0 ? `≈ ${money(perDay, { cents: false })}/day left` : 'Over budget'}</div></div></div>
  <div class="sec">Categories</div>
  <div class="card">${budgeted.length ? budgeted.map(c => { const lim = S().catBudgets[c], sp = s.spent(c); return `<div style="padding:8px 0"><div class="row" style="margin-bottom:7px"><span style="margin-right:8px">${catEmoji(c)}</span><b style="font-size:15px">${catName(c)}</b><span class="sp"></span><span class="num mut" style="font-size:13px"><b style="color:var(--tx)">${money(sp, { cents: false })}</b> / ${money(lim, { cents: false })}</span></div><div class="bar"><i style="width:${Math.min(sp / lim, 1) * 100}%;background:${sp > lim ? 'var(--exp)' : catColor(c)}"></i></div></div>`; }).join('')
    : '<div class="empty" style="padding:14px">No category budgets yet.<br>Tap Edit to set some.</div>'}</div>
  <div class="sec">Savings goal</div>
  <div class="card"><div class="row"><span style="font-size:20px;margin-right:8px">🏝️</span><b style="font-size:15px">${esc(g.name)}</b><span class="sp"></span><b class="acc">${pct(Math.min(gp, 1))}</b></div>
    <div class="bar" style="height:10px;margin-top:9px"><i style="width:${Math.min(gp, 1) * 100}%;background:var(--acc)"></i></div>
    <div class="row" style="margin-top:8px"><span class="mut" style="font-size:12px">${money(g.saved, { cents: false })} of ${money(g.target, { cents: false })}</span><span class="sp"></span><button class="acc" style="font-size:14px;font-weight:600" data-action="goal-add">+ Add money</button></div></div>
  </div>`;
}

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'AFN', 'PKR', 'INR', 'TRY', 'AED', 'SAR', 'CAD', 'AUD', 'JPY', 'SEK', 'NOK', 'DKK', 'PLN', 'BRL', 'MXN', 'CNY'];
function pageSettings() {
  const st = S();
  const tile = (key, bg, card, ink, label) => `<button class="theme ${st.appearance === key ? 'on' : ''}" data-theme-pick="${key}"><div class="pv" style="background:${bg}"><div style="height:7px;width:60%;border-radius:3px;background:${ink};opacity:.8"></div><div style="height:30px;border-radius:7px;background:${card};margin-top:7px"></div><div style="height:6px;width:40%;border-radius:3px;background:${ink};opacity:.4;margin-top:6px"></div></div><div class="lb">${st.appearance === key ? '● ' : ''}${label}</div></button>`;
  return `<div class="page"><button class="row link" data-nav="home" style="gap:4px"><span style="width:18px;height:18px;display:inline-flex">${icon('back').replace('<svg', '<svg style="width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2"')}</span>Home</button>
  <div class="h1" style="margin-top:6px">Settings</div>
  <div class="sec">Appearance</div>
  <div class="card"><div class="themes">${tile('dark', '#000', '#1c1c1f', '#f5f5f7', 'Dark')}${tile('light', '#ece6dc', '#f6f2eb', '#1e1b16', 'Light')}${tile('auto', 'linear-gradient(90deg,#ece6dc 50%,#000 50%)', '#888', '#888', 'Auto')}</div></div>
  <div class="sec">General</div>
  <div class="card" style="padding:2px 14px">
    <label class="field">Your name<input data-setting="name" value="${esc(st.name)}" placeholder="Optional"></label>
    <label class="field">Currency<select data-setting="currency">${(CURRENCIES.includes(st.currency) ? CURRENCIES : [st.currency, ...CURRENCIES]).map(c => `<option ${c === st.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  </div>
  <div class="sec">Your data</div>
  <div class="card" style="padding:2px 14px">
    <button class="field" style="width:100%" data-action="backup">💾&nbsp; Save a backup<span class="mut" style="margin-left:auto">›</span></button>
    <label class="field" style="cursor:pointer">📥&nbsp; Restore a backup<span class="mut" style="margin-left:auto">›</span><input type="file" accept="application/json,.json" data-action="restore" hidden></label>
    <button class="field" style="width:100%" data-action="csv">📤&nbsp; Export to CSV<span class="mut" style="margin-left:auto">›</span></button>
    <button class="field exp" style="width:100%" data-action="wipe">Delete all transactions</button>
  </div>
  <p class="mut" style="font-size:12px;margin:10px 4px;line-height:1.5">Your data is saved only on this phone, in Safari. Save a backup now and then so you never lose it.</p>
  </div>`;
}

// ---------- Add sheet ----------
function sheetAdd() {
  const a = ui.add, cats = a.income ? INCOME_CATS : EXPENSE_CATS, amt = parseFloat(a.text || '0');
  return `<div class="backdrop" data-action="close"></div><div class="sheet" role="dialog" aria-label="New transaction"><div class="grab"></div>
  <div class="row"><button class="link" data-action="close">Cancel</button><span class="sp"></span><b>New</b><span class="sp"></span><span style="width:50px"></span></div>
  <div class="seg" style="margin-top:12px"><button class="${a.income ? '' : 'on exp'}" data-type="expense">Expense</button><button class="${a.income ? 'on inc' : ''}" data-type="income">Income</button></div>
  <div class="amount num" style="color:${a.text ? 'var(--tx)' : 'var(--mut)'}">${esc(currencySymbol())}${esc(a.text || '0')}</div>
  <input class="note" id="note" placeholder="Add a note…" value="${esc(a.note)}" maxlength="60">
  <div class="cats">${cats.map(c => `<button class="cat ${a.cat === c ? 'on' : ''}" data-cat="${c}">${catEmoji(c)}<span>${catName(c)}</span></button>`).join('')}</div>
  <div class="datebox"><span class="mut">📅</span><input type="date" id="date" value="${a.date}"></div>
  <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map(k => `<button data-key="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k === '⌫' ? icon('del').replace('<svg', '<svg style="width:24px;height:24px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round"') : k}</button>`).join('')}</div>
  <button class="primary" data-action="save" ${amt > 0 ? '' : 'disabled'}>${a.income ? 'Save income' : 'Save expense'}</button></div>`;
}
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function openAdd(income = false, cat = null) {
  ui.add = { income, cat: cat && CATS[cat] ? cat : (income ? 'salary' : 'food'), text: '', note: '', date: todayISO() };
  if (cat && INCOME_CATS.includes(cat)) ui.add.income = true;
  renderSheet();
}
function closeAdd() { ui.add = null; renderSheet(); if (location.hash.startsWith('#add')) history.replaceState(null, '', '#' + ui.page); }
function press(k) {
  let t = ui.add.text;
  if (k === '⌫') t = t.slice(0, -1);
  else if (k === '.') { if (!t.includes('.')) t = (t || '0') + '.'; }
  else { if (t.includes('.') && t.split('.')[1].length >= 2) return; t = t === '0' ? k : (t.length < 9 ? t + k : t); }
  ui.add.text = t; renderSheet();
}
function saveAdd() {
  const a = ui.add, amount = parseFloat(a.text);
  if (!(amount > 0)) return;
  const now = new Date(), [y, m, d] = a.date.split('-').map(Number);
  const when = sameDay(new Date(y, m - 1, d), now) ? now : new Date(y, m - 1, d, 12);
  db.txns.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), amount, income: a.income, cat: a.cat, note: a.note.trim(), date: when.toISOString() });
  save();
  if (navigator.vibrate) navigator.vibrate(15);
  toast(`Saved ${money(a.income ? amount : -amount, { sign: true })} · ${catName(a.cat)}`);
  closeAdd(); render();
}

// ---------- Edit budgets sheet ----------
function sheetBudgets() {
  const st = S(), num = (k, v, label) => `<label class="field">${label}<input type="number" inputmode="decimal" min="0" step="any" data-budget="${k}" value="${v || ''}" placeholder="0"></label>`;
  return `<div class="backdrop" data-action="close-budgets"></div><div class="sheet" role="dialog" aria-label="Edit budgets"><div class="grab"></div>
  <div class="row"><span style="width:50px"></span><span class="sp"></span><b>Edit budgets</b><span class="sp"></span><button class="acc" style="font-weight:600" data-action="close-budgets">Done</button></div>
  <div class="sec">Monthly budget</div><div class="card" style="padding:2px 14px">${num('monthly', st.monthlyBudget, 'Total per month')}</div>
  <div class="sec">Per category (empty = no limit)</div><div class="card" style="padding:2px 14px">${EXPENSE_CATS.map(c => num('cat:' + c, st.catBudgets[c], `${catEmoji(c)}&nbsp; ${catName(c)}`)).join('')}</div>
  <div class="sec">Savings goal</div><div class="card" style="padding:2px 14px"><label class="field">Name<input data-budget="goalName" value="${esc(st.goal.name)}"></label>${num('goalTarget', st.goal.target, 'Target')}${num('goalSaved', st.goal.saved, 'Saved so far')}</div>
  </div>`;
}

// ---------- Render ----------
function applyTheme() {
  const a = S().appearance, dark = a === 'dark' || (a === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#000000' : '#ece6dc';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

function render() {
  applyTheme();
  const pages = { home: pageHome, activity: pageActivity, stats: pageStats, budgets: pageBudgets, settings: pageSettings };
  const tab = (p, ic, l) => `<button class="tab ${ui.page === p ? 'on' : ''}" data-nav="${p}">${icon(ic)}<span>${l}</span></button>`;
  document.getElementById('app').innerHTML = (pages[ui.page] || pageHome)() +
    `<nav class="tabbar">${tab('home', 'home', 'Home')}${tab('activity', 'list', 'Activity')}<button class="plus" data-action="add" aria-label="Add transaction">+</button>${tab('stats', 'chart', 'Stats')}${tab('budgets', 'pie', 'Budgets')}</nav>`;
}
function renderSheet() {
  const root = document.getElementById('sheet-root');
  const focusedNote = document.activeElement && document.activeElement.id === 'note';
  root.innerHTML = ui.add ? sheetAdd() : ui.editBudgets ? sheetBudgets() : '';
  document.body.style.overflow = root.innerHTML ? 'hidden' : '';
  if (focusedNote) { const n = document.getElementById('note'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }
}

// ---------- Routing (#home, #add?type=expense&cat=food ...) ----------
function route() {
  const [path, query] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(query || '');
  if (path === 'add') { if (!['home', 'activity', 'stats', 'budgets', 'settings'].includes(ui.page)) ui.page = 'home'; render(); openAdd(params.get('type') === 'income', params.get('cat')); return; }
  ui.page = ['home', 'activity', 'stats', 'budgets', 'settings'].includes(path) ? path : 'home';
  render(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

// ---------- Events ----------
document.addEventListener('click', e => {
  const el = e.target.closest('button,[data-action]');
  if (!el) return;
  const d = el.dataset;
  if (d.nav) { location.hash = d.nav; return; }
  if (d.filter) { ui.filter = d.filter; render(); return; }
  if (d.stats) { ui.statsOffset = Math.min(0, ui.statsOffset + Number(d.stats)); render(); return; }
  if (d.themePick) { S().appearance = d.themePick; save(); render(); return; }
  if (d.key) { press(d.key); return; }
  if (d.cat) { ui.add.cat = d.cat; renderSheet(); return; }
  if (d.type) { ui.add.income = d.type === 'income'; if ((ui.add.income ? INCOME_CATS : EXPENSE_CATS).indexOf(ui.add.cat) < 0) ui.add.cat = ui.add.income ? 'salary' : 'food'; renderSheet(); return; }
  switch (d.action) {
    case 'add': openAdd(false); break;
    case 'close': closeAdd(); break;
    case 'save': saveAdd(); break;
    case 'delete': { const t = db.txns.find(x => x.id === d.id); if (t && confirm(`Delete ${title(t)} (${money(signed(t), { sign: true })})?`)) { db.txns = db.txns.filter(x => x.id !== d.id); save(); render(); } break; }
    case 'edit-budgets': ui.editBudgets = true; renderSheet(); break;
    case 'close-budgets': ui.editBudgets = false; renderSheet(); render(); break;
    case 'goal-add': { const v = parseFloat((prompt(`Add to ${S().goal.name}:`) || '').replace(',', '.')); if (v > 0) { S().goal.saved += v; save(); render(); toast(`Added ${money(v)}`); } break; }
    case 'backup': S().lastBackup = new Date().toISOString(); save(); download(`mymoney-backup-${todayISO()}.json`, JSON.stringify(db, null, 1), 'application/json'); render(); break;
    case 'csv': download(`mymoney-${todayISO()}.csv`, 'date,type,category,amount,note\n' + sorted().map(t => [t.date, t.income ? 'income' : 'expense', catName(t.cat), t.amount.toFixed(2), '"' + (t.note || '').replace(/"/g, '""') + '"'].join(',')).join('\n'), 'text/csv'); break;
    case 'wipe': if (db.txns.length && confirm(`Delete all ${db.txns.length} transactions? This can't be undone.`)) { db.txns = []; save(); render(); toast('All transactions deleted'); } break;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'search') { ui.search = t.value; const pos = t.selectionStart; render(); const s = document.getElementById('search'); s.focus(); s.setSelectionRange(pos, pos); }
  if (t.id === 'note' && ui.add) ui.add.note = t.value;
  if (t.id === 'date' && ui.add) ui.add.date = t.value || todayISO();
  if (t.dataset.budget) {
    const k = t.dataset.budget, v = parseFloat(t.value) || 0, st = S();
    if (k === 'monthly') st.monthlyBudget = v;
    else if (k.startsWith('cat:')) { if (v > 0) st.catBudgets[k.slice(4)] = v; else delete st.catBudgets[k.slice(4)]; }
    else if (k === 'goalName') st.goal.name = t.value || 'Savings goal';
    else if (k === 'goalTarget') st.goal.target = v;
    else if (k === 'goalSaved') st.goal.saved = v;
    save();
  }
  if (t.dataset.setting === 'name') { S().name = t.value; save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.setting === 'currency') { S().currency = t.value; save(); render(); }
  if (t.dataset.action === 'restore' && t.files[0]) {
    t.files[0].text().then(txt => {
      const d = JSON.parse(txt);
      if (!d || !Array.isArray(d.txns)) throw new Error('bad file');
      if (confirm(`Restore ${d.txns.length} transactions from this backup? It replaces what's on this phone now.`)) { localStorage.setItem(KEY, txt); db = load(); render(); toast('Backup restored'); }
    }).catch(() => alert("That file isn't a MyMoney backup."));
  }
});
function download(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
window.addEventListener('storage', e => { if (e.key === KEY) { db = load(); render(); } });

// ---------- Start ----------
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

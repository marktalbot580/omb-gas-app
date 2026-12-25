'use strict';
/* Account security (email, password, delete account) and the owner's Admin page.
   Loaded just before app.js; uses app.js helpers (ui, render, toast, esc, ukDate) when called. */

/* ---------- your account: change email or password, delete ---------- */
function acctSecurityHtml() {
  const A = ui.acct || {}, two = !!A.two;
  const pw = (id, label, auto) => `<label class="f"><span>${label}</span><input id="${id}" type="password" autocomplete="${auto}"></label>`;
  const code = two ? '<label class="f"><span>6-digit code from your authenticator app</span><input id="acCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>' : '';
  const msg = '<p class="small" id="acMsg" role="status" style="margin:8px 0 0"></p>';
  const open = (k, title, body) => A.open === k
    ? `<div class="card"><b>${title}</b>${body}${msg}<div style="height:8px"></div><button class="btn block ghost" data-act="acOpen" data-v="">Cancel</button></div>`
    : `<button class="btn block ghost" data-act="acOpen" data-v="${k}" style="margin-bottom:8px">${title}</button>`;
  return `<h2>Sign-in and account</h2>
    ${open('email', 'Change email', `<p class="small muted">We send a link to confirm it. Check both your old and new inbox. Your email stays the same until you tap the link. Card receipts may still go to the old address.</p>
      <label class="f"><span>New email</span><input id="acEmail" type="email" inputmode="email" autocapitalize="none" autocomplete="email"></label>${pw('acPw', 'Your password', 'current-password')}${code}
      <button class="btn gold block" data-act="acEmail">Send the link</button>`)}
    ${open('pw', 'Change password', `<div style="height:8px"></div>${pw('acPw', 'Current password', 'current-password')}${pw('acNew', 'New password (at least 8 characters)', 'new-password')}${pw('acNew2', 'New password again', 'new-password')}${code}
      <button class="btn gold block" data-act="acPass">Save new password</button>`)}
    ${open('del', 'Delete my account', `<div class="notice err">This erases your account and <b>all</b> your customers, records, invoices, bookings and photos. It cannot be undone.</div>
      <p class="small">Gas records may need to be kept for your business. Save a backup first.</p>
      <button class="btn block" data-act="expZip">Download a backup</button><div style="height:10px"></div>
      <label class="f"><span>Type DELETE</span><input id="acWord" type="text" autocapitalize="characters" autocomplete="off"></label>${pw('acPw', 'Your password', 'current-password')}${code}
      <button class="btn danger block" data-act="acDelete">Delete my account for good</button>`)}`;
}
const acVal = id => { const e = document.getElementById(id); return e ? e.value : ''; };
function acSay(text, bad) { const m = document.getElementById('acMsg'); if (m) { m.textContent = text; m.style.color = bad ? '#e5645a' : ''; } else toast(text); }
/* checks the password (and the two-step code, if on) before anything sensitive */
async function acProve() {
  const pass = acVal('acPw'), code = acVal('acCode').trim();
  if (!pass) throw new Error('Enter your password');
  if (ui.acct.two && !/^\d{6}$/.test(code)) throw new Error('Enter the 6-digit code');
  await CLOUD.checkPassword(pass);
  if (ui.acct.two) await CLOUD.mfaVerify(ui.acct.two, code);
}
async function acOpen(k) {
  ui.acct = { open: k };
  if (k) {
    if (navigator.onLine === false) { ui.acct = {}; toast('You need a signal for this'); return; }
    try { const f = await CLOUD.mfaFactor(); if (f) ui.acct.two = f.id; } catch (e) { ui.acct = {}; toast('Could not reach the server. Try again.'); return; }
  }
  const y = window.scrollY; render(); window.scrollTo(0, y);
}
async function acDelete() {
  if (acVal('acWord').trim().toUpperCase() !== 'DELETE') throw new Error('Type DELETE in the box');
  if (CLOUD.st.busy) throw new Error('Still syncing. Try again in a moment.');
  await acProve();
  const why = await CLOUD.rpc('delete_blocker');
  if (why) throw new Error(why);
  if (!confirm('Last chance.\n\nDelete your account and everything in it? This cannot be undone.')) return;
  acSay('Deleting…');
  await CLOUD.deleteFiles();          // photos first: they cannot be removed once the account has gone
  await CLOUD.rpc('delete_my_account');
  alert('Your account has been deleted.');
  CLOUD.signOut(true);
}

/* ---------- owner's admin page ---------- */
const ADMIN_PAGE = 25;
const ADMIN_FILTERS = [['all', 'Everyone'], ['trial', 'On trial'], ['paying', 'Paying'], ['free', 'Free pass'], ['ended', 'Trial ended'], ['failed', 'Payment failed'], ['cancelled', 'Cancelled'], ['ending', 'Trial ends soon']];
const adminState = r => r.comped ? 'free' : r.status === 'trialing' ? (Date.parse(r.trial_end) > Date.now() ? 'trial' : 'ended') : r.status === 'active' ? 'paying' : r.status === 'past_due' ? 'failed' : 'cancelled';
const adminEnding = r => adminState(r) === 'trial' && Date.parse(r.trial_end) <= Date.now() + 3 * 864e5;
const ADMIN_WORDS = { free: 'free pass', trial: 'on trial', ended: 'trial ended', paying: 'paying', failed: 'payment failed', cancelled: 'cancelled' };
const adminMissing = e => /does not exist|schema cache|could not find|404/i.test(e.message);
function adminLine(r) {
  const d = x => ukDate(x.slice(0, 10));
  return ADMIN_WORDS[adminState(r)] + (r.confirmed ? '' : ' · email not confirmed') + ' · joined ' + d(r.created_at || '') + (r.last_active ? ' · last active ' + d(r.last_active) : '') + (r.last_sign_in ? ' · last sign-in ' + d(r.last_sign_in) : '') + (adminState(r) === 'trial' ? ' · trial ends ' + d(r.trial_end) : '');
}
/* A.paged: the database searches and counts. Without it (database step not run yet) the whole list is filtered here. */
function adminShown(A) {
  if (A.paged) return { list: A.rows, total: A.total };
  const q = (A.q || '').toLowerCase(), f = A.f || 'all';
  const all = A.rows.filter(r => (!q || String(r.email).toLowerCase().includes(q)) && (f === 'all' || adminState(r) === f || (f === 'ending' && adminEnding(r))));
  return { list: all.slice(0, A.more || ADMIN_PAGE), total: all.length };
}
function adminCounts(A) {
  if (A.counts) return A.counts;
  const c = { all: A.rows.length, ending: A.rows.filter(adminEnding).length };
  ['trial', 'paying', 'free', 'ended', 'failed', 'cancelled'].forEach(k => { c[k] = A.rows.filter(r => adminState(r) === k).length; });
  return c;
}
function renderAdmin(v) {
  const A = ui.admin || {};
  const head = `<h1>Admin</h1><a href="#" data-nav="settings" style="color:var(--gold2)">← Back to settings</a>`;
  if (A.locked) { v.innerHTML = head + `<div class="card"><b>Enter your code</b><p class="small muted">Open your authenticator app and type the 6 digits for OMB Gas.</p>
    <input id="adCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="6-digit code">
    <p class="small" id="adMsg" role="status" style="color:#e5645a"></p><button class="btn gold block" data-act="adCode">Open Admin</button></div>`; return; }
  if (A.person) return adminPerson(v, A.person);
  if (!A.rows) { v.innerHTML = head + '<p class="muted">Loading…</p>'; return; }
  const c = adminCounts(A), newFb = (A.fb || []).filter(x => x.status === 'new').length, s = adminShown(A), f = A.f || 'all';
  const need = [['failed', c.failed, 'payment failed'], ['ending', c.ending, 'trial ending within 3 days']].filter(x => x[1]);
  v.innerHTML = `${head}
    ${A.err ? `<div class="notice err">${esc(A.err)}</div>` : ''}
    ${A.old ? '<div class="notice">Run backend/v370-admin-account.sql once in Supabase. Until then totals can be wrong past 1,000 sign-ups.</div>' : ''}
    <div class="card"><dl class="kv">
      <dt>Sign-ups</dt><dd>${c.all}</dd><dt>On free trial</dt><dd>${c.trial}</dd><dt>Paying</dt><dd>${c.paying}</dd>
      <dt>Free passes</dt><dd>${c.free}</dd><dt>Trial ended</dt><dd>${c.ended}</dd><dt>Payment failed / cancelled</dt><dd>${c.failed + c.cancelled}</dd>
    </dl><button class="btn block" data-act="adminReload" style="margin-top:10px">Refresh</button></div>
    ${need.length || newFb ? `<h2>Needs attention</h2><div class="card">${need.map(x => `<button class="btn block" data-act="adFilter" data-v="${x[0]}" style="margin-bottom:8px">${x[1]} ${x[2]}</button>`).join('')}${newFb ? `<button class="btn block" data-act="adFeedback">${newFb} new feedback</button>` : ''}</div>` : ''}
    <h2 id="adPeople">People</h2>
    <div class="card"><label class="f"><span>Search by email</span><input id="adSearch" type="search" autocapitalize="none" autocomplete="off" enterkeyhint="search" value="${esc(A.q || '')}"></label>
      <label class="f"><span>Show</span><select id="adShow">${ADMIN_FILTERS.map(x => `<option value="${x[0]}" ${f === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label>
      <button class="btn gold block" data-act="adFind">Search</button></div>
    <p class="small muted">${s.total} ${s.total === 1 ? 'person' : 'people'}</p>
    ${s.list.map(r => `<button class="card" data-act="adOpen" data-id="${r.user_id}" style="display:block;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer"><b style="overflow-wrap:anywhere">${esc(r.email)}</b><div class="small muted">${esc(adminLine(r))}</div></button>`).join('') || '<p class="muted">Nobody found.</p>'}
    ${s.list.length < s.total ? '<button class="btn block" data-act="adMore">Show more</button>' : ''}
    <h2>Give someone a free pass</h2>
    <div class="card"><label class="f"><span>Their email address</span><input id="adminEmail" type="email" inputmode="email" autocapitalize="none" autocomplete="off" placeholder="kyle@example.com"><small>Works before or after they sign up. They get full access with no payment.</small></label>
      <button class="btn gold block" data-act="adminCompEmail">Give free pass</button></div>
    <h2 id="adFb">Feedback${A.fb ? ' (' + newFb + ' new)' : ''}</h2>
    ${A.fbErr ? `<div class="notice">${esc(A.fbErr)}</div>` : ''}
    ${(A.fb || []).slice(0, 30).map(x => `<div class="card"><div class="small muted">${esc(x.kind)} · ${esc(x.status)} · ${esc(x.email || '')} · ${ukDate((x.created_at || '').slice(0, 10))} · ${esc(x.app_version || '')} · ${esc(x.screen || '')}</div>
      <div style="margin:6px 0;white-space:pre-wrap">${esc(x.message)}</div>
      <div class="row">${['new', 'fixing', 'done'].map(k => `<button class="btn grow ${x.status === k ? 'gold' : 'ghost'}" data-act="adminFbStatus" data-id="${x.id}" data-v="${k}">${k}</button>`).join('')}</div></div>`).join('') || (A.fbErr ? '' : '<p class="muted">No feedback yet.</p>')}
    ${adminUsageHtml(A)}
    ${adminChartsHtml(A)}
    ${adminTwoHtml(A)}`;
}
function adminPerson(v, r) {
  v.innerHTML = `<h1>Person</h1>
    <div class="card"><b style="overflow-wrap:anywhere">${esc(r.email)}</b><div class="small muted">${esc(adminLine(r))}</div></div>
    <button class="btn block ${r.comped ? 'ghost' : ''}" data-act="adminComp" data-id="${r.user_id}" data-v="${r.comped ? '' : '1'}">${r.comped ? 'Remove free pass' : 'Give free pass'}</button>
    ${r.comped || r.status === 'active' ? '' : `<div style="height:8px"></div><button class="btn block" data-act="adminExtend" data-id="${r.user_id}">Extend trial by 14 days</button>`}
    <div style="height:28px"></div><button class="btn block ghost" style="color:#e5645a;border-color:#e5645a" data-act="adminDelete" data-id="${r.user_id}" data-em="${esc(r.email)}">Delete this user</button>`;
}
function adminTwoHtml(A) {
  if (A.old) return '';
  if (A.two === 'on') return '<h2>Two-step login</h2><div class="card"><p class="small" style="margin:0">On. Admin asks for a code from your authenticator app after you log in.</p><div style="height:8px"></div><button class="btn block ghost" data-act="adTwoOff">Turn off</button></div>';
  const S = A.setup;
  if (!S) return '<h2>Two-step login</h2><div class="card"><p class="small" style="margin-top:0">Off. Turn it on so a stolen password is not enough to open Admin. You need a free authenticator app, such as Google Authenticator or Microsoft Authenticator.</p><button class="btn gold block" data-act="adTwoStart">Set up</button></div>';
  return `<h2>Two-step login</h2><div class="card"><p class="small" style="margin-top:0"><b>1.</b> On this phone, tap the button. On a computer, scan the square with your phone.</p>
    <a class="btn block" href="${esc(S.uri)}">Open my authenticator app</a>
    <img alt="Code to scan" src="${esc(S.qr)}" style="display:block;width:180px;max-width:100%;margin:12px auto;background:#fff;padding:8px">
    <p class="small muted">Or type this key into the app: <b style="overflow-wrap:anywhere;user-select:all">${esc(S.secret)}</b></p>
    <label class="f"><span><b>2.</b> Type the 6 digits it shows</span><input id="adCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
    <p class="small" id="adMsg" role="status" style="color:#e5645a"></p><button class="btn gold block" data-act="adTwoConfirm">Turn on</button></div>`;
}
async function adminList() {
  const A = ui.admin;
  const rows = await CLOUD.rpc('admin_users', { q: A.q || '', f: A.f || 'all', lim: Math.min(A.more || ADMIN_PAGE, 200), off_set: 0 });
  A.rows = rows; A.total = rows.length ? Number(rows[0].total) : 0; A.paged = true;
}
async function adminLoad() {
  const A = ui.admin = ui.admin || {}; A.err = ''; A.locked = false;
  try {
    const f = await CLOUD.mfaFactor(); A.two = f ? 'on' : 'off'; A.factor = f ? f.id : '';
    if (f && CLOUD.aal() !== 'aal2') { A.locked = true; if (ui.view === 'admin') render(); return; }
  } catch (e) { /* offline, or not available: the database still decides */ }
  try { A.fb = await CLOUD.rpc('admin_feedback'); } catch (e) { A.fb = A.fb || null; A.fbErr = adminMissing(e) ? 'Feedback table not set up yet.' : ''; }
  try { A.usage = await CLOUD.rpc('admin_usage'); A.usageErr = ''; } catch (e) { A.usageErr = adminMissing(e) ? 'Usage totals are not switched on yet. Run backend/v209-usage.sql once in Supabase.' : ''; }
  try { A.daily = await CLOUD.rpc('admin_daily'); A.dailyErr = ''; } catch (e) { A.dailyErr = adminMissing(e) ? 'Graphs are not switched on yet. Run backend/v272-daily.sql once in Supabase.' : ''; }
  try { A.counts = await CLOUD.rpc('admin_counts'); await adminList(); A.old = false; }
  catch (e) {
    try {
      if (!adminMissing(e)) throw e;
      A.counts = null; A.paged = false; A.old = true; A.rows = await CLOUD.rpc('admin_overview');
    } catch (x) { A.err = /not allowed/i.test(x.message) ? 'This account is not an admin.' : 'Could not load: ' + x.message; A.counts = null; A.rows = A.rows || []; }
  }
  if (A.person) A.person = A.rows.find(r => r.user_id === A.person.user_id) || A.person;
  if (ui.view === 'admin') render();
}
async function adminFind() {
  const A = ui.admin; A.more = ADMIN_PAGE;
  if (A.paged) { try { await adminList(); } catch (e) { toast('Could not search: ' + e.message); } }
  render(); const h = document.getElementById('adPeople'); if (h) h.scrollIntoView();
}

/* ---------- taps ---------- */
async function accountAct(a, b) {
  if (!/^(ac[A-Z]|ad[A-Z])/.test(a)) return false;
  try {
    if (a === 'acOpen') await acOpen(b.dataset.v);
    else if (a === 'acEmail') {
      const em = acVal('acEmail').trim(); if (!/^\S+@\S+\.\S+$/.test(em)) throw new Error('Enter a valid email address');
      acSay('Sending…'); await acProve(); await CLOUD.setEmail(em); acSay('Link sent. Check your old and new inbox, and tap the link in each.');
    } else if (a === 'acPass') {
      const n = acVal('acNew'); if (n.length < 8) throw new Error('The new password needs at least 8 characters'); if (n !== acVal('acNew2')) throw new Error('The two new passwords do not match');
      acSay('Saving…'); await acProve(); await CLOUD.setPassword(n); ui.acct = {}; render(); toast('Password changed');
    } else if (a === 'acDelete') await acDelete();
    else if (a === 'adMore') { ui.admin.more = (ui.admin.more || ADMIN_PAGE) + ADMIN_PAGE; const y = window.scrollY; if (ui.admin.paged) await adminList(); render(); window.scrollTo(0, y); }
    else if (a === 'adFind') { ui.admin.q = acVal('adSearch').trim(); ui.admin.f = acVal('adShow'); await adminFind(); }
    else if (a === 'adFilter') { ui.admin.q = ''; ui.admin.f = b.dataset.v; await adminFind(); }
    else if (a === 'adFeedback') document.getElementById('adFb').scrollIntoView();
    else if (a === 'adOpen') { ui.admin.backY = window.scrollY; ui.admin.person = ui.admin.rows.find(r => r.user_id === b.dataset.id); render(); window.scrollTo(0, 0); }
    else if (a === 'adBack') { ui.admin.person = null; render(); window.scrollTo(0, ui.admin.backY || 0); }
    else if (a === 'adCode') { await CLOUD.mfaVerify(ui.admin.factor, acVal('adCode').trim()); ui.admin.locked = false; ui.admin.rows = null; render(); await adminLoad(); }
    else if (a === 'adTwoStart') { ui.admin.setup = await CLOUD.mfaEnroll(); const y = window.scrollY; render(); window.scrollTo(0, y); }
    else if (a === 'adTwoConfirm') { await CLOUD.mfaVerify(ui.admin.setup.id, acVal('adCode').trim()); ui.admin.setup = null; toast('Two-step login is on'); await adminLoad(); }
    else if (a === 'adTwoOff') { if (!confirm('Turn off two-step login?\n\nAdmin will then be protected by your password only.')) return true; await CLOUD.mfaRemove(ui.admin.factor); toast('Two-step login is off'); await adminLoad(); }
  } catch (e) {
    const t = /invalid login/i.test(e.message) ? 'That password is not right.' : /invalid totp|invalid.*code|code.*invalid/i.test(e.message) ? 'That code is not right. Try the next one.' : e.message;
    const m = document.getElementById('adMsg'); if (a.startsWith('ad') && m) m.textContent = t; else if (a.startsWith('ac')) acSay(t, true); else toast(t);
  }
  return true;
}

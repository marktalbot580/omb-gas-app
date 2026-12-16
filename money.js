/* OMB Gas Service - the Money tab: receipts (expenses), the ledger and the Accountant tab.
   Loaded after app.js; uses its globals (ui, expenses, invoices, records, settings, esc, toast, render ...).
   A receipt: { id, date, supplier, total, vat, cat, payBy, custId, custName, jobId, jobLabel, photos: [ids], created, updated }.
   Income that is not on an invoice is kept the same way with inc: true (supplier = who it was from).
   Photos are kept with the other photos (photos.js). */
'use strict';
(() => {
  const CATS = ['Materials', 'Fuel', 'Tools', 'Other'], MAX_PHOTOS = 3, MAX_PX = 1600;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = n => String(n).padStart(2, '0');
  /* your own types sit between the built-in ones and Other; a receipt keeps its type even if you later remove it */
  const ownTypes = () => Array.isArray(settings.expTypes) ? settings.expTypes : [];
  const allTypes = cur => { const l = [...CATS.slice(0, -1), ...ownTypes()]; if (cur && cur !== 'Other' && !l.includes(cur)) l.push(cur); return l.concat('Other'); };
  function addType() {
    const box = document.getElementById('mnType'), typed = (box ? box.value : '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!typed) { toast('Type a name first'); return; }
    let name = allTypes().find(t => t.toLowerCase() === typed.toLowerCase());
    if (!name) { name = typed[0].toUpperCase() + typed.slice(1); settings.expTypes = [...ownTypes(), name]; saveSettings(); }
    ui.exp.cat = name; ui.mnAdding = false; keep(ui.exp);
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }
  window.expTypeSettings = () => `<h2>Receipt types</h2>
    <div class="card"><p class="small muted" style="margin-top:0">Materials, Fuel, Tools and Other are always there. Add your own with <b>+ Add type</b> when you add a receipt.</p>
      ${ownTypes().map((t, i) => `<div class="row sp mntype"><span>${esc(t)}</span><button type="button" class="btn danger" data-mn="typeRm" data-i="${i}">Remove</button></div>`).join('')}</div>`;
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'mnType') { ev.preventDefault(); if (!locked()) addType(); } });
  /* a comma typed for the decimal point (12,50) is still twelve pounds fifty, not 1250 */
  const num = v => numOf(String(v ?? '').replace(/,(\d{1,2})\s*$/, '.$1'));
  const amt = e => r2(Math.max(num(e.total), 0));
  const shortDate = iso => iso ? +iso.slice(8, 10) + ' ' + MONTHS[+iso.slice(5, 7) - 1].slice(0, 3) : '';
  const locked = () => { if (CLOUD.locked()) { lockedMsg(); return true; } return false; };

  /* ---------- periods ---------- */
  const thisMonth = () => todayISO().slice(0, 7);
  const taxStart = iso => +iso.slice(0, 4) - (iso.slice(5) < '04-06' ? 1 : 0);   // the tax year runs 6 April to 5 April
  const monthRange = ym => { const [y, m] = ym.split('-').map(Number); return { from: ym + '-01', to: ym + '-' + pad(new Date(y, m, 0).getDate()), label: MONTHS[m - 1] + ' ' + y }; };
  const yearRange = y => ({ from: y + '-04-06', to: (y + 1) + '-04-05', label: 'Tax year ' + y + '/' + pad((y + 1) % 100) });
  const shiftMonth = (ym, by) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + by, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const month = () => ui.mnMonth || thisMonth();
  const year = () => ui.mnYear || taxStart(todayISO());
  const byYear = () => ui.invTab === 'led' && ui.mnMode === 'year';
  const period = () => byYear() ? yearRange(year()) : monthRange(month());
  const within = (p, d) => !!d && d >= p.from && d <= p.to;

  /* ---------- income (received on invoices, or added by hand) and expenses (receipts) ---------- */
  function moneyIn() {
    const out = [];
    invoices.forEach(i => {
      const T = invTotals(i); if (T.total <= 0) return;
      let sofar = 0;
      const add = (a, date, deposit) => {
        a = r2(Math.min(a, T.total - sofar)); if (a <= 0) return; sofar = r2(sofar + a);
        out.push({ kind: 'in', id: i.id, date: date || i.date, amount: a, vat: T.rate > 0 ? r2(a * T.vat / T.total) : 0, number: i.number, name: (i.customer || {}).name || 'Customer', cat: deposit ? 'Part payment' : 'Invoice', payBy: i.payMethod || '', job: addrFirst(i.jobAddress || '') });
      };
      (i.payments || []).forEach(p => add(numOf(p.a), p.date, true));
      if (i.paid) add(r2(T.total - sofar), i.paidDate, false);
    });
    expenses.filter(e => e.inc).forEach(e => out.push({ kind: 'in', own: true, id: e.id, date: e.date, amount: amt(e), vat: r2(num(e.vat)), number: '', name: e.supplier || 'Other income', cat: 'Other income', payBy: e.payBy || '', job: e.jobLabel || '', photos: [], created: e.created }));
    return out;
  }
  const moneyOut = () => expenses.filter(e => !e.inc).map(e => ({ kind: 'out', id: e.id, date: e.date, amount: amt(e), vat: r2(num(e.vat)), name: e.supplier || e.cat || 'Receipt', supplier: e.supplier || '', cat: e.cat || '', payBy: e.payBy || '', job: e.jobLabel || '', photos: e.photos || [], created: e.created || 0 }));
  /* oldest first, with the total as it stood after each entry */
  function ledger(p) {
    let bal = 0;
    return moneyIn().concat(moneyOut()).filter(x => within(p, x.date))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'in' ? 0 : 1) - (b.kind === 'in' ? 0 : 1) || (a.created || 0) - (b.created || 0))
      .map(x => { bal = r2(bal + (x.kind === 'in' ? x.amount : -x.amount)); return { ...x, bal }; });
  }
  const signed = n => (n < 0 ? '−' : '') + money(Math.abs(n));

  /* ---------- the two lists ---------- */
  const periodBar = () => {
    const p = period();
    return `<div class="mnav"><button type="button" class="btn" data-mn="prev" aria-label="Earlier">‹</button><strong>${p.label}</strong><button type="button" class="btn" data-mn="next" aria-label="Later">›</button></div>`;
  };
  window.renderExpenses = function (v) {
    const p = period(), list = expenses.filter(e => !e.inc && within(p, e.date)).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
    v.innerHTML = `<h1>Money</h1>${invTabs()}
      <button type="button" class="btn gold block mnbig" data-mn="add">+ Add receipt</button>
      ${periodBar()}
      <div class="row sp mnsum"><span class="muted">Spent</span><b>${money(list.reduce((a, e) => a + amt(e), 0))}</b></div>
      ${list.length ? list.map(e => `<button type="button" class="item" data-mn="open" data-id="${e.id}">
          <div class="row sp"><span class="t">${esc(e.supplier || e.cat || 'Receipt')}</span><span class="t">${amt(e) ? money(amt(e)) : '<span class="badge overdue">no total</span>'}</span></div>
          <div class="row sp"><span class="s">${shortDate(e.date)} · ${esc(e.cat || 'No category')}${e.jobLabel ? ' · ' + esc(e.jobLabel) : ''}</span><span class="s">${(e.photos || []).length ? '' : 'no photo'}</span></div>
        </button>`).join('') : `<div class="empty">${expenses.some(e => !e.inc) ? 'No receipts in this month.' : 'No receipts yet.<br>Tap Add receipt and take a photo.'}</div>`}`;
  };
  window.renderLedger = function (v) {
    const p = period(), L = ledger(p), sum = k => L.reduce((a, x) => a + (x.kind === k ? x.amount : 0), 0), tin = r2(sum('in')), tout = r2(sum('out'));
    const mode = (k, l) => `<button type="button" class="chip ${(ui.mnMode || 'month') === k ? 'on' : ''}" data-mn="mode" data-v="${k}">${l}</button>`;
    /* the totals always show both sides; the list can be narrowed to one, and its running total then adds up that side only */
    const show = ui.ledShow || 'all';
    let run = 0;
    const rows = show === 'all' ? L : L.filter(x => x.kind === show).map(x => ({ ...x, bal: (run = r2(run + x.amount)) }));
    const only = (k, l) => `<button type="button" class="${show === k ? 'on' : ''}" data-mn="show" data-v="${k}">${l}</button>`;
    v.innerHTML = `<h1>Money</h1>${invTabs()}
      <div class="chips">${mode('month', 'By month')}${mode('year', 'By tax year')}</div>
      ${periodBar()}
      <div class="mtiles"><div><span>Income</span><b class="in">${money(tin)}</b></div><div><span>Expenses</span><b class="out">${money(tout)}</b></div><div><span>Profit</span><b>${signed(r2(tin - tout))}</b></div></div>
      <div class="row ledadd"><button type="button" class="btn grow" data-mn="addIn">+ Add income</button><button type="button" class="btn grow" data-mn="add">+ Add expense</button></div>
      <div class="seg ledshow">${only('all', 'All')}${only('in', 'Income')}${only('out', 'Expenses')}</div>
      ${rows.length ? rows.slice().reverse().map(x => `<button type="button" class="item" ${x.kind === 'in' && !x.own ? `data-act="openInv"` : `data-mn="open"`} data-id="${x.id}">
          <div class="row sp"><span class="t">${esc(x.name)}</span><span class="t ${x.kind}">${x.kind === 'in' ? '+' : '−'}${money(x.amount)}</span></div>
          <div class="row sp"><span class="s">${shortDate(x.date)} · ${esc(x.own ? 'Added by hand' : x.kind === 'in' ? (x.cat === 'Part payment' ? 'Part payment ' : '') + x.number : x.cat || 'Receipt')}</span><span class="s">${show === 'all' ? signed(x.bal) : money(x.bal)}</span></div>
        </button>`).join('') : `<div class="empty">${show === 'in' ? 'No income' : show === 'out' ? 'No expenses' : 'No income or expenses'} in this period.</div>`}
      <p class="small muted">Profit is income less expenses recorded in this app, before tax. Your accountant’s figure may differ.</p>`;
  };

  /* ---------- add / edit a receipt ---------- */
  /* pick the customer first, then one of their jobs, newest first. Forms done on the same visit share a job. */
  const nameKey = n => String(n || '').trim().toLowerCase();
  const custKeyOf = r => {   // a saved customer's id, or the name for a job that was never saved to Customers
    if (r.customerId && customers.some(c => c.id === r.customerId)) return r.customerId;
    const nm = nameKey((r.customer || {}).name); if (!nm) return '';
    const c = customers.find(x => nameKey(x.name) === nm); return c ? c.id : 'name:' + nm;
  };
  const custOf = e => { if (e.custId) return e.custId; const r = e.jobId && records.find(x => (x.jobId || x.id) === e.jobId); return r ? custKeyOf(r) : ''; };
  const custList = () => {
    const m = new Map([...customers].filter(c => String(c.name || '').trim()).sort(custAlpha).map(c => [c.id, c.name]));
    records.forEach(r => { const k = custKeyOf(r); if (k && !m.has(k)) m.set(k, r.customer.name); });
    return m;
  };
  function jobsOf(key) {
    const jobs = new Map();
    records.filter(r => key && custKeyOf(r) === key).sort((a, b) => (b.inspectionDate || '').localeCompare(a.inspectionDate || '') || (b.updated || 0) - (a.updated || 0)).forEach(r => {
      const id = r.jobId || r.id, j = jobs.get(id) || { id, date: r.inspectionDate, addr: addrFirst(r.jobAddress || ''), types: [] };
      const t = FORM_SHORT[typeOf(r)]; if (t && !j.types.includes(t)) j.types.push(t);
      jobs.set(id, j);
    });
    return [...jobs.values()];
  }
  const jobText = j => [j.date ? ukDate(j.date) : 'No date', j.types.join(' + '), j.addr].filter(Boolean).join(', ');
  /* what is shown on the receipt list and sent to the accountant */
  const jobLabelFor = e => { const j = jobsOf(e.custId).find(x => x.id === e.jobId); return [e.custName, j && j.addr, j && j.date && ukDate(j.date)].filter(Boolean).join(', '); };
  function jobPickers(e) {
    const custs = custList(), key = custOf(e), jobs = jobsOf(key);
    if (key && !custs.has(key)) custs.set(key, e.custName || 'Earlier customer');
    const opt = (v, l, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(l)}</option>`;
    const gone = e.jobId && !jobs.some(j => j.id === e.jobId);
    return `<label class="f"><span>Customer (optional)</span><select data-x="custId">${opt('', 'No customer')}${[...custs].map(([v, l]) => opt(v, l, v === key)).join('')}</select></label>
      ${key || gone ? `<label class="f"><span>Job (optional)</span><select data-x="jobId">${opt('', jobs.length ? 'No particular job' : 'No jobs yet for this customer')}${jobs.map(j => opt(j.id, jobText(j), j.id === e.jobId)).join('')}${gone ? opt(e.jobId, e.jobLabel || 'Earlier job', true) : ''}</select></label>` : ''}`;
  }
  const stored = e => expenses.some(x => x.id === e.id);
  let syncT = 0;
  /* saved as you go, like the forms: nothing is kept until there is a total, a photo or a supplier */
  function keep(e) {
    if (!stored(e)) { if (!amt(e) && !(e.photos || []).length && !String(e.supplier || '').trim()) return; expenses.unshift(e); }
    e.updated = Date.now(); saveExpenses();
    clearTimeout(syncT); syncT = setTimeout(() => syncAll(), 2500);
  }
  function openExp(e) { ui.mnRead = null; ui.mnAdding = false; ui.exp = e; ui.view = 'expEdit'; render(); window.scrollTo(0, 0); }
  window.renderExpEdit = function (v) {
    const e = ui.exp, ph = e.photos || [], vat = settings.vatReg === 'Yes' || e.vat;
    const names = [...new Set(expenses.filter(x => !!x.inc === !!e.inc).map(x => (x.supplier || '').trim()).filter(Boolean))].sort();
    const seg = (key, opts, cls) => `<div class="seg ${cls || ''}">${opts.map(o => `<button type="button" class="${e[key] === o ? 'on' : ''}" data-mn="pick" data-k="${key}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    if (e.inc) {
      v.innerHTML = `<h1>${stored(e) ? 'Income' : 'Add income'}</h1>
        <p class="small muted">Only for money that is not on an invoice. For an invoice, mark it paid instead, or it is counted twice.</p>
        <label class="f"><span>Amount (£)</span><input data-x="total" inputmode="decimal" autocomplete="off" value="${esc(e.total || '')}" placeholder="0.00"></label>
        <label class="f"><span>Who from, or what for</span><input data-x="supplier" list="mnSuppliers" autocomplete="off" autocapitalize="sentences" value="${esc(e.supplier || '')}"></label>
        <datalist id="mnSuppliers">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        <label class="f"><span>Date received</span>${dateInp('data-x="date"', e.date)}</label>
        <div class="f"><span>Paid by</span>${seg('payBy', PAY_METHODS)}</div>
        ${vat ? `<label class="f"><span>VAT included (£, optional)</span><input data-x="vat" inputmode="decimal" autocomplete="off" value="${esc(e.vat || '')}"></label>` : ''}
        ${jobPickers(e)}
        <button type="button" class="btn gold block mnbig" data-mn="done">Save income</button>
        ${stored(e) ? '<div style="height:10px"></div><button type="button" class="btn danger block" data-mn="del">Delete income</button>' : ''}`;
      return;
    }
    v.innerHTML = `<h1>${stored(e) ? 'Receipt' : 'Add receipt'}</h1>
      ${ph.length ? `<div class="phs">${ph.map(id => `<div class="ph-i"><img data-pid="${id}" data-mn="zoom" alt="Receipt photo"><button type="button" data-mn="photoRm" data-pid="${id}" aria-label="Remove photo">✕</button></div>`).join('')}</div>` : ''}
      ${ph.length < MAX_PHOTOS ? `<div class="row ph-btns mnshot">
          <label class="btn grow ph-add ${ph.length ? '' : 'gold'}">📷 ${ph.length ? 'Another photo' : 'Take photo'}<input type="file" accept="image/*" capture="environment" hidden data-xphoto></label>
          <label class="btn grow ph-add">🖼 Choose photo<input type="file" accept="image/*" multiple hidden data-xphoto></label></div>` : ''}
      <p class="small muted" id="mnRead" role="status">${ui.mnRead && ui.mnRead.id === e.id ? esc(ui.mnRead.msg) : ''}</p>
      <label class="f"><span>Total (£)</span><input data-x="total" inputmode="decimal" autocomplete="off" value="${esc(e.total || '')}" placeholder="0.00"></label>
      <div class="f"><span>What was it?</span>${seg('cat', allTypes(e.cat), 'mcats')}
        ${ui.mnAdding ? '<div class="row mnnew"><input id="mnType" maxlength="20" placeholder="e.g. Parking" autocomplete="off" autocapitalize="sentences" aria-label="Name of the new type"><button type="button" class="btn gold" data-mn="typeAdd">Add</button></div>'
          : '<button type="button" class="btn block ghost mnaddtype" data-mn="typeNew">+ Add type</button>'}</div>
      <label class="f"><span>Shop or supplier</span><input data-x="supplier" list="mnSuppliers" autocomplete="off" autocapitalize="words" value="${esc(e.supplier || '')}"></label>
      <datalist id="mnSuppliers">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <label class="f"><span>Date on the receipt</span>${dateInp('data-x="date"', e.date)}</label>
      <div class="f"><span>Paid by</span>${seg('payBy', PAY_METHODS)}</div>
      ${vat ? `<label class="f"><span>VAT shown on the receipt (£, optional)</span><input data-x="vat" inputmode="decimal" autocomplete="off" value="${esc(e.vat || '')}"></label>` : ''}
      ${jobPickers(e)}
      <button type="button" class="btn gold block mnbig" data-mn="done">Save receipt</button>
      ${stored(e) ? '<div style="height:10px"></div><button type="button" class="btn danger block" data-mn="del">Delete receipt</button>' : ''}`;
  };
  function typed(ev) {
    const t = ev.target, k = t && t.dataset && t.dataset.x; if (!k || ui.view !== 'expEdit' || locked()) return;
    const e = ui.exp;
    if (k === 'date' && !t.value) {   // without a date it would drop out of every list and report, so the old one stays
      t.value = e.date; const box = t.parentNode.querySelector('.dtx'); if (box) box.value = ukDate(e.date); return;
    }
    e[k] = t.value;
    if (k === 'date') dated.add(e);
    if (k === 'custId') { e.custName = t.value ? t.options[t.selectedIndex].text : ''; e.jobId = ''; e.jobLabel = e.custName; }
    if (k === 'jobId') { e.custId = custOf({ ...e, custId: document.querySelector('[data-x=custId]').value }); e.custName = e.custName || custList().get(e.custId) || ''; e.jobLabel = e.custId ? jobLabelFor(e) : ''; }
    if (k === 'supplier') {   // the same shop as before: fill in what it was last time, if not chosen yet
      const last = expenses.find(x => x.id !== e.id && !!x.inc === !!e.inc && (x.supplier || '').toLowerCase() === t.value.trim().toLowerCase());
      if (last) ['cat', 'payBy'].forEach(f => { if (!e[f] && last[f]) { e[f] = last[f]; document.querySelectorAll(`[data-mn=pick][data-k=${f}]`).forEach(b => b.classList.toggle('on', b.dataset.v === e[f])); } });
    }
    keep(e);
  }
  document.addEventListener('input', typed);
  document.addEventListener('change', typed);
  document.addEventListener('change', ev => {   // the job list depends on the customer, so draw it again
    const t = ev.target; if (!t || !t.dataset || t.dataset.x !== 'custId' || ui.view !== 'expEdit') return;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  });

  /* fill in what the photo shows, without ever writing over something already typed */
  const dated = new WeakSet(), isNew = new WeakSet();   // only a new receipt still showing today's date has it replaced
  function say(e, msg) {
    ui.mnRead = { id: e.id, msg };
    const p = ui.view === 'expEdit' && ui.exp === e && document.getElementById('mnRead');
    if (p) p.textContent = msg;
  }
  async function readPhoto(e, file) {
    say(e, 'Reading the receipt… you can carry on typing.');
    let r;
    try { r = await OMBOCR.read(file, [...new Set(expenses.filter(x => !x.inc && x.id !== e.id).map(x => (x.supplier || '').trim()).filter(Boolean))], todayISO()); }
    catch (x) { say(e, navigator.onLine ? 'Could not read this one. Type the details in.' : 'No signal, so the receipt was not read. Type the details in.'); return; }
    if (ui.view !== 'expEdit' || ui.exp !== e || locked()) return;   // he has moved on, so leave the receipt as he saved it
    const got = [], put = (k, v) => { const box = document.querySelector(`[data-x=${k}]`); if (!box) return; e[k] = v; box.value = v; return box; };
    if (r.total && !String(e.total || '').trim() && put('total', r.total)) got.push('total');
    if (r.date && !dated.has(e) && isNew.has(e) && !document.activeElement.matches('.dtx')) { const box = put('date', r.date); if (box) { const tx = box.closest('.dt').querySelector('.dtx'); if (tx) tx.value = ukDate(r.date); got.push('date'); } }
    let paid = false;
    if (r.payBy && !e.payBy) { e.payBy = r.payBy; document.querySelectorAll('[data-mn=pick][data-k=payBy]').forEach(b => b.classList.toggle('on', b.dataset.v === e.payBy)); paid = true; }
    if (r.supplier && !String(e.supplier || '').trim()) { const box = put('supplier', r.supplier); if (box) { got.push('shop'); box.dispatchEvent(new Event('change', { bubbles: true })); } }
    if (paid) got.push('how you paid');
    if (got.length) keep(e);
    say(e, got.length ? `Filled in the ${got.join(', ').replace(/, ([^,]*)$/, ' and $1')}. Check against the receipt.` : 'Could not read this one. Type the details in.');
  }

  /* receipts need to stay readable, so they are kept a little larger than fault photos */
  function shrink(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const s = Math.min(1, MAX_PX / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url); res({ data: c.toDataURL('image/jpeg', 0.7), w, h });
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      img.src = url;
    });
  }
  document.addEventListener('change', async ev => {
    const t = ev.target; if (!t || !t.matches || !t.matches('input[data-xphoto]') || !t.files.length) return;
    if (locked()) return;
    const e = ui.exp, files = Array.from(t.files); e.photos = e.photos || [];
    let first = null;
    for (const f of files) {
      if (e.photos.length >= MAX_PHOTOS) break;
      try { const o = await shrink(f), id = 'rc' + uid(); await PH.put(id, o); e.photos.push(id); first = first || f; } catch (x) { toast('That photo could not be read'); }
    }
    keep(e); if (ui.view === 'expEdit' && ui.exp === e) { const y = window.scrollY; render(); window.scrollTo(0, y); }
    if (first && !e.inc && (!String(e.total || '').trim() || !String(e.supplier || '').trim())) readPhoto(e, first);
  });

  function zoom(src) {
    const o = document.createElement('div'); o.className = 'bkm mnzoom'; const i = new Image(); i.src = src; i.alt = 'Receipt';
    o.appendChild(i); o.addEventListener('click', () => o.remove()); document.body.appendChild(o);
  }

  /* ---------- send to accountant ---------- */
  function presets() {
    const t = thisMonth(), y = taxStart(todayISO());
    return [['This month', monthRange(t)], ['Last month', monthRange(shiftMonth(t, -1))], ['Last 3 months', { from: shiftMonth(t, -3) + '-01', to: monthRange(shiftMonth(t, -1)).to }], ['This tax year', yearRange(y)], ['Last tax year', yearRange(y - 1)]];
  }
  /* a name or note that starts like a spreadsheet formula is kept as plain text */
  const cell = v => { let s = String(v ?? '').replace(/\r?\n/g, ', '); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  function build(p) {
    const L = ledger(p); let n = 0, k = 0;
    L.forEach(x => { if (x.kind === 'out') x.number = 'R' + String(++n).padStart(3, '0'); else if (x.own) x.number = 'I' + String(++k).padStart(3, '0'); });
    const rows = [['Date', 'Income or expense', 'Invoice or receipt number', 'Customer or supplier', 'Category', 'Paid by', 'Income', 'Expenses', 'VAT', 'Job', 'Receipt photo']];
    L.forEach(x => rows.push([ukDate(x.date), x.kind === 'in' ? 'Income' : 'Expense', x.number, x.kind === 'out' ? x.supplier : x.name, x.cat, x.payBy, x.kind === 'in' ? x.amount.toFixed(2) : '', x.kind === 'out' ? x.amount.toFixed(2) : '', x.vat ? x.vat.toFixed(2) : '', x.job, x.kind === 'out' ? (x.photos.length ? 'Yes' : 'No photo') : '']));
    const tot = k => r2(L.reduce((a, x) => a + (x.kind === k ? x.amount : 0), 0)).toFixed(2);
    rows.push(['', 'Totals', '', '', '', '', tot('in'), tot('out'), '', '', '']);
    rows.push(['', 'Profit', '', '', '', '', r2(tot('in') - tot('out')).toFixed(2), '', '', '', '']);
    return { L, csv: '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n') };
  }
  async function photoPages(doc, L, title, first) {
    for (const x of L.filter(x => x.kind === 'out' && x.photos.length)) for (let k = 0; k < x.photos.length; k++) {
      if (!first) doc.addPage('a4', 'portrait'); first = false;
      doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(`${x.number}${x.photos.length > 1 ? ` (${k + 1} of ${x.photos.length})` : ''}`, 10, 12);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      doc.text(doc.splitTextToSize(`${ukDate(x.date)}  -  ${x.name}  -  ${money(x.amount)}`, 190)[0], 10, 18);
      doc.text([settings.businessName, title].filter(Boolean).join('  -  '), 200, 12, { align: 'right' });
      const ph = await PH.get(x.photos[k]);
      if (!ph) { doc.text('This photo is not on this device. Open the app with a signal and try again.', 10, 30); continue; }
      const s = Math.min(190 / ph.w, 262 / ph.h), w = ph.w * s, h = ph.h * s;
      doc.addImage(ph.data, 'JPEG', (210 - w) / 2, 24, w, h, undefined, 'FAST');
    }
  }
  async function receiptsPdf(L, title) {
    if (!L.some(x => x.kind === 'out' && x.photos.length)) return null;
    await ombPdfLoad();
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    await photoPages(doc, L, title, true);
    return doc.output('blob');
  }

  /* ---------- print for accountant: any mix of invoices, the expenses list and the receipt photos ---------- */
  const PARTS = [['sum', 'Summary (income, expenses, profit)'], ['inv', 'Invoices and other income'], ['exp', 'Expenses list'], ['rec', 'Receipt photos']];
  const invoicesIn = p => invoices.filter(i => within(p, i.date));
  function expensePages(doc, L, title) {
    const OUT = L.filter(x => x.kind === 'out'), sum = k => r2(OUT.reduce((a, x) => a + (x[k] || 0), 0));
    const font = (size, bold) => { doc.setTextColor(20); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); };
    const fit = (t, w) => { const l = doc.splitTextToSize(String(t || ''), w); return l.length > 1 ? l[0].slice(0, -1) + '…' : l[0] || ''; };
    let y = 16;
    const cols = () => { font(9, true); doc.text('Date', 12, y); doc.text('Number', 34, y); doc.text('Shop or supplier', 52, y); doc.text('Category', 116, y); doc.text('Paid by', 142, y); doc.text('VAT', 176, y, { align: 'right' }); doc.text('Amount', 198, y, { align: 'right' }); doc.setDrawColor(150); doc.setLineWidth(0.2); doc.line(12, y + 1.5, 198, y + 1.5); y += 6; };
    font(16, true); doc.text('Expenses', 12, y); font(10); doc.text(settings.businessName || '', 198, y, { align: 'right' });
    y += 6; doc.text(title, 12, y); y += 9;
    if (!OUT.length) { font(10); doc.text('No expenses in this period.', 12, y); return; }
    cols();
    OUT.forEach(x => {
      if (y > 275) { doc.addPage(); y = 16; cols(); }
      font(9);
      doc.text(ukDate(x.date), 12, y); doc.text(x.number, 34, y); doc.text(fit(x.supplier || '-', 62), 52, y); doc.text(fit(x.cat, 24), 116, y); doc.text(fit(x.payBy, 24), 142, y);
      doc.text(x.vat ? money(x.vat) : '-', 176, y, { align: 'right' }); doc.text(money(x.amount), 198, y, { align: 'right' }); y += 5.2;
    });
    const none = OUT.filter(x => !x.photos.length).length;
    doc.setDrawColor(20); doc.line(12, y - 2.5, 198, y - 2.5); y += 2; font(10, true);
    doc.text('TOTAL', 52, y); if (sum('vat')) doc.text(money(sum('vat')), 176, y, { align: 'right' }); doc.text(money(sum('amount')), 198, y, { align: 'right' });
    if (none) { y += 7; font(9); doc.text(`${none} receipt${none === 1 ? ' has' : 's have'} no photo.`, 12, y); }
  }
  /* income added by hand is not on any invoice, so it gets its own short list after them */
  function incomePages(doc, L, title) {
    const IN = L.filter(x => x.own);
    let y = 16;
    const font = (size, bold) => { doc.setTextColor(20); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); };
    const fit = (t, w) => { const l = doc.splitTextToSize(String(t || ''), w); return l.length > 1 ? l[0].slice(0, -1) + '…' : l[0] || ''; };
    const cols = () => { font(9, true); doc.text('Date', 12, y); doc.text('Number', 34, y); doc.text('From', 52, y); doc.text('Paid by', 142, y); doc.text('VAT', 176, y, { align: 'right' }); doc.text('Amount', 198, y, { align: 'right' }); doc.setDrawColor(150); doc.setLineWidth(0.2); doc.line(12, y + 1.5, 198, y + 1.5); y += 6; };
    font(16, true); doc.text('Other income (not on an invoice)', 12, y); y += 6; font(10); doc.text([settings.businessName, title].filter(Boolean).join('  -  '), 12, y); y += 9; cols();
    IN.forEach(x => {
      if (y > 275) { doc.addPage(); y = 16; cols(); }
      font(9); doc.text(ukDate(x.date), 12, y); doc.text(x.number, 34, y); doc.text(fit(x.name, 86), 52, y); doc.text(fit(x.payBy, 24), 142, y);
      doc.text(x.vat ? money(x.vat) : '-', 176, y, { align: 'right' }); doc.text(money(x.amount), 198, y, { align: 'right' }); y += 5.2;
    });
    doc.setDrawColor(20); doc.line(12, y - 2.5, 198, y - 2.5); y += 2; font(10, true); doc.text('TOTAL', 52, y); doc.text(money(r2(IN.reduce((a, x) => a + x.amount, 0))), 198, y, { align: 'right' });
  }
  /* the front page: the same three figures as the screen, then every payment that makes up the income (by the date it was paid) */
  function summaryPages(doc, L, title) {
    const IN = L.filter(x => x.kind === 'in'), sum = a => r2(a.reduce((n, x) => n + x.amount, 0)), vatOf = a => r2(a.reduce((n, x) => n + (x.vat || 0), 0));
    const OUT = L.filter(x => x.kind === 'out'), tin = sum(IN), tout = sum(OUT), profit = r2(tin - tout), vin = vatOf(IN), vout = vatOf(OUT);
    const font = (size, bold) => { doc.setTextColor(20); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); };
    const fit = (t, w) => { const l = doc.splitTextToSize(String(t || ''), w); return l.length > 1 ? l[0].slice(0, -1) + '…' : l[0] || ''; };
    const rule = (at, grey) => { doc.setDrawColor(grey ? 150 : 20); doc.setLineWidth(0.2); doc.line(12, at, 198, at); };
    let y = 16;
    font(16, true); doc.text('Summary', 12, y); font(10); doc.text(settings.businessName || '', 198, y, { align: 'right' });
    y += 6; doc.text(title, 12, y); y += 11;
    [['Income received', tin, vin], ['Expenses', tout, vout], ['Profit', profit, 0]].forEach(([label, n, vat], i) => {
      if (i === 2) { rule(y - 4.5); y += 1; }
      font(12, i === 2); doc.text(label, 12, y); doc.text((n < 0 ? '-' : '') + money(Math.abs(n)), 110, y, { align: 'right' });
      if (vat) { font(9); doc.text(`includes VAT ${money(vat)}`, 116, y); }
      y += 7;
    });
    font(9); doc.text('Income is money received, by the date it was paid. Profit is income less expenses, before tax.', 12, y);
    y += 4.5; doc.text('Invoice pages list invoices by invoice date, so their totals can differ from the income above.', 12, y);
    y += 11; font(12, true); doc.text('Income received', 12, y); y += 7;
    if (!IN.length) { font(10); doc.text('No income received in this period.', 12, y); return; }
    const cols = () => { font(9, true); doc.text('Date paid', 12, y); doc.text('Number', 34, y); doc.text('From', 56, y); doc.text('Type', 116, y); doc.text('Paid by', 142, y); doc.text('VAT', 176, y, { align: 'right' }); doc.text('Amount', 198, y, { align: 'right' }); rule(y + 1.5, true); y += 6; };
    cols();
    IN.forEach(x => {
      if (y > 275) { doc.addPage(); y = 16; cols(); }
      font(9); doc.text(ukDate(x.date), 12, y); doc.text(x.number, 34, y); doc.text(fit(x.name, 58), 56, y); doc.text(fit(x.cat, 25), 116, y); doc.text(fit(x.payBy || '-', 24), 142, y);
      doc.text(x.vat ? money(x.vat) : '-', 176, y, { align: 'right' }); doc.text(money(x.amount), 198, y, { align: 'right' }); y += 5.2;
    });
    rule(y - 2.5); y += 2; font(10, true); doc.text('TOTAL', 56, y); if (vin) doc.text(money(vin), 176, y, { align: 'right' }); doc.text(money(tin), 198, y, { align: 'right' });
  }
  async function reportPdf(p, parts) {
    await ombPdfLoad();
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), { L } = build(p), title = `${ukDate(p.from)} to ${ukDate(p.to)}`;
    let used = false;
    const next = () => { if (used) doc.addPage('a4', 'portrait'); used = true; };
    if (parts.sum && L.length) { next(); summaryPages(doc, L, title); }
    if (parts.inv && invoicesIn(p).length) { next(); await buildStatementPdf(invoicesIn(p), settings, { doc, periodText: title, basisText: 'All invoices, by invoice date', mode: 'compact' }); }
    if (parts.inv && L.some(x => x.own)) { next(); incomePages(doc, L, title); }
    if (parts.exp && L.some(x => x.kind === 'out')) { next(); expensePages(doc, L, title); }
    if (parts.rec && L.some(x => x.kind === 'out' && x.photos.length)) { await photoPages(doc, L, title, !used); used = true; }
    return used ? doc.output('blob') : null;
  }
  function printSheet() {
    const a = accState(), P = presets(); let pdf = null, made = 0;
    const o = document.createElement('div'); o.className = 'bkm'; o.id = 'mnPrint';
    o.innerHTML = `<div class="gate-card">
      <h2>Print for accountant</h2>
      <div class="chips">${P.map((x, i) => `<button type="button" class="chip" data-s="p" data-i="${i}">${x[0]}</button>`).join('')}</div>
      <div class="row mndates"><label class="f grow"><span>From</span><input type="date" id="mnPFrom" value="${a.from}"></label><label class="f grow"><span>To</span><input type="date" id="mnPTo" value="${a.to}"></label></div>
      <p class="small muted" style="margin:0 0 6px">Tick what to print</p>
      ${PARTS.map(([k, l]) => `<label class="mntick"><input type="checkbox" data-part="${k}" ${a.parts[k] ? 'checked' : ''}><span>${l}</span></label>`).join('')}
      <div id="mnPOut"></div>
      <button type="button" class="link" data-s="close">Close</button></div>`;
    const out = o.querySelector('#mnPOut'), q = s => o.querySelector(s);
    const ready = () => {
      pdf = null; made++;
      o.querySelectorAll('.chip').forEach((c, i) => c.classList.toggle('on', P[i][1].from === a.from && P[i][1].to === a.to));
      out.innerHTML = `<button type="button" class="btn gold block" data-s="make" ${PARTS.some(([k]) => a.parts[k]) ? '' : 'disabled'}>Make the printout</button>`;
    };
    const close = () => { o.remove(); if (ui.view === 'invoices' && ui.invTab === 'acc') render(); };
    ready();
    o.addEventListener('change', ev => {
      const t = ev.target;
      if (t.id === 'mnPMail') { settings.accountantEmail = t.value.trim(); saveSettings(); return; }
      if (t.dataset.part) a.parts[t.dataset.part] = t.checked;
      else if (t.id === 'mnPFrom') a.from = t.value; else if (t.id === 'mnPTo') a.to = t.value; else return;
      ready();
    });
    o.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-s]'); if (!b) return; const s = b.dataset.s;
      if (s === 'close') return close();
      if (s === 'p') { Object.assign(a, P[+b.dataset.i][1]); q('#mnPFrom').value = a.from; q('#mnPTo').value = a.to; return ready(); }
      if (s === 'print') return prtPrint(pdf);
      if (s === 'mail') {
        const period = `${ukDate(a.from)} to ${ukDate(a.to)}`;
        return emailFiles([new File([pdf.blob], pdf.name, { type: 'application/pdf' })], q('#mnPMail').value.trim(), `${settings.businessName || 'Accounts'}: ${period}`, `Please find attached my paperwork for ${period}.`);
      }
      if (s === 'dl') { download(new File([pdf.blob], pdf.name, { type: 'application/pdf' })); toast('Saved to your Downloads folder'); return; }
      if (!a.from || !a.to || a.from > a.to) { toast('Check the two dates'); return; }
      const mine = ++made; out.innerHTML = '<p class="small muted">Making the printout…</p>';
      try {
        const blob = await reportPdf(a, a.parts);
        if (mine !== made) return;   // something was changed while it was being made
        if (!blob) { ready(); toast('Nothing to print for those dates'); return; }
        pdf = { blob, name: `For accountant ${a.from} to ${a.to}.pdf` };
        out.innerHTML = `<p class="small">${esc(pdf.name)}</p><button type="button" class="btn gold block" data-s="print">Print</button><div style="height:8px"></div>
          <label class="f"><span>Accountant’s email (remembered)</span><input type="email" id="mnPMail" value="${esc(settings.accountantEmail || '')}" autocomplete="off"></label>
          <button type="button" class="btn block" data-s="mail">Email PDF</button><div style="height:8px"></div>
          <button type="button" class="btn block" data-s="dl">Download PDF</button>
          <p class="small muted">${isPhone() ? 'Print opens your phone’s share sheet. Choose Print there.' : 'Print opens the print window.'}</p>`;
      } catch (x) { console.warn(x); ready(); toast('Could not create the PDF: ' + x.message); }
    });
    document.body.appendChild(o);
  }

  /* ---------- the Accountant tab ---------- */
  function accState() {
    if (!ui.acc) ui.acc = { ...presets()[3][1], parts: { sum: true, inv: true, exp: true, rec: true } };   // this tax year
    return ui.acc;
  }
  window.renderAccountant = function (v) {
    const a = accState(), ok = a.from && a.to && a.from <= a.to, { L } = build(ok ? a : { from: '9', to: '0' });
    const sum = k => r2(L.reduce((n, x) => n + (x.kind === k ? x.amount : 0), 0)), OUT = L.filter(x => x.kind === 'out'), none = OUT.filter(x => !x.photos.length).length;
    v.innerHTML = `<h1>Money</h1>${invTabs()}
      <div class="chips">${presets().map((p, i) => `<button type="button" class="chip ${p[1].from === a.from && p[1].to === a.to ? 'on' : ''}" data-mn="accP" data-i="${i}">${p[0]}</button>`).join('')}</div>
      <div class="row mndates"><div class="grow"><label class="f"><span>From</span>${dateInp('data-acc="from"', a.from)}</label></div><div class="grow"><label class="f"><span>To</span>${dateInp('data-acc="to"', a.to)}</label></div></div>
      <div class="mtiles"><div><span>Income</span><b class="in">${money(sum('in'))}</b></div><div><span>Expenses</span><b class="out">${money(sum('out'))}</b></div><div><span>Profit</span><b>${signed(r2(sum('in') - sum('out')))}</b></div></div>
      <p class="small muted">${ok ? `${OUT.length} receipt${OUT.length === 1 ? '' : 's'}${none ? `, ${none} with no photo` : ''}.` : 'Check the two dates.'}</p>
      <button type="button" class="btn gold block mnbig" data-mn="print">Print for accountant</button>
      <button type="button" class="btn block mnbig" data-mn="send">Send to accountant</button>
      <h2>More</h2>
      <button type="button" class="btn block" data-act="prtOpen">Invoice print options (VAT quarter)</button>
      <div style="height:8px"></div>
      <button type="button" class="btn block" data-act="sumOpen">Yearly summary and accounts export</button>`;
  };
  document.addEventListener('change', ev => {
    const t = ev.target, k = t && t.dataset && t.dataset.acc; if (!k) return;
    accState()[k] = t.value; const y = window.scrollY; render(); window.scrollTo(0, y);
  });

  function download(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }
  /* the phone's share sheet with the files attached; on a computer, download them and open an email to attach them to */
  async function emailFiles(files, to, subject, text) {
    try {
      if (canShareFiles({ files })) {
        if (to && navigator.clipboard) { navigator.clipboard.writeText(to).then(() => toast('Email address copied: paste it in the To box')).catch(() => { }); }
        await navigator.share({ files, title: subject, text }); return;
      }
    } catch (x) { if (x.name === 'AbortError') return; console.warn(x); }
    files.forEach(download);
    openMail(`mailto:${mailAddr(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text + '\n\n(Attach the downloaded file' + (files.length > 1 ? 's' : '') + ')')}`);
  }
  function sendSheet(start) {
    const P = presets(); let range = { from: start.from, to: start.to }, files = null, made = 0;
    const o = document.createElement('div'); o.className = 'bkm'; o.id = 'mnSend';
    o.innerHTML = `<div class="gate-card">
      <h2>Send to accountant</h2>
      <div class="chips">${P.map((x, i) => `<button type="button" class="chip ${x[1].from === range.from && x[1].to === range.to ? 'on' : ''}" data-s="p" data-i="${i}">${x[0]}</button>`).join('')}</div>
      <div class="row"><label class="f grow"><span>From</span><input type="date" id="mnFrom" value="${range.from}"></label><label class="f grow"><span>To</span><input type="date" id="mnTo" value="${range.to}"></label></div>
      <label class="f"><span>Accountant’s email (remembered)</span><input type="email" id="mnMail" value="${esc(settings.accountantEmail || '')}" autocomplete="off"></label>
      <div id="mnOut"></div>
      <button type="button" class="link" data-s="close">Close</button></div>`;
    const out = o.querySelector('#mnOut'), q = s => o.querySelector(s);
    const ready = () => { files = null; made++; out.innerHTML = '<button type="button" class="btn gold block" data-s="make">Make the files</button>'; };
    ready();
    o.addEventListener('change', ev => {
      if (ev.target.id === 'mnMail') { settings.accountantEmail = ev.target.value.trim(); saveSettings(); return; }
      if (ev.target.id === 'mnFrom' || ev.target.id === 'mnTo') { range = { from: q('#mnFrom').value, to: q('#mnTo').value }; o.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); ready(); }
    });
    o.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-s]'); if (!b) return; const a = b.dataset.s;
      if (a === 'close') return o.remove();
      if (a === 'p') { range = { ...P[+b.dataset.i][1] }; q('#mnFrom').value = range.from; q('#mnTo').value = range.to; o.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); return ready(); }
      const title = `${ukDate(range.from)} to ${ukDate(range.to)}`;
      if (a === 'make') {
        if (!range.from || !range.to || range.from > range.to) { toast('Check the two dates'); return; }
        const { L, csv } = build(range);
        if (!L.length) { toast('Nothing to send for those dates'); return; }
        const mine = ++made; out.innerHTML = '<p class="small muted">Making the files…</p>';
        try {
          const stem = `${range.from} to ${range.to}`, list = [new File([csv], `Income and expenses ${stem}.csv`, { type: 'text/csv' })];
          const pdf = await receiptsPdf(L, title); if (pdf) list.push(new File([pdf], `Receipts ${stem}.pdf`, { type: 'application/pdf' }));
          if (mine !== made) return;   // the dates were changed while these were being made
          files = list;
          const mb = list.reduce((n, f) => n + f.size, 0) / 1048576, none = L.filter(x => x.kind === 'out' && !x.photos.length).length;
          out.innerHTML = `<p class="small">${list.map(f => esc(f.name)).join('<br>')}</p>
            ${none ? `<p class="small muted">${none} receipt${none === 1 ? ' has' : 's have'} no photo.</p>` : ''}
            ${mb > 18 ? `<p class="small" style="color:var(--bad)">These files are ${Math.round(mb)} MB, which may be too big to email. Send a shorter period.</p>` : ''}
            <button type="button" class="btn gold block" data-s="share">Send them</button><div style="height:8px"></div>
            <button type="button" class="btn block" data-s="dl">Download</button>`;
        } catch (x) { console.warn(x); ready(); toast('Could not make the files: ' + x.message); }
        return;
      }
      if (!files) return;
      if (a === 'dl') { files.forEach(download); toast('Saved to your Downloads folder'); return; }
      await emailFiles(files, q('#mnMail').value.trim(), `${settings.businessName || 'Accounts'}: ${title}`, `Please find attached my income and expenses${files.length > 1 ? ' and receipts' : ''} for ${title}.`);
    });
    document.body.appendChild(o);
  }

  /* ---------- taps ---------- */
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-mn]'); if (!b) return;
    const a = b.dataset.mn;
    if (!['add', 'addIn', 'open', 'prev', 'next', 'mode', 'send', 'accP', 'print', 'zoom', 'pick', 'photoRm', 'done', 'del', 'typeNew', 'typeAdd', 'typeRm', 'show'].includes(a)) return;   // the manuals tool uses data-mn too
    ev.stopImmediatePropagation();
    if (a === 'add') { if (!locked()) { const n = { id: uid(), date: todayISO(), supplier: '', total: '', vat: '', cat: '', payBy: '', jobId: '', jobLabel: '', photos: [], created: Date.now(), updated: Date.now() }; isNew.add(n); openExp(n); } }
    else if (a === 'addIn') { if (!locked()) openExp({ id: uid(), inc: true, date: todayISO(), supplier: '', total: '', vat: '', payBy: '', jobId: '', jobLabel: '', photos: [], created: Date.now(), updated: Date.now() }); }
    else if (a === 'open') { const e = expenses.find(x => x.id === b.dataset.id); if (e) openExp(e); }
    else if (a === 'prev' || a === 'next') { const d = a === 'prev' ? -1 : 1; if (byYear()) ui.mnYear = year() + d; else ui.mnMonth = shiftMonth(month(), d); render(); }
    else if (a === 'mode') { ui.mnMode = b.dataset.v; render(); }
    else if (a === 'show') { ui.ledShow = b.dataset.v; const y = window.scrollY; render(); window.scrollTo(0, y); }
    else if (a === 'send') sendSheet(accState());
    else if (a === 'accP') { Object.assign(accState(), presets()[+b.dataset.i][1]); render(); }
    else if (a === 'print') printSheet();
    else if (a === 'zoom') { if (b.src) zoom(b.src); }
    else if (locked()) return;
    else if (a === 'typeNew') { ui.mnAdding = true; const y = window.scrollY; render(); window.scrollTo(0, y); document.getElementById('mnType').focus(); }
    else if (a === 'typeAdd') addType();
    else if (a === 'typeRm') {
      const name = ownTypes()[+b.dataset.i]; if (!name || !confirm(`Remove “${name}”? Receipts already saved keep it.`)) return;
      settings.expTypes = ownTypes().filter(t => t !== name); saveSettings(); const y = window.scrollY; render(); window.scrollTo(0, y);
    }
    else if (a === 'pick') { ui.exp[b.dataset.k] = b.dataset.v; keep(ui.exp); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    else if (a === 'photoRm') { if (!confirm('Remove this photo?')) return; ui.exp.photos = ui.exp.photos.filter(x => x !== b.dataset.pid); PH.dropAll([b.dataset.pid]); keep(ui.exp); render(); }
    else if (a === 'done') {
      const inc = ui.exp.inc;
      if (!amt(ui.exp)) { toast(inc ? 'Type the amount' : 'Type the total from the receipt'); return; }
      if (inc) { ui.invTab = 'led'; ui.ledShow = 'all'; }
      keep(ui.exp); ui.mnMonth = (ui.exp.date || todayISO()).slice(0, 7); ui.view = 'invoices'; if (ui.invTab !== 'led') ui.invTab = 'exp'; render(); toast(inc ? 'Income saved' : 'Receipt saved'); syncAll();
    } else if (a === 'del') {
      if (!confirm(`Delete this ${ui.exp.inc ? 'income' : 'receipt'}? This cannot be undone.`)) return;
      const e = ui.exp; expenses = expenses.filter(x => x.id !== e.id); saveExpenses(); PH.dropAll(e.photos || []); deleteRemote('expense', e.id);
      ui.exp = null; ui.view = 'invoices'; render(); toast(e.inc ? 'Income deleted' : 'Receipt deleted'); syncAll();
    }
  }, true);
})();

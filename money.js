/* OMB Gas Service - the Money tab: receipts (expenses), the ledger and "Send to accountant".
   Loaded after app.js; uses its globals (ui, expenses, invoices, records, settings, esc, toast, render ...).
   A receipt: { id, date, supplier, total, vat, cat, payBy, jobId, jobLabel, photos: [ids], created, updated }.
   Photos are kept with the other photos (photos.js). */
'use strict';
(() => {
  const CATS = ['Materials', 'Fuel', 'Tools', 'Other'], MAX_PHOTOS = 3, MAX_PX = 1600;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = n => String(n).padStart(2, '0');
  const amt = e => r2(Math.max(numOf(e.total), 0));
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

  /* ---------- money in (what has actually been received on invoices) and money out (receipts) ---------- */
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
    return out;
  }
  const moneyOut = () => expenses.map(e => ({ kind: 'out', id: e.id, date: e.date, amount: amt(e), vat: r2(numOf(e.vat)), name: e.supplier || e.cat || 'Receipt', supplier: e.supplier || '', cat: e.cat || '', payBy: e.payBy || '', job: e.jobLabel || '', photos: e.photos || [], created: e.created || 0 }));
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
  const sendBtn = () => `<button type="button" class="btn block" data-mn="send">Send to accountant</button>`;
  window.renderExpenses = function (v) {
    const p = period(), list = expenses.filter(e => within(p, e.date)).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
    v.innerHTML = `<h1>Money</h1>${invTabs()}
      <button type="button" class="btn gold block mnbig" data-mn="add">+ Add receipt</button>
      ${periodBar()}
      <div class="row sp mnsum"><span class="muted">Spent</span><b>${money(list.reduce((a, e) => a + amt(e), 0))}</b></div>
      ${list.length ? list.map(e => `<button type="button" class="item" data-mn="open" data-id="${e.id}">
          <div class="row sp"><span class="t">${esc(e.supplier || e.cat || 'Receipt')}</span><span class="t">${amt(e) ? money(amt(e)) : '<span class="badge overdue">no total</span>'}</span></div>
          <div class="row sp"><span class="s">${shortDate(e.date)} · ${esc(e.cat || 'No category')}${e.jobLabel ? ' · ' + esc(e.jobLabel) : ''}</span><span class="s">${(e.photos || []).length ? '' : 'no photo'}</span></div>
        </button>`).join('') : `<div class="empty">${expenses.length ? 'No receipts in this month.' : 'No receipts yet.<br>Tap Add receipt and take a photo.'}</div>`}
      ${sendBtn()}`;
  };
  window.renderLedger = function (v) {
    const p = period(), L = ledger(p), sum = k => L.reduce((a, x) => a + (x.kind === k ? x.amount : 0), 0), tin = r2(sum('in')), tout = r2(sum('out'));
    const mode = (k, l) => `<button type="button" class="chip ${(ui.mnMode || 'month') === k ? 'on' : ''}" data-mn="mode" data-v="${k}">${l}</button>`;
    v.innerHTML = `<h1>Money</h1>${invTabs()}
      <div class="chips">${mode('month', 'By month')}${mode('year', 'By tax year')}</div>
      ${periodBar()}
      <div class="mtiles"><div><span>Money in</span><b class="in">${money(tin)}</b></div><div><span>Money out</span><b class="out">${money(tout)}</b></div><div><span>Difference</span><b>${signed(r2(tin - tout))}</b></div></div>
      ${L.length ? L.slice().reverse().map(x => `<button type="button" class="item" ${x.kind === 'in' ? `data-act="openInv"` : `data-mn="open"`} data-id="${x.id}">
          <div class="row sp"><span class="t">${esc(x.name)}</span><span class="t ${x.kind}">${x.kind === 'in' ? '+' : '−'}${money(x.amount)}</span></div>
          <div class="row sp"><span class="s">${shortDate(x.date)} · ${esc(x.kind === 'in' ? (x.cat === 'Part payment' ? 'Part payment ' : '') + x.number : x.cat || 'Receipt')}</span><span class="s">${signed(x.bal)}</span></div>
        </button>`).join('') : `<div class="empty">Nothing paid in or spent in this period.</div>`}
      <p class="small muted">Shows payments recorded on invoices and receipts added here. It is not your bank balance.</p>
      ${sendBtn()}`;
  };

  /* ---------- add / edit a receipt ---------- */
  function jobChoices(cur) {
    const seen = new Map();
    records.slice().sort((a, b) => (b.inspectionDate || '').localeCompare(a.inspectionDate || '') || (b.updated || 0) - (a.updated || 0)).forEach(r => {
      const id = r.jobId || r.id; if (seen.has(id) || seen.size >= 40 || !(r.customer || {}).name) return;
      seen.set(id, [r.customer.name, addrFirst(r.jobAddress || ''), shortDate(r.inspectionDate)].filter(Boolean).join(', '));
    });
    if (cur.jobId && !seen.has(cur.jobId)) seen.set(cur.jobId, cur.jobLabel || 'Earlier job');
    return `<option value="">No job</option>` + [...seen].map(([id, l]) => `<option value="${esc(id)}" ${cur.jobId === id ? 'selected' : ''}>${esc(l)}</option>`).join('');
  }
  const stored = e => expenses.some(x => x.id === e.id);
  let syncT = 0;
  /* saved as you go, like the forms: nothing is kept until there is a total, a photo or a supplier */
  function keep(e) {
    if (!stored(e)) { if (!amt(e) && !(e.photos || []).length && !String(e.supplier || '').trim()) return; expenses.unshift(e); }
    e.updated = Date.now(); saveExpenses();
    clearTimeout(syncT); syncT = setTimeout(() => syncAll(), 2500);
  }
  function openExp(e) { ui.exp = e; ui.view = 'expEdit'; render(); window.scrollTo(0, 0); }
  window.renderExpEdit = function (v) {
    const e = ui.exp, ph = e.photos || [], vat = settings.vatReg === 'Yes' || e.vat;
    const names = [...new Set(expenses.map(x => (x.supplier || '').trim()).filter(Boolean))].sort();
    const seg = (key, opts, cls) => `<div class="seg ${cls || ''}">${opts.map(o => `<button type="button" class="${e[key] === o ? 'on' : ''}" data-mn="pick" data-k="${key}" data-v="${o}">${o}</button>`).join('')}</div>`;
    v.innerHTML = `<h1>${stored(e) ? 'Receipt' : 'Add receipt'}</h1>
      ${ph.length ? `<div class="phs">${ph.map(id => `<div class="ph-i"><img data-pid="${id}" data-mn="zoom" alt="Receipt photo"><button type="button" data-mn="photoRm" data-pid="${id}" aria-label="Remove photo">✕</button></div>`).join('')}</div>` : ''}
      ${ph.length < MAX_PHOTOS ? `<div class="row ph-btns mnshot">
          <label class="btn grow ph-add ${ph.length ? '' : 'gold'}">📷 ${ph.length ? 'Another photo' : 'Take photo'}<input type="file" accept="image/*" capture="environment" hidden data-xphoto></label>
          <label class="btn grow ph-add">🖼 Choose photo<input type="file" accept="image/*" multiple hidden data-xphoto></label></div>` : ''}
      <label class="f"><span>Total (£)</span><input data-x="total" inputmode="decimal" autocomplete="off" value="${esc(e.total || '')}" placeholder="0.00"></label>
      <div class="f"><span>What was it?</span>${seg('cat', CATS, 'mcats')}</div>
      <label class="f"><span>Shop or supplier</span><input data-x="supplier" list="mnSuppliers" autocomplete="off" autocapitalize="words" value="${esc(e.supplier || '')}"></label>
      <datalist id="mnSuppliers">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <label class="f"><span>Date on the receipt</span>${dateInp('data-x="date"', e.date)}</label>
      <div class="f"><span>Paid by</span>${seg('payBy', PAY_METHODS)}</div>
      ${vat ? `<label class="f"><span>VAT shown on the receipt (£, optional)</span><input data-x="vat" inputmode="decimal" autocomplete="off" value="${esc(e.vat || '')}"></label>` : ''}
      <label class="f"><span>Job (optional)</span><select data-x="jobId">${jobChoices(e)}</select></label>
      <button type="button" class="btn gold block mnbig" data-mn="done">Save receipt</button>
      ${stored(e) ? '<div style="height:10px"></div><button type="button" class="btn danger block" data-mn="del">Delete receipt</button>' : ''}`;
  };
  function typed(ev) {
    const t = ev.target, k = t && t.dataset && t.dataset.x; if (!k || ui.view !== 'expEdit' || locked()) return;
    const e = ui.exp; e[k] = t.value;
    if (k === 'jobId') e.jobLabel = t.value ? t.options[t.selectedIndex].text : '';
    if (k === 'supplier') {   // the same shop as before: fill in what it was last time, if not chosen yet
      const last = expenses.find(x => x.id !== e.id && (x.supplier || '').toLowerCase() === t.value.trim().toLowerCase());
      if (last) ['cat', 'payBy'].forEach(f => { if (!e[f] && last[f]) { e[f] = last[f]; document.querySelectorAll(`[data-mn=pick][data-k=${f}]`).forEach(b => b.classList.toggle('on', b.dataset.v === e[f])); } });
    }
    keep(e);
  }
  document.addEventListener('input', typed);
  document.addEventListener('change', typed);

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
    for (const f of files) {
      if (e.photos.length >= MAX_PHOTOS) break;
      try { const o = await shrink(f), id = 'rc' + uid(); await PH.put(id, o); e.photos.push(id); } catch (x) { toast('That photo could not be read'); }
    }
    keep(e); if (ui.view === 'expEdit' && ui.exp === e) { const y = window.scrollY; render(); window.scrollTo(0, y); }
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
    const L = ledger(p); let n = 0;
    L.forEach(x => { if (x.kind === 'out') x.number = 'R' + String(++n).padStart(3, '0'); });
    const rows = [['Date', 'In or out', 'Invoice or receipt number', 'Customer or supplier', 'Category', 'Paid by', 'Money in', 'Money out', 'VAT', 'Job', 'Receipt photo']];
    L.forEach(x => rows.push([ukDate(x.date), x.kind === 'in' ? 'Money in' : 'Money out', x.number, x.kind === 'out' ? x.supplier : x.name, x.cat, x.payBy, x.kind === 'in' ? x.amount.toFixed(2) : '', x.kind === 'out' ? x.amount.toFixed(2) : '', x.vat ? x.vat.toFixed(2) : '', x.job, x.kind === 'out' ? (x.photos.length ? 'Yes' : 'No photo') : '']));
    const tot = k => r2(L.reduce((a, x) => a + (x.kind === k ? x.amount : 0), 0)).toFixed(2);
    rows.push(['', 'Totals', '', '', '', '', tot('in'), tot('out'), '', '', '']);
    return { L, csv: '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n') };
  }
  async function receiptsPdf(L, title) {
    const list = L.filter(x => x.kind === 'out' && x.photos.length); if (!list.length) return null;
    await ombPdfLoad();
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }); let first = true;
    for (const x of list) for (let k = 0; k < x.photos.length; k++) {
      if (!first) doc.addPage(); first = false;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(`${x.number}${x.photos.length > 1 ? ` (${k + 1} of ${x.photos.length})` : ''}`, 10, 12);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      doc.text(doc.splitTextToSize(`${ukDate(x.date)}  -  ${x.name}  -  ${money(x.amount)}`, 190)[0], 10, 18);
      doc.text([settings.businessName, title].filter(Boolean).join('  -  '), 200, 12, { align: 'right' });
      const ph = await PH.get(x.photos[k]);
      if (!ph) { doc.text('This photo is not on this device. Open the app with a signal and try again.', 10, 30); continue; }
      const s = Math.min(190 / ph.w, 262 / ph.h), w = ph.w * s, h = ph.h * s;
      doc.addImage(ph.data, 'JPEG', (210 - w) / 2, 24, w, h, undefined, 'FAST');
    }
    return doc.output('blob');
  }
  function download(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }
  function sendSheet() {
    const P = presets(); let range = { ...P[1][1] }, files = null, made = 0;
    const o = document.createElement('div'); o.className = 'bkm'; o.id = 'mnSend';
    o.innerHTML = `<div class="gate-card">
      <h2>Send to accountant</h2>
      <div class="chips">${P.map((x, i) => `<button type="button" class="chip ${i === 1 ? 'on' : ''}" data-s="p" data-i="${i}">${x[0]}</button>`).join('')}</div>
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
          const stem = `${range.from} to ${range.to}`, list = [new File([csv], `Money ${stem}.csv`, { type: 'text/csv' })];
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
      const to = q('#mnMail').value.trim(), subject = `${settings.businessName || 'Accounts'}: ${title}`, text = `Please find attached my money in and out${files.length > 1 ? ' and receipts' : ''} for ${title}.`;
      try {
        if (canShareFiles({ files })) {
          if (to && navigator.clipboard) { navigator.clipboard.writeText(to).then(() => toast('Email address copied: paste it in the To box')).catch(() => { }); }
          await navigator.share({ files, title: subject, text }); return;
        }
      } catch (x) { if (x.name === 'AbortError') return; console.warn(x); }
      files.forEach(download);
      openMail(`mailto:${mailAddr(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text + '\n\n(Attach the downloaded files)')}`);
    });
    document.body.appendChild(o);
  }

  /* ---------- taps ---------- */
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-mn]'); if (!b) return;
    ev.stopImmediatePropagation();
    const a = b.dataset.mn;
    if (a === 'add') { if (!locked()) openExp({ id: uid(), date: todayISO(), supplier: '', total: '', vat: '', cat: '', payBy: '', jobId: '', jobLabel: '', photos: [], created: Date.now(), updated: Date.now() }); }
    else if (a === 'open') { const e = expenses.find(x => x.id === b.dataset.id); if (e) openExp(e); }
    else if (a === 'prev' || a === 'next') { const d = a === 'prev' ? -1 : 1; if (byYear()) ui.mnYear = year() + d; else ui.mnMonth = shiftMonth(month(), d); render(); }
    else if (a === 'mode') { ui.mnMode = b.dataset.v; render(); }
    else if (a === 'send') sendSheet();
    else if (a === 'zoom') { if (b.src) zoom(b.src); }
    else if (locked()) return;
    else if (a === 'pick') { ui.exp[b.dataset.k] = b.dataset.v; keep(ui.exp); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    else if (a === 'photoRm') { if (!confirm('Remove this photo?')) return; ui.exp.photos = ui.exp.photos.filter(x => x !== b.dataset.pid); PH.dropAll([b.dataset.pid]); keep(ui.exp); render(); }
    else if (a === 'done') {
      if (!amt(ui.exp)) { toast('Type the total from the receipt'); return; }
      keep(ui.exp); ui.mnMonth = (ui.exp.date || todayISO()).slice(0, 7); ui.view = 'invoices'; if (ui.invTab !== 'led') ui.invTab = 'exp'; render(); toast('Receipt saved'); syncAll();
    } else if (a === 'del') {
      if (!confirm('Delete this receipt? This cannot be undone.')) return;
      const e = ui.exp; expenses = expenses.filter(x => x.id !== e.id); saveExpenses(); PH.dropAll(e.photos || []); deleteRemote('expense', e.id);
      ui.exp = null; ui.view = 'invoices'; render(); toast('Receipt deleted'); syncAll();
    }
  }, true);
})();

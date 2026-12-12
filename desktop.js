/* Extras for laptops, Chromebooks and MacBooks (screens 1000px and wider). Phones are not changed.
   1. Customers: list and details side by side.   2. Calendar: drag jobs between days.
   3. Search: press / or Ctrl+K (Cmd+K on a Mac).  4. Invoices: tick several, then mark paid or download. */
(function () {
  const wideQ = matchMedia('(min-width:1000px)'), mouseQ = matchMedia('(pointer:fine)');
  const wide = () => wideQ.matches;
  const locked = () => typeof CLOUD !== 'undefined' && CLOUD.locked();

  /* ---- 1. customers side by side ---- */
  const origList = renderCustomers, origEdit = renderCustEdit;
  let listTop = 0, edited = false, shownId = null;
  function split(v, sel) {
    const old = v.querySelector('.spl-list'); if (old) listTop = old.scrollTop;
    v.innerHTML = '<div class="split"><div class="spl-list"></div><div class="spl-det"></div></div>';
    const list = v.querySelector('.spl-list'), det = v.querySelector('.spl-det');
    origList(list);
    if (sel) origEdit(det); else det.innerHTML = '<div class="empty">Pick a customer on the left to see their details here.</div>';
    list.querySelectorAll('.cmain').forEach(b => b.closest('.crow').classList.toggle('sel', !!sel && b.dataset.id === sel));
    list.scrollTop = listTop;
    if (sel !== shownId) edited = false;
    shownId = sel;
  }
  renderCustomers = function (v) {
    if (!wide()) return origList(v);
    const c = ui.cust && customers.find(x => x.id === ui.cust.id);
    if (c) ui.cust = JSON.parse(JSON.stringify(c));
    split(v, c ? c.id : null);
  };
  renderCustEdit = function (v) { if (!wide()) return origEdit(v); split(v, ui.cust.id); };
  document.addEventListener('input', e => { if (e.target.closest && e.target.closest('.spl-det')) edited = true; }, true);
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('.spl-list [data-act="editCust"], .spl-list [data-act="newCust"]');
    if (e.target.closest && e.target.closest('[data-act="saveCust"]')) edited = false;
    if (!t || !edited || t.dataset.id === shownId) return;
    if (confirm('Leave this customer without saving your changes?')) edited = false;
    else { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  /* ---- 2. drag and drop in the calendar (mouse or trackpad) ---- */
  const origCal = renderCal;
  function weekBoard(v) {
    const heads = [...v.querySelectorAll('.wkd')]; if (!heads.length) return;
    const board = document.createElement('div'); board.className = 'wkboard';
    const cols = heads.map(h => {
      const parts = []; for (let n = h.nextElementSibling; n && !n.classList.contains('wkd') && !(n.style && n.style.height === '10px'); n = n.nextElementSibling) parts.push(n);
      const col = document.createElement('div'); col.className = 'wkcol'; col.dataset.drop = h.querySelector('[data-act="bookNew"]').dataset.d;
      return { h, parts, col };
    });
    heads[0].before(board);
    cols.forEach(({ h, parts, col }) => { col.append(h, ...parts); board.append(col); });
  }
  renderCal = function (v) {
    origCal(v);
    if (!wide() || !mouseQ.matches) return;
    const mode = ui.calMode || 'today';
    if (mode === 'week') weekBoard(v);
    else if (mode === 'month') v.querySelectorAll('.calg [data-act="calDay"]').forEach(d => { d.dataset.drop = d.dataset.d; });
    else return;
    v.querySelectorAll('[data-act="bookOpen"]').forEach(b => {
      const x = bookings.find(z => z.id === b.dataset.id);
      if (x && x.status !== 'done') { b.draggable = true; b.classList.add('drag'); }
    });
    const tip = document.createElement('p'); tip.className = 'small muted';
    tip.textContent = mode === 'week' ? 'Drag a job to another day, or onto another job to change the order.' : 'Drag a job from the list below onto another day.';
    v.querySelector('.cals').after(tip);
  };
  async function dropJob(id, date, onId) {
    const b = bookings.find(x => x.id === id); if (!b || b.status === 'done') return;
    if (locked()) { lockedMsg(); return; }
    if (b.date === date) {   // same day: move up or down, with the same time and drive rules as the arrows
      const day = bkDay(b), from = day.findIndex(x => x.id === id), to = day.findIndex(x => x.id === onId);
      if (to < 0 || to === from) return;
      for (let i = from; i !== to; i += Math.sign(to - from)) await bkMove(id, Math.sign(to - from));
      return;
    }
    const s = toMin(b.time), end = s + (+b.mins || 60);
    const clash = bookings.find(x => x.id !== id && x.date === date && x.status !== 'done' && toMin(x.time) < end && s < toMin(x.time) + (+x.mins || 60));
    if (clash && !confirm('You already have ' + (clash.name || 'an appointment') + ' at ' + clash.time + ' that day. Move it anyway?')) return;
    Object.assign(b, { date, auto: false, etaAt: 0, remindedAt: 0, updated: Date.now() });
    saveBookings(); syncAll();
    if ((ui.calMode || '') === 'month') { const c = calState(); c.d = date; c.m = date.slice(0, 7); }
    const y = window.scrollY; render(); window.scrollTo(0, y);
    toast('Moved to ' + dayShort(date) + ' at ' + b.time);
  }
  let dragId = null;
  const zone = e => e.target.closest && e.target.closest('[data-drop]');
  const unmark = () => document.querySelectorAll('.dropon').forEach(x => x.classList.remove('dropon'));
  document.addEventListener('dragstart', e => {
    const b = e.target.closest && e.target.closest('.drag'); if (!b) return;
    dragId = b.dataset.id; e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move';
  });
  document.addEventListener('dragover', e => { const z = zone(e); if (!dragId || !z) return; e.preventDefault(); if (!z.classList.contains('dropon')) { unmark(); z.classList.add('dropon'); } });
  document.addEventListener('drop', e => {
    const z = zone(e); if (!dragId || !z) return; e.preventDefault();
    const on = e.target.closest('[data-act="bookOpen"]'), id = dragId; dragId = null; unmark();
    dropJob(id, z.dataset.drop, on ? on.dataset.id : null);
  });
  document.addEventListener('dragend', () => { dragId = null; unmark(); });

  /* ---- 3. search from the keyboard ---- */
  document.addEventListener('keydown', e => {
    const sheet = document.getElementById('searchSheet'), k = e.key;
    if (sheet) {
      const rows = [...sheet.querySelectorAll('#srchOut .item')], at = rows.indexOf(document.activeElement), inp = sheet.querySelector('#srchIn');
      if (k === 'Escape') { sheet.remove(); e.preventDefault(); }
      else if (k === 'ArrowDown' && rows.length) { rows[Math.min(at + 1, rows.length - 1)].focus(); e.preventDefault(); }
      else if (k === 'ArrowUp' && rows.length) { (at <= 0 ? inp : rows[at - 1]).focus(); e.preventDefault(); }
      else if (k === 'Enter' && document.activeElement === inp && rows.length) { rows[0].click(); e.preventDefault(); }
      return;
    }
    if (!wide() || document.getElementById('gate') || document.querySelector('.sheetbg')) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if (((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'k') || (k === '/' && !typing)) { e.preventDefault(); const b = document.getElementById('searchBtn'); if (b) b.click(); }
  });
  { const b = document.getElementById('searchBtn'); if (b) b.title = 'Search (press / or Ctrl+K)'; }

  /* ---- 4. several invoices at once ---- */
  const origInv = renderInvoices, ticked = new Set();
  const chosen = () => invoices.filter(i => ticked.has(i.id));
  function barHtml(n) {
    const sum = chosen().reduce((a, i) => a + invTotals(i)[i.paid ? 'total' : 'balance'], 0), unpaid = chosen().some(i => !i.paid);
    return `<b>${n ? n + ' ticked · ' + money(sum) : 'Tick invoices to do several at once'}</b><span class="bulkbtns"><button type="button" class="btn" data-bulk="all">Tick all shown</button>${n ? `${unpaid ? '<button type="button" class="btn gold" data-bulk="paid">Mark paid</button>' : ''}<button type="button" class="btn" data-bulk="pdf">Download PDF${n > 1 ? 's' : ''}</button><button type="button" class="btn ghost" data-bulk="none">Clear</button>` : ''}</span>`;
  }
  const paintBar = () => { const el = document.getElementById('bulkBar'); if (el) el.innerHTML = barHtml(ticked.size); };
  renderInvoices = function (v) {
    origInv(v);
    if (!wide() || ui.invTab === 'quotes') return;
    const items = [...v.querySelectorAll('.item[data-act="openInv"]')], shown = new Set(items.map(b => b.dataset.id));
    ticked.forEach(id => { if (!shown.has(id)) ticked.delete(id); });   // never act on an invoice you cannot see
    if (!items.length) return;
    items.forEach(b => {
      const row = document.createElement('div'); row.className = 'bulkrow';
      const lab = document.createElement('label'), c = document.createElement('input');
      c.type = 'checkbox'; c.dataset.tick = b.dataset.id; c.checked = ticked.has(b.dataset.id); c.setAttribute('aria-label', 'Tick this invoice'); lab.append(c);
      b.before(row); row.append(lab, b);
    });
    const bar = document.createElement('div'); bar.id = 'bulkBar'; bar.className = 'bulkbar'; bar.innerHTML = barHtml(ticked.size);
    v.querySelector('.bulkrow').before(bar);
  };
  document.addEventListener('change', e => {
    const id = e.target.dataset && e.target.dataset.tick; if (!id) return;
    if (e.target.checked) ticked.add(id); else ticked.delete(id);
    paintBar();
  });
  function markPaid() {
    if (locked()) { lockedMsg(); return; }
    const l = chosen().filter(i => !i.paid); if (!l.length) return;
    if (!confirm(`Mark ${l.length} invoice${l.length === 1 ? '' : 's'} (${money(l.reduce((a, i) => a + invTotals(i).balance, 0))}) as paid today?`)) return;
    l.forEach(i => { i.paid = true; i.paidDate = todayISO(); persistInv(i); });
    ui.invPdf = null; ticked.clear(); const y = window.scrollY; render(); window.scrollTo(0, y); toast(l.length + ' marked as paid');
  }
  const loadZip = () => new Promise((ok, no) => { if (window.fflate) return ok(); const s = document.createElement('script'); s.src = 'lib/fflate.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  let busy = false;
  async function download() {
    const l = chosen(); if (!l.length || busy) return;
    busy = true; toast('Making the PDF' + (l.length > 1 ? 's…' : '…'));
    try {
      if (l.length === 1) save(await buildInvPdf(l[0], settings), invFileName(l[0]));
      else {
        await loadZip();
        const files = {};
        for (const i of l) {
          let name = invFileName(i), n = 2; while (files[name]) name = invFileName(i).replace(/\.pdf$/i, '') + ' (' + n++ + ').pdf';
          files[name] = new Uint8Array(await (await buildInvPdf(i, settings)).arrayBuffer());
        }
        save(new Blob([window.fflate.zipSync(files, { level: 0 })], { type: 'application/zip' }), 'Invoices ' + todayISO() + '.zip');
      }
      toast('Saved to your Downloads folder');
    } catch (err) { console.warn(err); toast('Could not make the PDFs: ' + err.message); }
    finally { busy = false; }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-bulk]'); if (!b) return;
    const a = b.dataset.bulk;
    if (a === 'paid') return markPaid();
    if (a === 'pdf') return download();
    document.querySelectorAll('[data-tick]').forEach(c => { c.checked = a === 'all'; if (a === 'all') ticked.add(c.dataset.tick); });
    if (a === 'none') ticked.clear();
    paintBar();
  });

  /* wider page for the side by side screens, and redraw if the window crosses the laptop width */
  const origRender = render;
  render = function () {
    origRender();
    document.body.classList.toggle('wideview', wide() && !!document.querySelector('.split, .wkboard'));
  };
  wideQ.addEventListener('change', () => { if (ui.view !== 'form' && !document.getElementById('gate')) render(); });
  if (wide() && ['customers', 'custEdit', 'cal', 'invoices'].includes(ui.view)) render();
})();

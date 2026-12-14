/* Extras for laptops, Chromebooks and MacBooks (screens 1000px and wider). Phones are not changed.
   2. Calendar: drag jobs between days.   (1 was a split screen for customers, since removed.)
   3. Search: press / or Ctrl+K (Cmd+K on a Mac).  4. Invoices: tick several, then mark paid or download. */
(function () {
  const wideQ = matchMedia('(min-width:1000px)'), mouseQ = matchMedia('(pointer:fine)');
  const wide = () => wideQ.matches;
  const locked = () => typeof CLOUD !== 'undefined' && CLOUD.locked();

  /* ---- 2. drag and drop in the calendar (mouse or trackpad) ---- */
  const origCal = renderCal;
  /* the week as a diary: a column per day with the hours down the side; a job sits at its time and is as tall as it is long */
  const HOUR = 56, SNAP = 15;
  let firstHour = 7;
  function lanes(list) {   // jobs that overlap share the width of the column
    const out = []; let group = [], until = -1;
    const flush = () => { const n = Math.max(...group.map(g => g.lane)) + 1; group.forEach(g => { g.of = n; out.push(g); }); group = []; };
    list.forEach(b => {
      const s = toMin(b.time), e = s + Math.max(+b.mins || 60, 30);
      if (group.length && s >= until) flush();
      let lane = 0; while (group.some(g => g.lane === lane && g.e > s)) lane++;
      group.push({ b, s, e, lane }); until = Math.max(until, e);
    });
    if (group.length) flush();
    return out;
  }
  function weekBoard(v) {
    const heads = [...v.querySelectorAll('.wkd')]; if (!heads.length) return;
    const days = heads.map(h => h.querySelector('[data-act="bookNew"]').dataset.d), week = days.map(bkOn);
    const all = week.flat(), from = Math.min(7, ...all.map(b => Math.floor(toMin(b.time) / 60)));
    const to = Math.min(24, Math.max(19, ...all.map(b => Math.ceil((toMin(b.time) + (+b.mins || 60)) / 60))));
    firstHour = from;
    const tall = (to - from) * HOUR, board = document.createElement('div'); board.className = 'wkboard';
    const axis = document.createElement('div'); axis.className = 'wkaxis';
    axis.innerHTML = `<div class="wkhead"></div><div class="wktimes" style="height:${tall}px">${Array.from({ length: to - from + 1 }, (_, i) => `<span style="top:${i * HOUR}px">${fromMin((from + i) % 24 * 60)}</span>`).join('')}</div>`;
    heads[0].before(board); board.append(axis);
    if (v.querySelector('.calplan')) board.classList.add('hasplan');
    heads.forEach((h, n) => {
      const plan = []; for (let x = h.nextElementSibling; x && !x.classList.contains('wkd'); x = x.nextElementSibling) if (x.classList.contains('calplan')) plan.push(x);
      for (let x = h.nextElementSibling; x && !x.classList.contains('wkd') && !(x.style && x.style.height === '10px');) { const next = x.nextElementSibling; x.remove(); x = next; }
      const col = document.createElement('div'); col.className = 'wkcol';
      const head = document.createElement('div'); head.className = 'wkhead'; head.append(h, ...plan);
      const day = document.createElement('div'); day.className = 'wkday'; day.dataset.drop = days[n]; day.style.height = tall + 'px';
      day.innerHTML = lanes(week[n]).map(({ b, s, e, lane, of }) => {
        const clash = bkClash(b), label = `${b.time}–${bkEnd(b)} · ${b.name || 'No name'}`;
        return `<button type="button" class="wkjob ${(b.mins || 60) < 45 ? 'short ' : ''}${b.status === 'done' ? 'done' : clash ? 'clash' : 'drag'}" ${b.status === 'done' ? '' : 'draggable="true"'} data-act="bookOpen" data-id="${b.id}" title="${esc(label + ' · ' + bkLabel(b) + (clash ? ' · Clashes with ' + (clash.name || 'another job') : ''))}"
          style="top:${(s - from * 60) / 60 * HOUR}px;height:${(Math.min(e, to * 60) - s) / 60 * HOUR - 2}px;left:${lane / of * 100}%;width:calc(${100 / of}% - 2px)"><b>${esc(b.time)}</b> ${esc(b.name || 'No name')}<small>${esc(bkLabel(b))}${b.status === 'done' ? ' · done' : clash ? ' · clash' : ''}</small></button>`;
      }).join('');
      col.append(head, day); board.append(col);
    });
  }
  renderCal = function (v) {
    origCal(v);
    if (!wide() || !mouseQ.matches) return;
    const mode = ui.calMode || 'today';
    if (mode === 'week') weekBoard(v);
    else if (mode === 'month') v.querySelectorAll('.calg [data-act="calDay"]').forEach(d => { d.dataset.drop = d.dataset.d; });
    else return;
    if (mode === 'month') v.querySelectorAll('[data-act="bookOpen"]').forEach(b => {
      const x = bookings.find(z => z.id === b.dataset.id);
      if (x && x.status !== 'done') { b.draggable = true; b.classList.add('drag'); }
    });
    const tip = document.createElement('p'); tip.className = 'small muted';
    tip.textContent = mode === 'week' ? 'Drag a job to another day or time. It moves in quarter hours.' : 'Drag a job from the list below onto another day.';
    v.querySelector('.cals').after(tip);
  };
  async function dropJob(id, date, time) {
    const b = bookings.find(x => x.id === id); if (!b || b.status === 'done') return;
    if (locked()) { lockedMsg(); return; }
    time = time || b.time;
    if (b.date === date && b.time === time) return;
    const s = toMin(time), end = s + (+b.mins || 60);
    const clash = bookings.find(x => x.id !== id && x.date === date && x.status !== 'done' && toMin(x.time) < end && s < toMin(x.time) + (+x.mins || 60));
    if (clash && !confirm('You already have ' + (clash.name || 'an appointment') + ' at ' + clash.time + ' that day. Move it anyway?')) return;
    const why = diaryWhy({ ...b, date, time });
    if (why && !confirm(why + ' Move it anyway?')) return;
    const before = { ...b };
    Object.assign(b, { date, time, auto: false, etaAt: 0, remindedAt: 0, updated: Date.now() });
    bkFlag(b, before);
    moveRest(b, before);
    if (b.fromQuote && before.date !== date) { const q = records.find(z => z.id === b.fromQuote); if (q) { q.qBooked = date; persistRec(q); } }
    saveBookings(); syncAll();
    if ((ui.calMode || '') === 'month') { const c = calState(); c.d = date; c.m = date.slice(0, 7); }
    const y = window.scrollY; render(); window.scrollTo(0, y);
    toast('Moved to ' + dayShort(date) + ' at ' + time + (date < localISO() ? '. That date has passed, so there is no message to send' : ''));
    tellAsk([id]);
  }
  let dragId = null, grab = 0;   // how far down the job you picked it up, so it lands where you put its top
  const zone = e => e.target.closest && e.target.closest('[data-drop]');
  const unmark = () => document.querySelectorAll('.dropon').forEach(x => x.classList.remove('dropon'));
  document.addEventListener('dragstart', e => {
    const b = e.target.closest && e.target.closest('.drag'); if (!b) return;
    grab = b.classList.contains('wkjob') ? e.clientY - b.getBoundingClientRect().top : 0;
    dragId = b.dataset.id; e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move';
  });
  document.addEventListener('dragover', e => { const z = zone(e); if (!dragId || !z) return; e.preventDefault(); if (!z.classList.contains('dropon')) { unmark(); z.classList.add('dropon'); } });
  document.addEventListener('drop', e => {
    const z = zone(e); if (!dragId || !z) return; e.preventDefault();
    const id = dragId; dragId = null; unmark();
    let time = null;
    if (z.classList.contains('wkday')) {
      const m = firstHour * 60 + Math.round((e.clientY - grab - z.getBoundingClientRect().top) / HOUR * 60 / SNAP) * SNAP;
      time = fromMin(Math.max(0, Math.min(m, 24 * 60 - SNAP)));
    }
    dropJob(id, z.dataset.drop, time);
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
    if (!wide() || ['quotes', 'exp', 'led', 'acc'].includes(ui.invTab)) return;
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
    document.body.classList.toggle('wideview', wide() && !!document.querySelector('.wkboard'));
  };
  wideQ.addEventListener('change', () => { if (ui.view !== 'form' && !document.getElementById('gate')) render(); });
  if (wide() && ['cal', 'invoices'].includes(ui.view)) render();
})();

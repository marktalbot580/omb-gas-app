/* Time on site. The clock starts when you tap Arrived or first open a job's forms on the day, and stops when the customer signs
   (or the forms are finished). Times are kept on the forms (tIn, tOut), or on the appointment when there is no form. Settings can turn it off. */
(function () {
  const on = () => settings.timeTrack !== 'off';
  const hm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const at = (date, t) => new Date(date + 'T' + t + ':00').getTime();
  const long = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + m % 60 + ' min' : '');
  const mins = x => x.tIn && x.tOut && x.tOut > x.tIn ? Math.round((x.tOut - x.tIn) / 60000) : 0;
  const timed = r => r && typeOf(r) !== 'quote';
  window.longTime = long;

  /* every form of a visit shares the same times */
  function setTimes(rec, patch) {
    mates(rec).filter(timed).forEach(r => { Object.assign(r, patch); r.updated = Date.now(); r._dirty = true; });
  }
  function startIfDue(r) {
    if (!on() || !timed(r) || r.status !== 'draft' || r.inspectionDate !== todayISO() || r.tIn || r.tOut || r.tNo) return;
    const m = mates(r).find(x => x.tIn);
    setTimes(r, m ? { tIn: m.tIn, tOut: m.tOut || 0 } : { tIn: Date.now() });
    saveRecords();
  }

  const persist = persistRec;
  persistRec = function (rec) {
    if (on() && timed(rec) && rec.tIn && !rec.tOut && (rec.customerSig || rec.status === 'complete') && localISO(new Date(rec.tIn)) === todayISO()) {
      const out = Date.now(); rec.tOut = out; setTimes(rec, { tOut: out });
    }
    persist(rec);
  };

  /* the small card on a form */
  function formCard(r) {
    const m = mins(r);
    if (!r.tIn && (r.status !== 'draft' || r.inspectionDate !== todayISO())) return '';   // nobody arrives at a job that is finished or not today
    if (!r.tIn) return `<div class="card tmcard"><button type="button" class="btn block" data-tm="in">Arrived – start the clock</button></div>`;
    const state = r.tOut ? (m ? long(m) : '') : 'Clock running';
    const body = `<div class="tmrow"><label class="f"><span>Arrived</span><input type="time" data-tmv="tIn" value="${hm(r.tIn)}"></label><label class="f"><span>Left</span><input type="time" data-tmv="tOut" value="${r.tOut ? hm(r.tOut) : ''}"></label></div>
      <div class="tmrow">${r.tOut ? '' : '<button type="button" class="btn" data-tm="out">Finished – stop the clock</button>'}<button type="button" class="btn" data-tm="clear">Don’t time this job</button></div>`;
    /* first step: one line, so the customer boxes are not pushed down; the last step has room to show it all */
    if (ui.step !== 0) return `<div class="card tmcard"><div class="row sp"><b>Time on site</b><span>${state}</span></div>${body}</div>`;
    return `<details class="card tmcard tmfold"${ui.tmOpen === r.id ? ' open' : ''}><summary data-tmfold="${esc(r.id)}"><b>Time on site</b><span>${state}${r.tOut ? '' : ' · since ' + hm(r.tIn)}</span></summary>${body}</details>`;
  }
  /* the appointment screen: Arrived and Finished, or the time the forms recorded */
  function bookCard(B) {
    const forms = bkForms(B).filter(timed), r = forms.find(x => x.tIn);
    if (r) return `<div class="card tmcard"><div class="row sp"><b>Time on site</b><span>${mins(r) ? long(mins(r)) + ' (' + hm(r.tIn) + ' to ' + hm(r.tOut) + ')' : 'Since ' + hm(r.tIn)}</span></div></div>`;
    if (forms.length || B.date > todayISO() || (!B.tIn && B.date !== todayISO())) return '';
    if (!B.tIn) return `<div class="card tmcard"><button type="button" class="btn gold block" data-tm="bin">Arrived – start the clock</button></div>`;
    if (!B.tOut) return `<div class="card tmcard"><p style="margin:0 0 8px">On site since <b>${hm(B.tIn)}</b></p><button type="button" class="btn gold block" data-tm="bout">Finished – stop the clock</button></div>`;
    return `<div class="card tmcard"><div class="row sp"><b>Time on site</b><span>${long(mins(B))} (${hm(B.tIn)} to ${hm(B.tOut)})</span></div><button type="button" class="btn block" data-tm="bclear" style="margin-top:8px">Clear these times</button></div>`;
  }
  /* ---------- "Other job" from New: a job made on the spot with the clock already running ---------- */
  const running = () => bookings.filter(b => b.tIn && !b.tOut && Date.now() - b.tIn < 864e5 && !bkForms(b).filter(timed).length).sort((a, b) => b.tIn - a.tIn);
  /* what stopping the clock changes; a job started on the spot is finished too, and its length is the time it took */
  const stopPatch = b => { const now = Date.now(); return b.quick ? { tOut: now, status: 'done', mins: String(Math.max(15, Math.ceil((now - b.tIn) / 900000) * 15)) } : { tOut: now }; };
  const openJob = b => { ui.book = { ...b, types: [...(b.types || [])] }; ui.bookFrom = 'home'; ui.view = 'book'; render(); window.scrollTo(0, 0); };
  window.startOtherJob = function () {
    const busy = running().find(b => b.quick);
    if (busy) {
      if (!confirm('The timer is still running on another job. Stop it and start a new one?')) return;
      Object.assign(busy, stopPatch(busy), { updated: Date.now() });
    }
    const now = new Date(), b = newBook({});
    Object.assign(b, { date: todayISO(), time: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), mins: '60', types: ['other'], other: '', quick: true, updated: Date.now() }, on() ? { tIn: Date.now(), tOut: 0 } : {});
    bookings.push(b); saveBookings(); syncAll(); openJob(b);
    toast(on() ? 'Timer started' : 'Job added. Turn on Time my jobs in Settings to use the timer');
  };
  const runningHtml = () => running().map(b => `<div class="card tmcard" style="border-color:var(--gold)"><div class="row sp"><b>Timer running</b><b data-since="${b.tIn}">${long(Math.floor((Date.now() - b.tIn) / 60000))}</b></div>
    <p class="muted" style="margin:4px 0 10px">${esc([b.other || bkLabel(b), b.name].filter(Boolean).join(' · '))} · since ${hm(b.tIn)}</p>
    <div class="tmrow"><button type="button" class="btn gold" data-tm="stop" data-id="${b.id}">Stop the timer</button><button type="button" class="btn" data-tm="open" data-id="${b.id}">Open the job</button></div></div>`).join('');
  setInterval(() => document.querySelectorAll('[data-since]').forEach(e => { e.textContent = long(Math.floor((Date.now() - +e.dataset.since) / 60000)); }), 15000);

  const saved = () => bookings.find(x => x.id === ui.book.id);
  /* a job started on the spot is already in the calendar, so what is typed on it is kept without pressing Save */
  const keep = () => setTimeout(() => { if (ui.view !== 'book' || !ui.book || !ui.book.quick) return; const b = saved(); if (b) { Object.assign(b, ui.book, { types: [...ui.book.types], updated: Date.now() }); saveBookings(); syncAll(); } }, 0);
  ['input', 'change'].forEach(ev => window.addEventListener(ev, keep));
  window.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-act="bookOther"]')) keep(); });
  function setBooking(patch) {
    Object.assign(ui.book, patch);
    const b = saved(); if (b) { Object.assign(b, patch); b.updated = Date.now(); saveBookings(); syncAll(); }
  }

  const draw = render;
  render = function () {
    if (ui.view === 'form' && ui.rec) startIfDue(ui.rec);
    draw.apply(this, arguments);
    if (!on()) return;
    const v = document.querySelector('#view');
    if (ui.view === 'home') { const html = runningHtml(); if (html) v.insertAdjacentHTML('afterbegin', html); }
    if (ui.view === 'form' && ui.rec && timed(ui.rec) && (ui.step === 0 || ui.step === stepsOf(ui.rec).length - 1)) {
      const h = v.querySelector('.steptitle'); if (h) h.insertAdjacentHTML('afterend', formCard(ui.rec));
    }
    if (ui.view === 'book' && ui.book && saved()) {
      const html = bookCard(saved()), h = v.querySelector('h2');
      if (html && h) h.insertAdjacentHTML('beforebegin', html);
    }
  };
  const redraw = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  /* remember it was opened, so changing a time does not fold it shut */
  window.addEventListener('click', e => {
    const s = e.target.closest && e.target.closest('[data-tmfold]'); if (s) ui.tmOpen = s.parentNode.open ? '' : s.dataset.tmfold;
  });
  window.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-tm]'); if (!b) return;
    const a = b.dataset.tm, now = Date.now();
    if (a === 'bin') setBooking({ tIn: now, tOut: 0 });
    else if (a === 'bout') { setBooking(stopPatch({ ...saved(), ...ui.book })); keep(); }
    else if (a === 'open' || a === 'stop') {
      const x = bookings.find(z => z.id === b.dataset.id); if (!x) return;
      if (a === 'stop') {
        Object.assign(x, stopPatch(x), { updated: Date.now() }); saveBookings(); syncAll();
        toast('Timer stopped: ' + long(mins(x))); if (!x.quick) return redraw();
      }
      return openJob(x);
    }
    else if (a === 'bclear') setBooking({ tIn: 0, tOut: 0 });
    else {
      if (a === 'in') setTimes(ui.rec, { tIn: now, tOut: 0, tNo: false });
      if (a === 'out') setTimes(ui.rec, { tOut: now });
      if (a === 'clear') setTimes(ui.rec, { tIn: 0, tOut: 0, tNo: true });
      saveRecords(); syncAll();
    }
    redraw();
  });
  window.addEventListener('change', e => {
    const k = e.target && e.target.dataset && e.target.dataset.tmv; if (!k || !ui.rec) return;
    const t = e.target.value, ms = t ? at(localISO(new Date(ui.rec.tIn)), t) : 0;
    if (k === 'tIn' && !ms) return redraw();
    if (ms && (k === 'tOut' ? ms <= ui.rec.tIn : ui.rec.tOut && ms >= ui.rec.tOut)) { toast('The time you left must be after the time you arrived'); return redraw(); }
    setTimes(ui.rec, { [k]: ms }); saveRecords(); syncAll(); redraw();
  });

  /* appointments started from a booking keep the time you tapped Arrived */
  const start = bkStart;
  bkStart = function () {
    const b = ui.book && bookings.find(x => x.id === ui.book.id), tIn = b && b.tIn, tOut = b && b.tOut;
    start();
    if (on() && tIn && ui.view === 'form' && ui.rec && timed(ui.rec)) { setTimes(ui.rec, { tIn, tOut: tOut || 0 }); saveRecords(); redraw(); }
  };

  /* for the dashboard: finished visits after "from", up to and including "to" */
  window.timeStats = function (from, to) {
    const inside = d => !!d && d > from && d <= to, visits = new Map(), used = new Set();
    records.filter(r => timed(r) && inside(r.inspectionDate)).forEach(r => {
      const k = r.jobId || r.id, v = visits.get(k) || { forms: [] }; v.forms.push(r); visits.set(k, v);
    });
    const list = [];
    visits.forEach(v => {
      const r = v.forms.find(x => mins(x)), m = r ? mins(r) : 0;
      if (!m || m > 960) return;   // a clock left running all night is not a real visit
      const i = invForVisit(v.forms);
      v.forms.forEach(x => used.add(x.id));
      list.push({ go: 'rec', id: r.id, date: r.inspectionDate, name: (r.customer || {}).name, types: [...new Set(v.forms.map(typeOf))].sort((a, b) => ORDER[a] - ORDER[b]), m, inv: i && !used.has(i.id) ? (used.add(i.id), invTotals(i).total) : 0 });
    });
    bookings.filter(b => inside(b.date) && mins(b) && mins(b) <= 960 && !bkForms(b).length).forEach(b => list.push({ go: 'book', id: b.id, date: b.date, name: b.name, types: [], other: b.other || 'Other job', m: mins(b), inv: 0 }));
    const total = list.reduce((a, x) => a + x.m, 0), billed = list.filter(x => x.inv), billedMins = billed.reduce((a, x) => a + x.m, 0);
    return { list, total, visits: list.length, average: list.length ? Math.round(total / list.length) : null, perHour: billedMins ? r2(billed.reduce((a, x) => a + x.inv, 0) / (billedMins / 60)) : null };
  };
})();

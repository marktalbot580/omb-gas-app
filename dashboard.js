/* Business dashboard: how the business is doing. Worked out on the device from your jobs, invoices and quotes. */
(function () {
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const sum = a => r2(a.reduce((x, y) => x + y, 0));
  const whole = n => '£' + Math.round(n).toLocaleString('en-GB');
  let year = null, month = null, span = '30D', open = '', shown = 10, returnY = null;   // an opened list shows ten at a time, so a busy month stays short
  const SPANS = { '7D': [7, 'days'], '30D': [30, 'days'], '3M': [3, 'months'], '6M': [6, 'months'], '12M': [12, 'months'] };
  const back = (iso, n, unit) => {   // n days or months before a date
    if (unit === 'days') return addDays(iso, -n);
    const d = new Date(iso + 'T12:00:00'), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return d.toISOString().slice(0, 10);
  };
  const who = x => x.customerId || String((x.customer || {}).name || '').trim().toLowerCase();

  /* money received, dated: each part payment on its own day, and whatever is left on the day it was marked paid */
  function receipts() {
    const out = [];
    invoices.forEach(i => {
      const T = invTotals(i); let got = 0;
      (i.payments || []).forEach(p => { const a = Math.min(Math.max(numOf(p.a), 0), r2(T.total - got)); if (a > 0) { out.push({ date: p.date || i.date, a }); got = r2(got + a); } });
      if (i.paid && r2(T.total - got) > 0) out.push({ date: i.paidDate || i.date, a: r2(T.total - got) });
    });
    return out;
  }
  /* a "job" is one customer on one day, however many forms and invoices it produced */
  function jobsDone() {
    const m = new Map();
    const add = (x, date) => { const k = who(x); if (date && k) m.set(k + '|' + date, { k, date }); };
    records.filter(r => r.status === 'complete' && typeOf(r) !== 'quote').forEach(r => add(r, r.inspectionDate));
    invoices.forEach(i => add(i, i.date));
    return [...m.values()];
  }
  /* the numbers for one stretch of time: after "from", up to and including "to" */
  function period(from, to) {
    const inside = d => !!d && d > from && d <= to;
    const inv = invoices.filter(i => inside(i.date)), revenue = sum(inv.map(i => invTotals(i).total));
    const all = jobsDone(), jobs = all.filter(j => inside(j.date));
    const custs = [...new Set(jobs.map(j => j.k))];
    const back2 = custs.filter(k => { const first = jobs.filter(j => j.k === k).map(j => j.date).sort()[0]; return all.some(j => j.k === k && j.date < first); });
    const done = records.filter(r => r.status === 'complete' && typeOf(r) !== 'quote' && inside(r.inspectionDate));
    const quotes = records.filter(r => r.type === 'quote' && r.status === 'complete' && inside(r.inspectionDate));
    const qv = l => ({ n: l.length, list: l, v: sum(l.map(q => { try { return QUO.totals(q, settings).total; } catch (e) { return 0; } })) });
    const yes = quotes.filter(q => q.qStatus === 'accepted'), no = quotes.filter(q => q.qStatus === 'declined');
    const waits = invoices.filter(i => i.paid && inside(i.paidDate) && i.date).map(i => Math.max(0, Math.round((Date.parse(i.paidDate) - Date.parse(i.date)) / 864e5)));
    const cust = new Map();
    inv.forEach(i => { const n = String((i.customer || {}).name || '').trim() || 'No name', k = who(i) || n, c = cust.get(k) || { l: n, v: 0, k, invs: [], id: (customers.find(x => x.id === i.customerId) || customers.find(x => String(x.name).trim().toLowerCase() === n.toLowerCase()) || {}).id }; c.v = r2(c.v + invTotals(i).total); c.invs.push(i); cust.set(k, c); });
    const work = {};
    done.forEach(r => { const t = typeOf(r); work[t] = (work[t] || 0) + 1; });
    return {
      time: window.timeStats(from, to), done, work, revenue, received: sum(receipts().filter(x => inside(x.date)).map(x => x.a)),
      jobs: jobs.length, invoices: inv.length, average: inv.length ? r2(revenue / inv.length) : null,
      winRate: yes.length + no.length ? Math.round(yes.length / (yes.length + no.length) * 100) : null,
      returning: custs.length ? Math.round(back2.length / custs.length * 100) : null,
      daysToPay: waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length * 10) / 10 : null,
      quotes: { all: qv(quotes), yes: qv(yes), no: qv(no), wait: qv(quotes.filter(q => !q.qStatus && qSentDay(q))), unsent: qv(quotes.filter(q => !q.qStatus && !qSentDay(q))) },
      top: [...cust.values()].sort((a, b) => b.v - a.v).slice(0, 5).map(c => ({ ...c, forms: done.filter(r => (c.id && r.customerId === c.id) || String((r.customer || {}).name || '').trim().toLowerCase() === c.l.toLowerCase()) }))
    };
  }
  /* how many of each form were finished, e.g. gas safety checks and boiler services */
  const WORK = { gas: 'Gas safety checks', service: 'Boiler services', commission: 'Boiler commissioning', warning: 'Gas warning notices', legionella: 'Legionella risk assessments', aircon: 'Air conditioning', oil: 'Oil boiler services', oiltank: 'Oil tank checks' };
  const workName = t => WORK[t] || (OFORM.SPECS[t] ? OFORM.SPECS[t].short : FORM_SHORT[t] || t);
  const more = n => n <= shown ? '' : `<p class="small muted" style="margin:8px 0">Showing ${shown} of ${n}</p><button type="button" class="btn block" data-fg="more">Show ${Math.min(10, n - shown)} more</button>`;
  /* a line of a report: tap it to see what it is made of */
  const line = (key, cls, head, width, items) => {
    const inner = `<span class="row sp">${head}</span><span class="fgtrack"><i style="width:${width}%"></i></span>`;
    if (!items || !items.length) return `<div class="fgrow ${cls}">${inner}</div>`;
    return `<div class="fgrow ${cls}"><button type="button" class="fghead ${open === key ? 'on' : ''}" data-fg="open" data-k="${esc(key)}" aria-expanded="${open === key}">${inner}</button>${open === key ? `<div class="fglist">${items.slice(0, shown).join('')}${more(items.length)}</div>` : ''}</div>`;
  };
  const item = (go, id, name, sub, right) => `<button type="button" class="fgitem" data-fg="go" data-go="${go}" data-id="${esc(id)}"><span><b>${esc(name || 'No name')}</b><small>${esc(sub)}</small></span><span>${right || ''}</span></button>`;
  const who2 = x => (x.customer || {}).name;
  const newest = (a, b) => String(b.inspectionDate).localeCompare(String(a.inspectionDate));
  function workDone(F) {
    const rows = [...new Set([...Object.keys(F.now.work), ...Object.keys(F.was.work)])].map(t => ({ t, l: workName(t), n: F.now.work[t] || 0, was: F.was.work[t] || 0 })).sort((a, b) => b.n - a.n || b.was - a.was);
    const max = Math.max(...rows.map(x => x.n), 1);
    return rows.map(x => line('work-' + x.t, 'fgwork', `<span>${esc(x.l)}</span><span><b>${x.n}</b> <small class="muted">${x.was} before</small></span>`, x.n / max * 100,
      F.now.done.filter(r => typeOf(r) === x.t).sort(newest).map(r => item('rec', r.id, who2(r), [ukDate(r.inspectionDate), String(r.jobAddress || '').split('\n')[0]].filter(Boolean).join(' · '))))).join('');
  }
  /* average time for each kind of visit; a visit with two forms is listed as both together */
  function timeOnSite(F, words) {
    const T = F.now.time, W = F.was.time, g = new Map();
    if (!T.visits) return `<p class="small muted" style="margin:0">No timed jobs in the last ${words} yet.</p>`;
    T.list.forEach(x => { const l = x.types.length ? x.types.map(workName).join(' + ') : x.other, c = g.get(l) || { l, n: 0, m: 0, list: [] }; c.n++; c.m += x.m; c.list.push(x); g.set(l, c); });
    const rows = [...g.values()].map(c => ({ ...c, avg: Math.round(c.m / c.n) })).sort((a, b) => b.n - a.n), max = Math.max(...rows.map(x => x.avg), 1);
    return `<div class="fgtiles" style="margin-bottom:10px">
        ${tile('Average visit', longTime(T.average), change(T.average, W.average, longTime, true))}
        ${tile('Total time on site', longTime(T.total), `<span class="small muted">${T.visits} timed job${T.visits === 1 ? '' : 's'}</span>`)}
        ${tile('Invoiced per hour on site', or(T.perHour, whole), change(T.perHour, W.perHour, whole))}
      </div><div class="card">${rows.map(x => line('time-' + x.l, 'fgtime', `<span>${esc(x.l)} <small class="muted">(${x.n})</small></span><b>${longTime(x.avg)}</b>`, x.avg / max * 100,
        x.list.sort((a, b) => b.date.localeCompare(a.date)).map(j => item(j.go, j.id, j.name, ukDate(j.date), longTime(j.m))))).join('')}</div>`;
  }
  function figures(key) {
    const [n, unit] = SPANS[key], today = todayISO(), from = back(today, n, unit), before = back(from, n, unit);
    const open = invoices.map(i => ({ i, b: invTotals(i).balance })).filter(x => x.b > 0);
    const late = x => x.i.due && x.i.due < today ? daysLate(x.i) : 0;
    const ages = [['Not due yet', x => late(x) === 0], ['1 to 30 days late', x => late(x) >= 1 && late(x) <= 30], ['31 to 60 days late', x => late(x) > 30 && late(x) <= 60], ['Over 60 days late', x => late(x) > 60]]
      .map(([l, f]) => { const m = open.filter(f); return { l, v: sum(m.map(x => x.b)), n: m.length, list: m.sort((a, b) => late(b) - late(a) || b.b - a.b).map(x => ({ ...x, late: late(x) })) }; });
    return { now: period(from, today), was: period(before, from), owed: sum(open.map(x => x.b)), overdue: sum(ages.slice(1).map(a => a.v)), ages };
  }
  /* month by month for one year and the year before, for the graph */
  function months(y) {
    const prev = String(+y - 1);
    const byMonth = yy => MON.map((m, k) => { const p = yy + '-' + String(k + 1).padStart(2, '0'); return sum(invoices.filter(i => (i.date || '').startsWith(p)).map(i => invTotals(i).total)); });
    return { y, prev, now: byMonth(y), was: byMonth(prev) };
  }
  window.figuresFor = figures;

  /* the small line under a figure: an arrow, and what it was in the period before. lower = a fall is good news */
  function change(now, was, show, lower) {
    if (now === null || was === null || (!was && !lower)) return '<span class="small muted">Nothing to compare with yet</span>';
    const up = now > was, same = now === was, good = lower ? !up : up;
    return `${same ? '' : `<span style="color:var(${good ? '--ok' : '--bad'});font-weight:700">${up ? '▲' : '▼'}</span> `}<span class="small muted">${show(was)} before</span>`;
  }
  const tile = (label, value, foot) => `<div class="card fgtile"><div class="small muted">${label}</div><div class="fgbig">${value}</div><div>${foot}</div></div>`;
  const or = (v, show) => v === null ? '–' : show(v);
  const bars = (list, note, key, items) => { const max = Math.max(...list.map(x => x.v), 1); return list.map((x, n) => line(key + '-' + n, 'fgmoney', `<span>${esc(x.l)}${note ? note(x) : ''}</span><b>${money(x.v)}</b>`, x.v > 0 ? Math.max(x.v / max * 100, 2) : 0, items && items(x))).join(''); };
  const owing = a => a.list.map(x => item('inv', x.i.id, who2(x.i), x.late ? x.late + (x.late === 1 ? ' day late' : ' days late') : x.i.due ? 'Due ' + ukDate(x.i.due) : '', money(x.b)));
  const quoted = s => s.list.slice().sort(newest).map(r => { let v = 0; try { v = QUO.totals(r, settings).total; } catch (e) { } return item('rec', r.id, who2(r), ukDate(r.inspectionDate), money(v)); });
  /* a top client opens to their jobs and invoices in the chosen period, with their card one tap further */
  const clients = list => { const max = Math.max(...list.map(x => x.v), 1); return list.map(x => {
    const jobs = [...x.forms.map(r => ({ d: r.inspectionDate, h: item('rec', r.id, formName(r), [ukDate(r.inspectionDate), String(r.jobAddress || '').split('\n')[0]].filter(Boolean).join(' · ')) })),
      ...x.invs.map(i => ({ d: i.date, h: item('inv', i.id, 'Invoice ' + (i.number || ''), ukDate(i.date) + (i.paid ? ' · Paid' : ' · Not paid'), money(invTotals(i).total)) }))].sort((a, b) => String(b.d).localeCompare(String(a.d))).map(j => j.h);
    if (x.id) jobs.unshift(item('cust', x.id, 'Open customer card', x.l));
    return line('client-' + x.k, 'fgclient', `<span>${esc(x.l)}</span><b>${money(x.v)}</b>`, x.v / max * 100, jobs); }).join(''); };

  function chart(F) {
    const max = Math.max(...F.now, ...F.was, 1);
    const step = (() => { const raw = max / 3, p = Math.pow(10, Math.floor(Math.log10(raw))); return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw); })();
    const top = Math.max(step, Math.ceil(max / step) * step), lines = []; for (let v = 0; v <= top + 0.001; v += step) lines.push(v);
    const h = v => v > 0 ? Math.max(v / top * 100, 1.5) : 0;
    const k = month == null ? (F.y === todayISO().slice(0, 4) ? +todayISO().slice(5, 7) - 1 : 11) : month;
    return `<div class="fgkey"><span><i class="now"></i>${F.y}</span><span><i class="was"></i>${F.prev}</span></div>
      <div class="fgchart"><div class="fgaxis">${lines.map(v => `<span style="bottom:${v / top * 100}%">${v >= 1000 ? '£' + +(v / 1000).toFixed(1) + 'k' : '£' + v}</span>`).join('')}</div>
      <div class="fgplot">${lines.map(v => `<hr style="bottom:${v / top * 100}%">`).join('')}
        ${MON.map((m, n) => `<button type="button" class="fgmonth ${n === k ? 'on' : ''}" data-fg="month" data-m="${n}" title="${m}: ${F.y} ${money(F.now[n])}, ${F.prev} ${money(F.was[n])}" aria-label="${m}: ${F.y} ${money(F.now[n])}, ${F.prev} ${money(F.was[n])}"><i class="was" style="height:${h(F.was[n])}%"></i><i class="now" style="height:${h(F.now[n])}%"></i><span>${m[0]}<em>${m.slice(1)}</em></span></button>`).join('')}
      </div></div>
      <div class="fgpick" id="fgPick"><b>${MON[k]}</b><span>${F.y}: <b>${money(F.now[k])}</b></span><span>${F.prev}: <b>${money(F.was[k])}</b></span></div>
      <details class="fgtable"><summary>Show as a table</summary><table><tr><th>Month</th><th>${F.y}</th><th>${F.prev}</th></tr>${MON.map((m, n) => `<tr><td>${m}</td><td>${money(F.now[n])}</td><td>${money(F.was[n])}</td></tr>`).join('')}</table></details>`;
  }

  /* finished jobs with no invoice yet (last 90 days, as on the Invoices tab) and jobs marked Invoice not required in the chosen period */
  function invGapsHtml(words) {
    if (typeof invGaps !== 'function') return '';
    const [n, unit] = SPANS[span], none = invGaps(false), nr = invGaps(true, back(todayISO(), n, unit)), max = Math.max(none.length, nr.length, 1);
    const jobs = k => k + (k === 1 ? ' job' : ' jobs');
    const its = l => l.map(x => item('rec', x.id, x.name, [x.what, ukDate(x.day)].filter(Boolean).join(' · '), x.made ? 'Not sent' : ''));
    return `<h2>Jobs with no invoice</h2><div class="card">
      ${line('gap-none', 'fgmoney', `<span>No invoice yet <small class="muted">(last ${TOINV_DAYS} days)</small></span><b>${jobs(none.length)}</b>`, none.length / max * 100, its(none))}
      ${line('gap-nr', 'fgmoney', `<span>Invoice not required <small class="muted">(last ${esc(words)})</small></span><b>${jobs(nr.length)}</b>`, nr.length / max * 100, its(nr))}
      ${none.length ? `<button type="button" class="btn block" style="margin-top:8px" data-act="toInvView">Invoice these jobs</button>` : ''}</div>`;
  }
  function renderDash(v) {
    const thisY = todayISO().slice(0, 4);
    const years = [...new Set([thisY, ...invoices.map(i => (i.date || '').slice(0, 4)).filter(Boolean)])].sort().reverse();
    if (!year || !years.includes(year)) year = thisY;
    const F = figures(span), N = F.now, W = F.was, q = N.quotes, decided = q.yes.n + q.no.n;
    const words = { '7D': '7 days', '30D': '30 days', '3M': '3 months', '6M': '6 months', '12M': '12 months' }[span];
    const pct = x => x + '%', days = x => x + (x === 1 ? ' day' : ' days');
    v.innerHTML = `<h1>Money</h1>${invTabs()}
      <div class="seg fgspan">${Object.keys(SPANS).map(k => `<button type="button" class="${k === span ? 'on' : ''}" data-fg="span" data-s="${k}">${k}</button>`).join('')}</div>
      <p class="small muted" style="margin:0 0 8px">Last ${words} compared with the ${words} before. Amounts include VAT. Tap a line in a report to see who is in it.</p>
      <div class="fgtiles">
        ${tile('Revenue (invoiced)', whole(N.revenue), change(N.revenue, W.revenue, whole))}
        ${tile('Money received', whole(N.received), change(N.received, W.received, whole))}
        ${tile('Jobs completed', N.jobs, change(N.jobs, W.jobs, String))}
        ${tile('Average invoice', or(N.average, whole), change(N.average, W.average, whole))}
        ${tile('Quote win rate', or(N.winRate, pct), change(N.winRate, W.winRate, pct))}
        ${tile('Returning customers', or(N.returning, pct), change(N.returning, W.returning, pct))}
        ${tile('Days to get paid', or(N.daysToPay, String), change(N.daysToPay, W.daysToPay, days, true))}
        ${tile('Waiting to be paid now', whole(F.owed), `<span class="small ${F.overdue ? '' : 'muted'}" ${F.overdue ? 'style="color:var(--bad);font-weight:700"' : ''}>${F.overdue ? whole(F.overdue) + ' overdue' : 'Nothing overdue'}</span>`)}
      </div>
      ${invGapsHtml(words)}
      <h2>Work done, last ${words}</h2><div class="card">${workDone(F) || `<p class="small muted" style="margin:0">No finished forms in the last ${words}.</p>`}</div>
      ${settings.timeTrack === 'off' ? '' : `<h2>Time on site, last ${words}</h2>${timeOnSite(F, words)}`}
      <h2>Invoiced each month</h2>
      ${years.length > 1 ? `<div class="chips">${years.map(y => `<button type="button" class="chip ${y === year ? 'on' : ''}" data-fg="year" data-y="${y}">${y}</button>`).join('')}</div>` : ''}
      <div class="card">${chart(months(year))}</div>
      <div class="fgcols">
        <div><h2>Who owes you, and how late</h2><div class="card">${F.owed ? bars(F.ages, a => a.n ? ` <small class="muted">(${a.n})</small>` : '', 'age', owing) : '<p class="small muted" style="margin:0">Nothing is waiting to be paid.</p>'}</div></div>
        <div><h2>Quotes, last ${words}</h2><div class="card">${q.all.n ? `${bars([{ l: 'Accepted', v: q.yes.v, n: q.yes.n, list: q.yes.list }, { l: 'Waiting for an answer', v: q.wait.v, n: q.wait.n, list: q.wait.list }, { l: 'Not sent yet', v: q.unsent.v, n: q.unsent.n, list: q.unsent.list }, { l: 'Declined', v: q.no.v, n: q.no.n, list: q.no.list }], x => ` <small class="muted">(${x.n})</small>`, 'quo', quoted)}
          <p class="small muted" style="margin:8px 0 0">${decided ? `You won ${q.yes.n} of the ${decided} answered.` : 'Mark quotes accepted or declined to see how many you win.'}</p>` : `<p class="small muted" style="margin:0">No finished quotes in the last ${words}.</p>`}</div></div>
      </div>
      <h2>Top clients, last ${words}</h2><div class="card">${N.top.length ? clients(N.top) : `<p class="small muted" style="margin:0">No invoices in the last ${words}.</p>`}</div>
      <details class="fgtable"><summary>What do these figures mean?</summary>
        <p class="small muted">A job is one customer on one day. Work done counts finished forms, so a gas check and a service on the same visit count once each. Quote win rate is accepted quotes out of those accepted or declined. Returning customers had a job with you before this period. Days to get paid runs from the invoice date to the day it was marked paid. Invoiced per hour uses only timed jobs that have an invoice, and does not include travel. Profit is not shown, because the app does not record your costs.</p></details>`;
  }
  /* leaving the customer's card for anywhere else forgets that it was opened from here */
  const draw = render;
  render = function () { if (!['custEdit', 'form', 'book', 'dash'].includes(ui.view)) ui.custFrom = null; draw.apply(this, arguments); };
  window.renderDash = v => { renderDash(v); if (returnY !== null) { const y = returnY; returnY = null; setTimeout(() => window.scrollTo(0, y), 0); } };
  function go(kind, id) {
    const y = window.scrollY;
    if (kind === 'inv') { const i = invoices.find(x => x.id === id); if (!i) return; returnY = y; invGo(i, 'dash'); }
    else if (kind === 'cust') { const c = customers.find(x => x.id === id); if (!c) return; returnY = y; ui.custFrom = 'dash'; ui.cTab = 'cust'; ui.cust = JSON.parse(JSON.stringify(c)); ui.view = 'custEdit'; render(); }
    else if (kind === 'book') { const b = bookings.find(x => x.id === id); if (!b) return; returnY = y; ui.book = { ...b, types: [...(b.types || [])] }; ui.bookFrom = 'dash'; ui.view = 'book'; render(); }
    else {
      const r = records.find(x => x.id === id); if (!r) return; returnY = y;
      const m = mates(r); ui.formFrom = { view: 'dash' }; ui.job = m.length > 1 ? m.map(x => x.id) : null; ui.rec = r; ui.step = stepsOf(r).length - 1; ui.appTab = 0; ui.showErr = false; ui.pdfs = {}; ui.view = 'form'; render();
      if (typeOf(r) === 'quote' && m.every(x => x.status === 'complete') && !reviewIssues(m).length) makePdf(true);   // straight to its send screen, the same as from the Quotes tab
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-fg]'); if (!b) return;
    if (b.dataset.fg === 'go') return go(b.dataset.go, b.dataset.id);
    if (b.dataset.fg === 'more') { shown += 10; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
    if (b.dataset.fg === 'open') { open = open === b.dataset.k ? '' : b.dataset.k; shown = 10; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
    if (b.dataset.fg === 'span') span = b.dataset.s; else if (b.dataset.fg === 'year') { year = b.dataset.y; month = null; } else month = +b.dataset.m;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  });
})();

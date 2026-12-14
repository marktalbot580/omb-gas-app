/* The diary: working days and hours, bank holidays, time off, and jobs that run over more than one day.
   Everything lives in settings (so it syncs and backs up with them) or on the appointments themselves. */

const WD_NAMES = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const workDays = () => (Array.isArray(settings.workDays) && settings.workDays.length ? settings.workDays : [1, 2, 3, 4, 5]);
const bhRegion = () => settings.bhRegion || 'ew';
const isoDay = iso => new Date(iso + 'T12:00:00').getDay();

/* ---------- bank holidays, worked out by rule (checked against GOV.UK for 2026 to 2028 in the tests) ---------- */
const BH_ONE_OFF = { sc: { '2026-06-15': 'World Cup bank holiday' } };
const bhCache = {};
function bankHols(year, region) {
  const key = year + region; if (bhCache[key]) return bhCache[key];
  const out = {}, iso = (m, d) => new Date(Date.UTC(year, m - 1, d)).toISOString().slice(0, 10), dow = s => new Date(s + 'T12:00:00Z').getUTCDay();
  const next = s => new Date(Date.parse(s + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  const add = (s, name) => { while (dow(s) === 0 || dow(s) === 6 || out[s]) s = next(s); out[s] = name; };   // a weekend date moves to the next free weekday
  const monday = (m, last) => { if (last) { const end = new Date(Date.UTC(year, m, 0)); return iso(m, end.getUTCDate() - ((end.getUTCDay() + 6) % 7)); } return iso(m, 1 + (8 - dow(iso(m, 1))) % 7); };
  /* Easter Sunday */
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = Date.UTC(year, mo - 1, da), shift = n => new Date(easter + n * 864e5).toISOString().slice(0, 10);
  add(iso(1, 1), 'New Year’s Day');
  if (region === 'sc') add(iso(1, 2), '2nd January');
  if (region === 'ni') add(iso(3, 17), 'St Patrick’s Day');
  out[shift(-2)] = 'Good Friday';
  if (region !== 'sc') out[shift(1)] = 'Easter Monday';
  out[monday(5)] = 'Early May bank holiday';
  out[monday(5, true)] = 'Spring bank holiday';
  if (region === 'ni') add(iso(7, 12), 'Battle of the Boyne');
  out[monday(8, region !== 'sc')] = 'Summer bank holiday';
  if (region === 'sc') add(iso(11, 30), 'St Andrew’s Day');
  add(iso(12, 25), 'Christmas Day');
  add(iso(12, 26), 'Boxing Day');
  Object.entries(BH_ONE_OFF[region] || {}).forEach(([d, n]) => { if (d.startsWith(String(year))) out[d] = n; });
  return (bhCache[key] = out);
}
const bhOn = iso => (bhRegion() === 'off' || !/^\d{4}-/.test(iso || '') ? '' : bankHols(+iso.slice(0, 4), bhRegion())[iso] || '');

/* ---------- time off ---------- */
const timeOffList = () => (Array.isArray(settings.timeOff) ? settings.timeOff : []);
const offOn = iso => timeOffList().filter(t => iso >= t.from && iso <= (t.to || t.from));
const offName = t => (String(t.note || '').trim() || 'Time off') + (t.half === 'am' ? ' (morning)' : t.half === 'pm' ? ' (afternoon)' : '');
const offFullDay = iso => offOn(iso).some(t => !t.half);
/* a day jobs are normally booked on: a working day, not a bank holiday (unless you work them) and not a full day off */
const isWorkDay = iso => workDays().includes(isoDay(iso)) && !(bhOn(iso) && settings.bhWork !== 'yes') && !offFullDay(iso);
/* n dates for a job starting on `start`: the start itself, then the working days after it */
function jobDates(start, n) {
  const out = [start]; let d = start;
  for (let guard = 0; out.length < n && guard < 400; guard++) { d = addDays(d, 1); if (isWorkDay(d)) out.push(d); }
  return out;
}
/* a short label for a calendar day: time off, bank holiday, or nothing */
const dayNote = iso => [...offOn(iso).map(offName), bhOn(iso)].filter(Boolean).join(' · ');
const dayNoteHtml = iso => { const n = dayNote(iso); return n ? `<span class="daynote ${offOn(iso).length ? 'off' : 'bh'}">${esc(n)}</span>` : ''; };

/* why booking this appointment would be unusual; '' when there is nothing to say */
function diaryWhy(B) {
  const d = B.date; if (!d) return '';
  const s = toMin(B.time || '09:00'), e = s + (+B.mins || 60), why = [];
  const off = offOn(d).filter(t => !t.half || (t.half === 'am' ? s < 720 : e > 720));
  if (off.length) why.push('You have ' + offName(off[0]) + ' on ' + dayShort(d) + '.');
  if (bhOn(d) && settings.bhWork !== 'yes') why.push(dayShort(d) + ' is a bank holiday (' + bhOn(d) + ').');
  else if (!workDays().includes(isoDay(d))) why.push(dayShort(d) + ' is not one of your working days.');
  if (settings.dayEnd && B.mins !== '480' && (s < toMin(settings.dayStart || '09:00') || e > toMin(settings.dayEnd))) why.push('That is outside your working hours (' + (settings.dayStart || '09:00') + ' to ' + settings.dayEnd + ').');
  return why.join(' ');
}
/* half days off block that half when the app picks a time for you */
const offBlocks = iso => offOn(iso).filter(t => t.half).map(t => (t.half === 'am' ? { time: '00:00', mins: 720 } : { time: '12:00', mins: 720 }));

/* ---------- jobs over more than one day: one appointment a day, tied together ---------- */
const seriesOf = b => (b && b.series ? bookings.filter(x => x.series === b.series).sort((p, q) => p.date.localeCompare(q.date) || String(p.id).localeCompare(String(q.id))) : []);
const seriesTag = b => (b.series && b.dayOf > 1 ? ' · Day ' + b.dayNo + ' of ' + b.dayOf : '');
const SERIES_SHARED = ['types', 'other', 'customerId', 'name', 'phone', 'email', 'address', 'notes', 'invId', 'fromQuote', 'recIds'];
function renumber(series) {
  const list = bookings.filter(x => x.series === series).sort((p, q) => p.date.localeCompare(q.date));
  list.forEach((x, i) => {
    if (list.length < 2) { delete x.series; delete x.dayNo; delete x.dayOf; } else { x.dayNo = i + 1; x.dayOf = list.length; }
    x.updated = Date.now();
  });
}
/* one day of a longer job has moved to another date: offer to move the days after it to follow on */
function moveRest(b, before) {
  if (!b.series || !before || before.date === b.date) return;
  const later = seriesOf(b).filter(x => x.id !== b.id && x.status !== 'done' && (x.dayNo || 0) > (before.dayNo || 0));
  if (later.length && confirm('This is day ' + before.dayNo + ' of a ' + before.dayOf + ' day job. Move the ' + (later.length === 1 ? 'day' : later.length + ' days') + ' after it too?')) {
    const dates = jobDates(b.date, later.length + 1).slice(1);
    later.forEach((x, i) => { Object.assign(x, { date: dates[i], etaAt: 0, remindedAt: 0, updated: Date.now() }); });
  }
  renumber(b.series);
}

/* ---------- the Time off sheet ---------- */
const offRange = t => (t.to && t.to !== t.from ? dayShort(t.from) + ' to ' + dayShort(t.to) : dayShort(t.from));
const offUpcoming = () => timeOffList().filter(t => (t.to || t.from) >= localISO()).sort((a, b) => a.from.localeCompare(b.from));
const offRows = () => offUpcoming().map(t => `<div class="row sp offrow"><span><b>${esc(offRange(t))}</b><br><span class="muted small">${esc(offName(t))}</span></span><button type="button" class="btn ghost" data-act="offDel" data-id="${t.id}" style="min-height:40px;padding:6px 14px">Remove</button></div>`).join('');
function offSheet() {
  const old = document.getElementById('offSheet'); if (old) old.remove();
  const D = ui.off || (ui.off = { from: '', to: '', half: '', note: '' });
  const d = document.createElement('div'); d.id = 'offSheet'; d.className = 'sheetbg';
  d.innerHTML = `<div class="sheet" role="dialog" aria-label="Time off"><div class="grab"></div><h2>Time off</h2>
    <label class="f"><span>First day off</span>${dateInp('data-off="from"', D.from)}</label>
    <label class="f"><span>Last day off (leave blank for one day)</span>${dateInp('data-off="to"', D.to)}</label>
    <div class="f"><span>How much</span><div class="seg">${[['', 'All day'], ['am', 'Morning'], ['pm', 'Afternoon']].map(([k, l]) => `<button type="button" data-act="offHalf" data-h="${k}" class="${D.half === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <label class="f"><span>What for (optional)</span><input data-off="note" value="${esc(D.note)}" placeholder="Holiday" autocomplete="off"></label>
    <button type="button" class="btn gold block" data-act="offAdd">Add time off</button>
    ${offUpcoming().length ? '<h2>Booked off</h2>' + offRows() : ''}
    <div style="height:10px"></div><button type="button" class="btn block" data-act="offClose">Done</button></div>`;
  document.body.appendChild(d);
}
function offAdd() {
  if (typeof CLOUD !== 'undefined' && CLOUD.locked()) { lockedMsg(); return; }
  const D = ui.off || {}; if (!D.from) { toast('Choose the first day off'); return; }
  const to = D.to && D.to > D.from ? D.to : D.from;
  if (D.to && D.to < D.from) { toast('The last day is before the first day'); return; }
  if (D.half && to !== D.from) { toast('A morning or afternoon off is for a single day'); return; }
  const t = { id: uid(), from: D.from, to, half: D.half || '', note: String(D.note || '').trim() || 'Holiday' };
  const hit = bookings.filter(b => b.status !== 'done' && b.date >= t.from && b.date <= t.to && (!t.half || (t.half === 'am' ? toMin(b.time) < 720 : toMin(b.time) + (+b.mins || 60) > 720)))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (hit.length && !confirm('You already have ' + (hit.length === 1 ? 'an appointment' : hit.length + ' appointments') + ' in that time off: '
    + hit.slice(0, 4).map(b => (b.name || 'No name') + ' on ' + dayShort(b.date)).join(', ') + (hit.length > 4 ? ' and more' : '') + '. Add the time off anyway? They stay in the calendar until you move them.')) return;
  settings.timeOff = [...timeOffList().filter(x => (x.to || x.from) >= addDays(localISO(), -400)), t]; saveSettings(); if (typeof syncAll === 'function') syncAll();
  ui.off = null; toast('Time off added'); offRefresh();
}
function offRefresh() {
  const open = !!document.getElementById('offSheet');
  const y = window.scrollY; render(); window.scrollTo(0, y); if (open) offSheet();
}

/* ---------- Settings, Calendar: working days and time off ---------- */
function diarySettingsHtml() {
  const next = bhRegion() === 'off' ? '' : (() => { const t = localISO(), y = +t.slice(0, 4), all = Object.entries({ ...bankHols(y, bhRegion()), ...bankHols(y + 1, bhRegion()) }).sort(); const n = all.find(([d]) => d >= t); return n ? 'Next one: ' + dayShort(n[0]) + ', ' + n[1] + '.' : ''; })();
  return `<h2>Working days and hours</h2>
    <div class="card">
      <div class="f"><span>Which days do you work?</span><div class="wdays">${WD_NAMES.map(([n, l]) => `<button type="button" data-act="wdTog" data-d="${n}" class="${workDays().includes(n) ? 'on' : ''}" aria-pressed="${workDays().includes(n)}">${l}</button>`).join('')}</div></div>
      <div class="row"><label class="f grow"><span>Day starts at</span><input data-s="dayStart" type="time" value="${esc(settings.dayStart || '09:00')}"></label>
      <label class="f grow"><span>Day finishes at</span><input data-s="dayEnd" type="time" value="${esc(settings.dayEnd || '')}"></label></div>
      <p class="small muted" style="margin:-6px 0 12px">Plan my day gives the first job the start time. Set a finish time and you are asked before booking outside your hours.</p>
      <label class="f"><span>Bank holidays for</span><select data-s="bhRegion">${[['ew', 'England and Wales'], ['sc', 'Scotland'], ['ni', 'Northern Ireland'], ['off', 'Don’t show them']].map(([k, l]) => `<option value="${k}" ${bhRegion() === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f" style="margin-bottom:0"><span>Do you work bank holidays?</span><select data-s="bhWork"><option value="no" ${settings.bhWork === 'yes' ? '' : 'selected'}>No</option><option value="yes" ${settings.bhWork === 'yes' ? 'selected' : ''}>Yes</option></select><small>${esc(next)}</small></label>
    </div>
    <h2>Time off</h2>
    <div class="card">
      ${offUpcoming().length ? offRows() : '<p class="small muted" style="margin-top:0">Nothing booked off. Holidays and days off show on the calendar, and you are asked before booking over them.</p>'}
      <button type="button" class="btn block" data-act="offOpen">Add time off</button>
    </div>`;
}

document.addEventListener('click', e => {
  if (e.target.id === 'offSheet') { e.target.remove(); ui.off = null; return; }   // a tap outside the sheet closes it
  const b = e.target.closest && e.target.closest('[data-act^="off"], [data-act="wdTog"]'); if (!b) return;
  const act = b.dataset.act;
  if (!['offOpen', 'offClose', 'offHalf', 'offAdd', 'offDel', 'wdTog'].includes(act)) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (act === 'offOpen') { ui.off = null; offSheet(); }
  else if (act === 'offClose') { document.getElementById('offSheet').remove(); ui.off = null; }
  else if (act === 'offHalf') { ui.off.half = b.dataset.h; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
  else if (act === 'offAdd') offAdd();
  else if (act === 'offDel') { if (confirm('Remove this time off?')) { settings.timeOff = timeOffList().filter(x => x.id !== b.dataset.id); saveSettings(); if (typeof syncAll === 'function') syncAll(); offRefresh(); } }
  else {
    const n = +b.dataset.d, l = workDays().slice(), i = l.indexOf(n);
    if (i >= 0) { if (l.length === 1) { toast('Keep at least one working day'); return; } l.splice(i, 1); } else l.push(n);
    settings.workDays = l; saveSettings(); if (typeof syncAll === 'function') syncAll(); offRefresh();
  }
}, true);
['input', 'change'].forEach(ev => document.addEventListener(ev, e => {
  const t = e.target, k = t && t.dataset && t.dataset.off; if (!k || !ui.off) return;
  ui.off[k] = t.value;
}));

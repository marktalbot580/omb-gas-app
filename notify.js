/* After-job to-dos: telling Gas Safe about notifiable work, and registering a new boiler's warranty.
   The app cannot send either itself (Gas Safe and the boiler makers have no link for apps), so on the Review step the
   engineer says whether the job needs it. It then waits on the Today screen, with the details ready to copy, until
   they tick it done. Whether a job is notifiable is the engineer's decision: Gas Safe's website is the final word.
   Loaded by store.js after today.js; uses app.js globals (records, settings, persistRec, render, ukDate ...) when called. */
'use strict';
const GS_TYPES = ['commission', 'jobsheet', 'unvented', 'cleanse'];   // forms that can cover notifiable work
const GS_URL = 'https://www.gassaferegister.co.uk/';
const GS_DAYS = 30;
const gsAsk = r => !!r && doesGas() && GS_TYPES.includes(typeOf(r));
const wtyAsk = r => !!r && (typeOf(r) === 'commission' || (typeOf(r) === 'cleanse' && !!r.comElsewhere));   // the warranty question moves to the cleanse record when the commissioning is done elsewhere
const gsDue = r => addDays(r.inspectionDate || todayISO(), GS_DAYS);
const gsLeft = r => Math.round((Date.parse(gsDue(r)) - Date.parse(todayISO())) / 864e5);
/* finished forms still waiting for the Gas Safe notification or the warranty registration */
function afterTodo() {
  const out = [];
  records.forEach(r => {
    if (r.status !== 'complete') return;
    if (gsAsk(r) && r.gsNotify === 'Yes' && !r.gsDone) out.push({ r, k: 'gs', due: gsDue(r), left: gsLeft(r) });
    if (wtyAsk(r) && r.wtyReg === 'Yes' && !r.wtyDone) out.push({ r, k: 'wty', due: '', left: null });
  });
  return out.sort((a, b) => (a.left ?? 999) - (b.left ?? 999));
}
const afterWhat = x => (x.k === 'gs' ? 'Notify Gas Safe' : 'Register the boiler warranty');
const afterWhen = x => (x.k !== 'gs' ? '' : x.left < 0 ? -x.left + ' day' + (x.left === -1 ? '' : 's') + ' late' : x.left === 0 ? 'due today' : 'by ' + ukDate(x.due));
/* the boiler or appliance on the form, as far as the form knows it */
function afterAppliance(r) {
  if (typeOf(r) === 'commission') return { make: COM.makeText(r) || '', model: r.model || '', gc: r.gc || '', serial: r.serial || '' };
  if (OFORM.of(r)) { const f = r.f || {}; return { make: OFORM.val(r, 'make') || '', model: f.model || f.boiler || '', gc: f.gc || '', serial: f.serial || '' }; }
  return { make: '', model: '', gc: '', serial: '' };
}
function afterCopyText(r) {
  const a = afterAppliance(r);
  return [
    'Customer: ' + ((r.customer || {}).name || ''),
    'Address: ' + addrLine(r.jobAddress || ''),
    'Date of work: ' + ukDate(r.inspectionDate),
    'Work: ' + formName(r) + (r.ref ? ' (' + r.ref + ')' : ''),
    a.make || a.model ? 'Appliance: ' + [a.make, a.model].filter(Boolean).join(' ') : '',
    a.gc ? 'GC number: ' + a.gc : '', a.serial ? 'Serial number: ' + a.serial : ''
  ].filter(Boolean).join('\n');
}
/* ---- the card on the Review step ---- */
function afterCards(m) {
  const gsFirst = m.find(gsAsk);   // one visit is one notification: asked on the first form that can cover it (the commissioning checklist on an installation)
  return m.filter(r => (gsAsk(r) && r === gsFirst) || wtyAsk(r)).map(r => {
    const seg = (act, cur) => `<div class="seg">${['Yes', 'No'].map(v => `<button type="button" class="${cur === v ? 'on' : ''}" data-act="${act}" data-id="${r.id}" data-v="${v}">${v}</button>`).join('')}</div>`;
    let h = '';
    if (gsAsk(r) && r === gsFirst) {
      h += `<div class="f"><span>Does this work need notifying to Gas Safe?</span>${seg('gsSet', r.gsNotify)}</div>
        <p class="small muted" style="margin:-6px 0 12px">For example a new or replacement boiler. Notify within ${GS_DAYS} days of finishing. Gas Safe’s website says which jobs count.</p>`;
      if (r.gsNotify === 'Yes') h += r.gsDone ? `<p class="small" style="color:var(--ok);font-weight:700;margin:0 0 12px">✓ Notified on ${esc(ukDate(r.gsDone))}</p>`
        : `<p class="small" style="margin:0 0 8px"><b>Notify by ${esc(ukDate(gsDue(r)))}.</b> It waits on your Today screen until you tick it done.</p>
          <div class="row" style="gap:8px;margin-bottom:8px"><button type="button" class="btn grow" data-act="gsCopy" data-id="${r.id}">Copy the details</button><a class="btn grow" style="text-align:center;text-decoration:none" href="${GS_URL}" target="_blank" rel="noopener">Open Gas Safe</a></div>
          <button type="button" class="btn gold block" data-act="gsDone" data-id="${r.id}" style="margin-bottom:12px">Done – I have notified it</button>`;
    }
    if (wtyAsk(r)) {
      h += `<div class="f"><span>Does the boiler warranty need registering?</span>${seg('wtySet', r.wtyReg)}</div>`;
      if (r.wtyReg === 'Yes') h += r.wtyDone ? `<p class="small" style="color:var(--ok);font-weight:700;margin:0">✓ Registered on ${esc(ukDate(r.wtyDone))}</p>`
        : `<p class="small muted" style="margin:-6px 0 8px">Check the maker’s instructions for how and when to register. It waits on your Today screen until you tick it done.</p>
          <button type="button" class="btn gold block" data-act="wtyDone" data-id="${r.id}">Done – warranty registered</button>`;
    }
    return `<div class="card"><div class="t" style="font-weight:700;margin-bottom:8px">After the job${m.length > 1 ? ' · ' + esc(FORM_SHORT[typeOf(r)]) : ''}</div>${h}</div>`;
  }).join('');
}
/* ---- the Today screen list ---- */
function afterTodayHtml() {
  const l = afterTodo(); if (!l.length) return '';
  return `<div class="sechead"><h2>To finish off</h2></div>` + l.slice(0, 5).map(x => `<button type="button" class="line" data-act="afterOpen" data-id="${x.r.id}" data-k="${x.k}"><span class="main"><b>${esc((x.r.customer || {}).name || 'No name')}</b><span>${esc(afterWhat(x))} · ${esc(addrFirst(x.r.jobAddress || '') || ukDate(x.r.inspectionDate))}</span></span>${x.k === 'gs' ? `<span class="tag ${x.left < 0 ? 'bad' : x.left <= 7 ? 'warn' : 'mut'}"><i></i>${esc(afterWhen(x))}</span>` : ''}</button>`).join('')
    + (l.length > 5 ? `<p class="small muted" style="text-align:center">${l.length - 5} more after these.</p>` : '');
}
function afterSheet(id, k) {
  const old = document.getElementById('afterSheet'); if (old) old.remove();
  const r = records.find(x => x.id === id); if (!r) return;
  const x = afterTodo().find(y => y.r.id === id && y.k === k) || { r, k, due: gsDue(r), left: gsLeft(r) };
  const d = document.createElement('div'); d.id = 'afterSheet'; d.className = 'sheetbg';
  d.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(afterWhat(x))}"><div class="grab"></div><h2>${esc(afterWhat(x))}</h2>
    <p class="muted" style="margin:0 0 10px">${esc((r.customer || {}).name || '')} · ${esc(formName(r))} · ${esc(ukDate(r.inspectionDate))}${k === 'gs' ? ' · ' + esc(afterWhen(x)) : ''}</p>
    <div class="card small" style="white-space:pre-wrap;max-height:30vh;overflow:auto">${esc(afterCopyText(r))}</div>
    <button type="button" class="btn block" data-act="gsCopy" data-id="${r.id}">Copy the details</button><div style="height:8px"></div>
    ${k === 'gs' ? `<a class="btn block" style="text-align:center;text-decoration:none" href="${GS_URL}" target="_blank" rel="noopener">Open the Gas Safe website</a><div style="height:8px"></div>` : ''}
    <button type="button" class="btn gold block" data-act="${k === 'gs' ? 'gsDone' : 'wtyDone'}" data-id="${r.id}">${k === 'gs' ? 'Done – I have notified it' : 'Done – warranty registered'}</button>
    <button type="button" class="btn block ghost" data-act="afterClose" style="margin-top:6px">Close</button></div>`;
  document.body.appendChild(d);
}
function afterRerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  const sh = document.getElementById('afterSheet');
  if (sh && e.target === sh) { sh.remove(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (!['gsSet', 'wtySet', 'gsCopy', 'gsDone', 'wtyDone', 'afterOpen', 'afterClose'].includes(a)) return;
  e.stopPropagation(); e.preventDefault();
  if (a === 'afterClose') { if (sh) sh.remove(); return; }
  if (a === 'afterOpen') { afterSheet(b.dataset.id, b.dataset.k); return; }
  const r = records.find(x => x.id === b.dataset.id); if (!r) return;
  if (a !== 'gsCopy' && CLOUD.locked()) { lockedMsg(); return; }
  if (a === 'gsCopy') { const t = afterCopyText(r); try { navigator.clipboard.writeText(t).then(() => toast('Details copied'), () => toast('Could not copy – select the text and copy it')); } catch (err) { toast('Could not copy – select the text and copy it'); } return; }
  if (a === 'gsSet') { r.gsNotify = r.gsNotify === b.dataset.v ? '' : b.dataset.v; if (r.gsNotify !== 'Yes') r.gsDone = ''; }
  else if (a === 'wtySet') { r.wtyReg = r.wtyReg === b.dataset.v ? '' : b.dataset.v; if (r.wtyReg !== 'Yes') r.wtyDone = ''; }
  else if (a === 'gsDone') { r.gsDone = todayISO(); toast('Gas Safe notification ticked off'); }
  else if (a === 'wtyDone') { r.wtyDone = todayISO(); toast('Warranty registration ticked off'); }
  persistRec(r);
  if (sh) sh.remove();
  afterRerender();
}, true);

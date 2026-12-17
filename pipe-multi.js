/* Gas pipe sizing for several appliances (natural gas). The pipework is a list of sections: each starts at the meter or at the end of an
   earlier section, and may feed an appliance. Uses the same table, fittings and gas rate figures as the single run in tools.js.
   No allowance is made for appliances not running together: every section carries everything downstream of it. */
const MP_FIT = { b90: '0', e90: '0', b45: '0', tin: '0', tout: '0' };
const mpSec = (from, name = '') => ({ from, len: '', size: 'auto', f: { ...MP_FIT }, name, basis: 'net', val: '' });
const mpGet = () => TL.multi || (TL.multi = { on: false, dp: '1', secs: [mpSec(-1), mpSec(0, 'Boiler'), mpSec(0, 'Hob')] });
const mpLet = i => String.fromCharCode(65 + i);
const mpShort = i => PIPES[i].n.replace(' copper', '');

function mpFlow(s) {
  const v = tlNum(s.val); if (!(v > 0)) return 0;
  return s.basis === 'rate' ? pgRate(v) : (s.basis === 'gross' ? v : v * pgN2G()) / pgK();
}
function mpCalc() {
  const m = mpGet(), secs = m.secs, dpMax = tlNum(m.dp) || pgDp();
  if (!secs.length) return { err: 'Add a pipe section.' };
  const kids = secs.map((s, i) => secs.map((x, j) => j).filter(j => +secs[j].from === i));
  for (let i = 0; i < secs.length; i++) {
    if (!(tlNum(secs[i].len) > 0)) return { err: `Enter the length of section ${mpLet(i)}.` };
    if (!kids[i].length && !(mpFlow(secs[i]) > 0)) return { err: `Section ${mpLet(i)} is an end of the pipework. Enter the appliance figure for it.` };
  }
  const own = secs.map(mpFlow), flow = own.slice();
  for (let i = secs.length - 1; i >= 0; i--) if (+secs[i].from >= 0) flow[+secs[i].from] += flow[i];
  const path = i => { const p = []; for (let k = i; k >= 0; k = +secs[k].from) p.unshift(k); return p; };
  const ends = secs.map((s, i) => i).filter(i => own[i] > 0).map(path);
  const auto = secs.map(s => s.size === 'auto');
  const effLen = (i, z) => tlNum(secs[i].len) + Object.keys(PIPES[z].eq).reduce((t, k) => t + (tlNum(secs[i].f[k]) || 0) * PIPES[z].eq[k], 0);
  /* each section's loss per metre is read at the whole route's length, so splitting a run into sections never flatters it */
  const route = (p, sz) => {
    const tot = p.reduce((t, i) => t + effLen(i, sz[i]), 0);
    const parts = p.map(i => ({ i, len: effLen(i, sz[i]), drop: pipeDrop(PIPES[sz[i]].d, tot, flow[i]) * effLen(i, sz[i]) / tot }));
    return { ids: p, tot, parts, drop: parts.reduce((t, x) => t + x.drop, 0) };
  };
  const excess = sz => ends.reduce((t, p) => t + Math.max(0, route(p, sz).drop - dpMax), 0);
  /* an automatic section is never smaller than one it feeds */
  const tidy = sz => { for (let i = secs.length - 1; i >= 0; i--) { const u = +secs[i].from; if (u >= 0 && auto[u] && sz[u] < sz[i]) sz[u] = sz[i]; } return sz; };
  let sz = tidy(secs.map((s, i) => auto[i] ? 0 : +s.size));
  const cost = z => z.reduce((t, v, i) => t + tlNum(secs[i].len) * PIPES[v].d, 0);
  for (let n = 0; n < secs.length * PIPES.length && excess(sz) > 1e-9; n++) {
    let best = null;
    secs.forEach((s, i) => {
      if (!auto[i] || sz[i] >= PIPES.length - 1) return;
      const t = sz.slice(); t[i]++; tidy(t);
      const gain = (excess(sz) - excess(t)) / (cost(t) - cost(sz));
      if (gain > 0 && (!best || gain > best.gain)) best = { t, gain };
    });
    if (!best) break;
    sz = best.t;
  }
  /* trim anything bigger than it needs to be */
  for (let again = excess(sz) <= 1e-9; again;) {
    again = false;
    for (let i = secs.length - 1; i >= 0; i--) {
      if (!auto[i] || sz[i] === 0 || kids[i].some(j => sz[j] >= sz[i])) continue;
      const t = sz.slice(); t[i]--;
      if (excess(t) <= 1e-9) { sz = t; again = true; }
    }
  }
  const routes = ends.map(p => route(p, sz)).map(r => ({ ...r, ok: r.drop <= dpMax + 1e-9 }));
  const worst = routes.reduce((a, b) => b.drop > a.drop ? b : a);
  const sections = secs.map((s, i) => ({ i, size: sz[i], flow: flow[i], own: own[i], auto: auto[i], len: tlNum(s.len), eqL: effLen(i, sz[i]),
    drop: Math.max(...routes.filter(r => r.ids.includes(i)).map(r => r.parts.find(x => x.i === i).drop)) }));
  return { dpMax, sections, routes, worst, ok: routes.every(r => r.ok), meter: flow.reduce((t, f, i) => t + (+secs[i].from < 0 ? f : 0), 0) };
}
const mpName = i => (mpGet().secs[i].name || '').trim();
const mpRouteName = r => 'Meter → ' + r.ids.map(mpLet).join(' → ') + (mpName(r.ids[r.ids.length - 1]) ? ' (' + mpName(r.ids[r.ids.length - 1]) + ')' : '');
const mpWarnings = c => [
  ...(c.dpMax > pgDp() ? [isLpg() ? 'The allowed pressure drop is set above 2 mbar, the limit for LPG in BS 6891. Check this before relying on the result.' : 'The allowed pressure drop is set above 1 mbar, the usual limit for natural gas. Check this before relying on the result.'] : []),
  ...(isLpg() ? ['LPG: worked out with the BS 6891 Annex A formula, not checked against a published LPG table. Treat as a guide and confirm the sizes.'] : []),
  ...(!isLpg() && c.routes.some(r => r.tot > PIPE_L[PIPE_L.length - 1]) ? ['A route plus its fittings is over 30 m, past the end of the table. These figures are an estimate.'] : [])];
function mpWork(c) {
  const out = [wk('1. Gas rate in each section', c.sections.map(s => `${mpLet(s.i)}: <b>${w2(s.flow, 2)} m³/h</b>${s.own > 0 && s.own < s.flow - 1e-9 ? ' (its appliance ' + w2(s.own, 2) + ' plus what it feeds)' : ''}`)
    .concat(`Net kW × ${pgN2G()} = gross kW. Gross kW ÷ ${pgK()} = m³/h.` + (isLpg() ? ` Gas rate in kg/h ÷ ${LPG.kgm3} = m³/h.` : '')))];
  c.routes.forEach(r => out.push(wk('2. ' + mpRouteName(r), [`Route length with fittings = <b>${w2(r.tot, 2)} m</b>`,
    ...r.parts.map(x => `${mpLet(x.i)}, ${mpShort(c.sections[x.i].size)}: ${w2(x.len, 2)} m at ${w2(x.drop / x.len, 4)} mbar per metre = ${w2(x.drop, 2)} mbar`),
    `Total drop = <b>${w2(r.drop, 2)} mbar</b> against ${w2(c.dpMax, 1)} mbar: ${r.ok ? 'passes' : 'fails'}`])));
  return out.join('');
}
function mpResHtml() {
  const c = mpCalc(); if (c.err) return `<p class="muted">${esc(c.err)}</p>`;
  return `${mpWarnings(c).map(w => `<div class="notice err" style="margin:0 0 10px">${w}</div>`).join('')}
    <div class="row sp" style="margin-bottom:6px"><span>Gas rate at the meter</span><b>${tlFmt(c.meter, 2)} m³/h</b></div>
    ${c.sections.map(s => `<div class="tlrow ${c.ok ? 'ok' : ''}"><div class="row sp"><b>${mpLet(s.i)}${mpName(s.i) ? ' · ' + esc(mpName(s.i)) : ''}</b><b>${esc(PIPES[s.size].n)}</b></div>
      <div class="small muted">${tlFmt(s.len, 1)} m · ${tlFmt(s.flow, 2)} m³/h · drop ${tlFmt(s.drop, 2)} mbar${s.auto ? '' : ' · size set by you'}</div></div>`).join('')}
    <h2 style="margin:14px 0 6px">Drop to each appliance</h2>
    ${c.routes.map(r => `<div class="tlrow ${r.ok ? 'ok' : 'no'} ${r === c.worst ? 'best' : ''}"><div class="row sp"><b>${esc(mpRouteName(r))}</b><span>${r.ok ? '&#10003;' : '&#10007;'} ${tlFmt(r.drop, 2)} mbar</span></div>
      ${r === c.worst ? '<div class="small muted">Worst route</div>' : ''}</div>`).join('')}
    <p class="small" style="margin:10px 0 0"><b>${c.ok ? 'All appliances are within ' + tlFmt(c.dpMax, 1) + ' mbar.' : 'Too much pressure drop. Use a bigger size, a shorter route or split the run.'}</b></p>${TL.work ? mpWork(c) : ''}`;
}
function mpSecHtml(s, i) {
  const n = 'multi.secs.' + i + '.', inp = (k, label, v, mode = 'decimal', ph = '') => `<div class="grow f"><span>${label}</span><input data-tl-in="${n}${k}" type="text" inputmode="${mode}" value="${esc(v)}" placeholder="${ph}" autocomplete="off"></div>`;
  const sel = (k, label, v, opts) => `<div class="grow f"><span>${label}</span><select data-tl-sel="${n}${k}">${opts.map(([o, l]) => `<option value="${o}" ${String(v) === String(o) ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
  const fit = (k, label) => inp('f.' + k, label, s.f[k], 'numeric');
  const count = Object.values(s.f).reduce((t, v) => t + (tlNum(v) || 0), 0);
  return `<div class="card" data-mpsec="${i}">
    <div class="row sp"><b>Section ${mpLet(i)}</b>${mpGet().secs.length > 1 ? `<button type="button" class="btn ghost" data-tl="mpRm" data-v="${i}">Remove</button>` : ''}</div>
    <div class="row">${sel('from', 'Starts at', s.from, [[-1, 'The meter'], ...Array.from({ length: i }, (x, j) => [j, 'End of ' + mpLet(j)])])}${inp('len', 'Length (m)', s.len)}</div>
    <div class="row">${sel('size', 'Pipe size', s.size, [['auto', 'Work it out'], ...PIPES.map((p, j) => [j, mpShort(j)])])}${inp('name', 'Appliance (if any)', s.name, 'text', 'e.g. Boiler')}</div>
    <div class="row">${inp('val', 'Appliance figure', s.val, 'decimal', 'blank if none')}${sel('basis', 'Figure is in', s.basis, [['net', 'kW net'], ['gross', 'kW gross'], ['rate', pgRateUnit()]])}</div>
    <details ${count ? 'open' : ''}><summary class="muted" style="padding:10px 0">Fittings in this section (${count})</summary>
      <div class="row">${fit('b90', '90° bends')}${fit('e90', '90° elbows')}${fit('b45', '45° bends')}</div>
      <div class="row">${fit('tin', 'Tees (flow in)')}${fit('tout', 'Tees (flow out)')}</div></details></div>`;
}
function mpView() {
  const m = mpGet();
  return `<p class="small muted" style="margin-top:0">Copper pipe, ${isLpg() ? 'LPG (propane)' : 'natural gas'}. Split the pipework into sections at each tee. Every section carries all the appliances beyond it, with all of them on.</p>
    ${m.secs.map(mpSecHtml).join('')}
    <button type="button" class="btn gold block" data-tl="mpAdd">+ Add a section</button>
    <div class="card" style="margin-top:10px"><div class="f"><span>Allowed pressure drop (mbar)</span><input data-tl-in="multi.dp" type="text" inputmode="decimal" value="${esc(m.dp)}" autocomplete="off"></div></div>
    <h2>Result</h2><div class="card" id="tlMultiRes">${mpResHtml()}</div>`;
}
/* for the PDF report */
function mpReport() {
  const c = mpCalc(); if (c.err) return null;
  return { id: 'pipe', title: 'Gas pipe sizing (several appliances)', items: [
    { t: 'kv', rows: [['Gas rate at the meter', tlFmt(c.meter, 2) + ' m³/h'], ['Allowed pressure drop', tlFmt(c.dpMax, 1) + ' mbar']] },
    { t: 'table', head: ['Section', 'From', 'Length', 'Gas rate', 'Pipe', 'Drop'], w: [44, 18, 18, 24, 34, 22], a: ['l', 'l', 'r', 'r', 'l', 'r'],
      rows: c.sections.map(s => [mpLet(s.i) + (mpName(s.i) ? ' ' + mpName(s.i) : ''), +mpGet().secs[s.i].from < 0 ? 'Meter' : mpLet(+mpGet().secs[s.i].from), tlFmt(s.len, 1) + ' m', tlFmt(s.flow, 2) + ' m³/h', PIPES[s.size].n, tlFmt(s.drop, 2) + ' mbar']) },
    { t: 'table', head: ['Route', 'Length with fittings', 'Drop', 'Result'], w: [70, 34, 28, 28], a: ['l', 'r', 'r', 'l'],
      rows: c.routes.map(r => [mpRouteName(r).replace(/→/g, '>'), tlFmt(r.tot, 1) + ' m', tlFmt(r.drop, 2) + ' mbar', r.ok ? 'Passes' : 'Fails']) },
    ...mpWarnings(c).map(text => ({ t: 'note', text })),
    { t: 'note', text: isLpg() ? 'LPG (propane). Net kW x 1.1 = gross kW. Gas rate = gross kW / 25.86 (93.1 MJ/m3), or kg/h / 1.85. All appliances on together. Pressure loss from the BS 6891 Annex A formula (relative density 1.5), not checked against a published LPG table. Limit 2 mbar (BS 6891:2015 clause 5.4.2). Confirm the sizes against BS 6891.' : 'Natural gas. Net kW x 1.11 = gross kW. Gas rate = gross kW / 10.76 (38.76 MJ/m3). All appliances on together. Capacities from the published BS 6891 copper pipe table, interpolated. Confirm the sizes against BS 6891 / IGEM/UP/2.' }] };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tl]'); if (!b || ui.view !== 'tools') return;
  const a = b.dataset.tl, m = mpGet(), v = b.dataset.v;
  if (a === 'pipeMode') m.on = v === 'many';
  else if (a === 'mpAdd') { m.secs.push(mpSec(m.secs.length ? Math.max(0, +m.secs[m.secs.length - 1].from) : -1)); TL.used.pipe = 1; }
  else if (a === 'mpRm') { const i = +v, up = +m.secs[i].from; m.secs.splice(i, 1); m.secs.forEach(s => { const f = +s.from; s.from = f === i ? up : f > i ? f - 1 : f; }); TL.used.pipe = 1; }
  else return;
  tlSave(); tlRepaint();
});

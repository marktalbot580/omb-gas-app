/* Extra tools: system water volume, fault codes and the data plate reader (the last two live in tools-faults.js).
   Guides for the van only. Sources are named on each screen. */
'use strict';
const XT_TOOLS = [['sv', 'System water volume'], ['fault', 'Fault codes'], ['plate', 'Read a data plate']];
const XT_DEFAULT = () => ({ sv: { kw: '', perkw: '12', p8: '', p10: '', p15: '', p22: '', p28: '', rads: '', perRad: '11', boiler: '', other: '' } });
function xtS(k) { if (!TL.xt) TL.xt = {}; const d = XT_DEFAULT()[k]; TL.xt[k] = Object.assign(d, TL.xt[k] || {}); return TL.xt[k]; }
const xtIn = (path, label, val, ph, mode = 'decimal') => `<div class="grow f"><span>${label}</span><input data-tl-in="xt.${path}" type="text" inputmode="${mode}" value="${esc(val)}" ${ph ? `placeholder="${esc(ph)}"` : ''} autocomplete="off"></div>`;
const xtSel = (path, label, cur, list) => `<div class="grow f"><span>${label}</span><select data-tl-sel="xt.${path}">${list.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
const xtRow = (a, b, bold) => `<div class="row sp" style="padding:4px 0"><span>${a}</span>${bold ? `<b>${b}</b>` : `<span>${b}</span>`}</div>`;
const xtF = (n, d = 1) => tlFmt(n, d);

/* ---------- system water volume ----------
   Pipe: worked out from the bore of EN 1057 copper (8 mm 6.8, 10 mm 8.8, 15 mm 13.6, 22 mm 20.2, 28 mm 26.2 mm bore).
   Quick estimate and radiator default as published by Gas Engineer Software: 12 litres per kW (8 to 14), 11 litres a radiator. */
const SV_PIPES = [['p8', '8 mm microbore', 6.8], ['p10', '10 mm microbore', 8.8], ['p15', '15 mm', 13.6], ['p22', '22 mm', 20.2], ['p28', '28 mm', 26.2]];
const svPerM = d => Math.PI * d * d / 4 / 1000;   // litres per metre
function svCalc() {
  const v = xtS('sv');
  const pipes = SV_PIPES.map(([k, n, d]) => ({ n, m: tlNum(v[k]) || 0, l: (tlNum(v[k]) || 0) * svPerM(d), per: svPerM(d) })).filter(x => x.m > 0);
  const pipe = pipes.reduce((s, x) => s + x.l, 0), rads = (tlNum(v.rads) || 0) * (tlNum(v.perRad) || 0), boiler = tlNum(v.boiler) || 0, other = tlNum(v.other) || 0;
  const tot = pipe + rads + boiler + other, quick = (tlNum(v.kw) || 0) * (tlNum(v.perkw) || 12);
  return { pipes, pipe, rads, boiler, other, tot, quick };
}
function svRes() {
  const c = svCalc(); if (!(c.tot > 0) && !(c.quick > 0)) return '<p class="muted">Enter the pipe lengths and radiators, or just the boiler size for a quick estimate.</p>';
  return (c.tot > 0 ? c.pipes.map(x => xtRow(x.n + ', ' + xtF(x.m, 1) + ' m', xtF(x.l, 1) + ' litres')).join('')
    + (c.rads ? xtRow('Radiators', xtF(c.rads, 0) + ' litres') : '') + (c.boiler ? xtRow('Boiler', xtF(c.boiler, 1) + ' litres') : '') + (c.other ? xtRow('Other', xtF(c.other, 1) + ' litres') : '')
    + xtRow('System volume', xtF(c.tot, 0) + ' litres', 1) : '')
    + (c.quick > 0 ? xtRow('Quick estimate from the boiler size', xtF(c.quick, 0) + ' litres', !(c.tot > 0)) : '')
    + `<div style="height:8px"></div><button type="button" class="btn gold block" data-tl="svToEv">Use ${xtF(c.tot > 0 ? c.tot : c.quick, 0)} litres for the expansion vessel</button>`
    + (TL.work && c.pipes.length ? wk('Workings', c.pipes.map(x => `${x.n}: ${xtF(x.m, 1)} m × ${xtF(x.per, 3)} litres per metre = ${xtF(x.l, 2)} litres`)) : '');
}
function svView() {
  const v = xtS('sv');
  return `<h1>System water volume</h1>${sameBox()}<p class="small muted" style="margin-top:0">Add up the water in the pipes, radiators and boiler. Or give the boiler size for a quick estimate.</p>
    <h2>Pipework (metres of each size)</h2><div class="card"><div class="row">${xtIn('sv.p8', '8 mm', v.p8)}${xtIn('sv.p10', '10 mm', v.p10)}${xtIn('sv.p15', '15 mm', v.p15)}</div><div class="row">${xtIn('sv.p22', '22 mm', v.p22)}${xtIn('sv.p28', '28 mm', v.p28)}</div></div>
    <h2>Radiators and boiler</h2><div class="card"><div class="row">${xtIn('sv.rads', 'Number of radiators', v.rads, '', 'numeric')}${xtIn('sv.perRad', 'Litres in each (typical 11)', v.perRad)}</div>
    <div class="row">${xtIn('sv.boiler', 'Boiler water content (litres)', v.boiler, 'from the manual')}${xtIn('sv.other', 'Other: coil, buffer, underfloor (litres)', v.other)}</div></div>
    <h2>Quick estimate</h2><div class="card"><div class="row">${xtIn('sv.kw', 'Boiler output (kW)', v.kw, 'e.g. 24')}${xtSel('sv.perkw', 'Litres per kW', v.perkw, [['8', '8: compact, small radiators'], ['12', '12: usual'], ['14', '14: older, large radiators']])}</div></div>
    <h2>Result</h2><div class="card" id="tlXtRes">${svRes()}</div>${workBtn()}
    <p class="small muted">Pipe volumes are worked out from the bore of standard copper tube. The radiator figure (11 litres) and the litres per kW are typical values published by Gas Engineer Software. Use the radiator maker's water content where you have it.</p>`;
}


const XT_VIEW = { sv: svView, fault: () => fcView(), plate: () => plateView() };
const XT_RES = { sv: svRes };
/* results for the PDF report */
function xtSections() {
  const s = TL.used && TL.used.xsv && svCalc();
  return s && (s.tot > 0 || s.quick > 0) ? [{ id: 'sv', title: 'System water volume', items: [{ t: 'kv', bold: ['System volume'], rows: s.pipes.map(x => [x.n + ' pipe, ' + xtF(x.m, 1) + ' m', xtF(x.l, 1) + ' litres']).concat(s.rads ? [['Radiators', xtF(s.rads, 0) + ' litres']] : [], s.boiler ? [['Boiler', xtF(s.boiler, 1) + ' litres']] : [], s.other ? [['Other', xtF(s.other, 1) + ' litres']] : [], s.tot > 0 ? [['System volume', xtF(s.tot, 0) + ' litres']] : [], s.quick > 0 ? [['Quick estimate from boiler size', xtF(s.quick, 0) + ' litres']] : []) },
    { t: 'note', text: 'Pipe volumes from the bore of standard copper tube. Radiator and litres-per-kW figures are typical values published by Gas Engineer Software.' }] }] : [];
}

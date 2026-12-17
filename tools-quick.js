/* Quick calculators: unit converter, combi hot water check and heating expansion vessel size.
   Vessel: system water x expansion / acceptance factor, acceptance = 1 - (start + 1) / (finish + 1), pressures in bar on the gauge,
   finish = relief valve - 0.5. 5% expansion is the 110 C fault figure used for gas and oil boilers. BS 7074 itself has not been read. */
const QK_SIZES = [8, 12, 18, 25, 35, 50, 80];
const QK_TOOLS = [['conv', 'Unit converter'], ['combi', 'Combi hot water check'], ['vessel', 'Expansion vessel size']];
const QK_CONV = [   // id, left label, right label, how many of the right make one of the left, decimal places
  ['heat', 'kW', 'BTU/h', 3412.142, 2, 0],
  ['vol', 'm³', 'ft³', 35.3147, 3, 2],
  ['press', 'mbar', 'inches water gauge', 0.401463, 1, 2],
  ['bar', 'bar', 'psi', 14.5038, 2, 1],
  ['gross', 'kW net', 'kW gross (natural gas)', 1.11, 2, 2],
  ['water', 'gallons (UK)', 'litres', 4.54609, 2, 1]
];
const WATER_KJ = 4.186;   // kJ to warm 1 litre of water by 1 °C
const QK_DEFAULT = { kw: '', cold: '10', hot: '45', litres: '', secs: '', mcold: '', mhot: '', sys: '', exp: '5', fill: '1', prv: '3' };
const qkGet = () => { if (!TL.q || TL.q.sys === undefined) TL.q = { ...QK_DEFAULT, ...TL.q }; return TL.q; };
function qkVessel(q) {
  const sys = tlNum(q.sys), exp = tlNum(q.exp), fill = tlNum(q.fill), prv = tlNum(q.prv);
  if (!(sys > 0) || !(exp > 0) || fill === null || fill < 0 || !(prv > 0)) return null;
  const finish = prv - 0.5;
  if (!(finish > fill)) return { err: 'The starting pressure must be more than 0.5 bar below the relief valve setting.' };
  const water = sys * exp / 100, af = 1 - (fill + 1) / (finish + 1), need = water / af;
  return { sys, exp, fill, prv, finish, water, af, need, size: QK_SIZES.find(s => s >= need - 1e-9) || null };
}
function qkVesselRes() {
  const c = qkVessel(qkGet());
  if (!c) return '<p class="muted">Enter the system water and the pressures.</p>';
  if (c.err) return `<div class="notice err">${c.err}</div>`;
  const row = (a, b) => `<div class="row sp" style="margin-bottom:6px"><span>${a}</span><b>${b}</b></div>`;
  return row('Vessel needed, at least', tlFmt(c.need, 1) + ' litres') + row('Next size up', c.size ? c.size + ' litres' : 'Over 80 litres')
    + `<div class="tlwork"><div class="t">Workings</div>
    <div>Extra water when hot = ${c.sys} × ${c.exp}% = ${tlFmt(c.water, 2)} litres</div>
    <div>Finishing pressure = relief valve ${c.prv} − 0.5 = ${tlFmt(c.finish, 1)} bar</div>
    <div>Acceptance factor = 1 − (${c.fill} + 1) ÷ (${tlFmt(c.finish, 1)} + 1) = ${tlFmt(c.af, 3)}</div>
    <div>Vessel = ${tlFmt(c.water, 2)} ÷ ${tlFmt(c.af, 3)} = <b>${tlFmt(c.need, 1)} litres</b></div></div>`;
}
const qkLpm = (kw, rise) => kw > 0 && rise > 0 ? kw * 60 / (WATER_KJ * rise) : null;
const qkKw = (lpm, rise) => lpm > 0 && rise > 0 ? lpm * WATER_KJ * rise / 60 : null;
const qkRound = (n, d) => String(+n.toFixed(d));

function qkCombiRes() {
  const q = qkGet(), kw = tlNum(q.kw), cold = tlNum(q.cold), hot = tlNum(q.hot);
  const row = (a, b) => `<div class="row sp" style="margin-bottom:6px"><span>${a}</span><b>${b}</b></div>`;
  const want = cold !== null && hot !== null ? qkLpm(kw, hot - cold) : null;
  const l = tlNum(q.litres), s = tlNum(q.secs), a = tlNum(q.mcold), b = tlNum(q.mhot), lpm = l > 0 && s > 0 ? l * 60 / s : null;
  const got = lpm !== null && a !== null && b !== null ? qkKw(lpm, b - a) : null;
  return (want === null ? '<p class="muted">Enter the hot water output to see the flow it should give.</p>' : row('Should give', tlFmt(want, 1) + ' litres a minute'))
    + (lpm === null ? '' : row('Flow measured', tlFmt(lpm, 1) + ' litres a minute'))
    + (got === null ? '' : row('Heat going into the water', tlFmt(got, 1) + ' kW') + (kw > 0 ? row('Compared with the boiler’s figure', Math.round(got / kw * 100) + '%') : ''));
}
function qkView(t) {
  if (t === 'conv') return `<h1>Unit converter</h1><p class="small muted" style="margin-top:0">Type in either box.</p>${QK_CONV.map(([id, a, b]) => `<div class="card"><div class="row">${[[0, a], [1, b]].map(([side, label]) => `<div class="grow f" style="margin:0"><span>${label}</span><input data-qc="${id}" data-side="${side}" type="text" inputmode="decimal" autocomplete="off"></div>`).join('')}</div></div>`).join('')}`;
  const q = qkGet(), inp = (k, label, ph = '') => `<div class="grow f"><span>${label}</span><input data-qk="${k}" type="text" inputmode="decimal" value="${esc(q[k])}" placeholder="${ph}" autocomplete="off"></div>`;
  if (t === 'vessel') return `<h1>Expansion vessel size</h1><p class="small muted" style="margin-top:0">Sealed heating systems. Not for unvented cylinders.</p><div class="card">
      <div class="row">${inp('sys', 'Water in the system (litres)')}</div>
      <div class="row">${inp('fill', 'Cold pressure (bar)')}${inp('prv', 'Relief valve (bar)')}</div>
      <div class="row">${inp('exp', 'Water expansion (%)')}</div>
      <div class="small muted">5% suits gas and oil boilers. Change it only if the maker gives another figure.</div></div>
    <h2>Result</h2><div class="card" id="qkRes">${qkVesselRes()}</div>
    <p class="small muted">A guide only. Check against the vessel and boiler makers’ instructions, and allow for any vessel already built into the boiler.</p>`;
  return `<h1>Combi hot water check</h1><div class="card">
      <div class="row">${inp('kw', 'Hot water output (kW)', 'from the manual')}</div>
      <div class="row">${inp('cold', 'Cold water in (°C)')}${inp('hot', 'Hot water wanted (°C)')}</div></div>
    <h2>Check a tap</h2><div class="card"><p class="small muted" style="margin-top:0">Time how long the tap takes to fill a jug.</p>
      <div class="row">${inp('litres', 'Litres in the jug')}${inp('secs', 'Seconds to fill')}</div>
      <div class="row">${inp('mcold', 'Cold in, measured (°C)')}${inp('mhot', 'Hot out, measured (°C)')}</div></div>
    <h2>Result</h2><div class="card" id="qkRes">${qkCombiRes()}</div>
    <p class="small muted">A guide only. Use the boiler’s hot water output, not its input. Pipe runs and a cold tap or shower running at the same time will change what you get.</p>`;
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset || ui.view !== 'tools') return;
  if (t.dataset.qc) {
    const c = QK_CONV.find(x => x[0] === t.dataset.qc), side = +t.dataset.side, n = tlNum(t.value);
    const other = document.querySelector(`[data-qc="${c[0]}"][data-side="${1 - side}"]`);
    other.value = n === null ? '' : qkRound(side ? n / c[3] : n * c[3], side ? c[4] : c[5]);
  } else if (t.dataset.qk) {
    qkGet()[t.dataset.qk] = t.value; tlSave(); const el = document.getElementById('qkRes'); if (el) el.innerHTML = ui.tool === 'vessel' ? qkVesselRes() : qkCombiRes();
  }
});

/* Quick calculators: unit converter and combi hot water check. Plain conversions and the heat needed to warm water; no regulations involved. */
const QK_TOOLS = [['conv', 'Unit converter'], ['combi', 'Combi hot water check']];
const QK_CONV = [   // id, left label, right label, how many of the right make one of the left, decimal places
  ['heat', 'kW', 'BTU/h', 3412.142, 2, 0],
  ['vol', 'm³', 'ft³', 35.3147, 3, 2],
  ['press', 'mbar', 'inches water gauge', 0.401463, 1, 2],
  ['bar', 'bar', 'psi', 14.5038, 2, 1],
  ['gross', 'kW net', 'kW gross (natural gas)', 1.11, 2, 2],
  ['water', 'gallons (UK)', 'litres', 4.54609, 2, 1]
];
const WATER_KJ = 4.186;   // kJ to warm 1 litre of water by 1 °C
const qkGet = () => TL.q || (TL.q = { kw: '', cold: '10', hot: '45', litres: '', secs: '', mcold: '', mhot: '' });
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
    qkGet()[t.dataset.qk] = t.value; tlSave(); const el = document.getElementById('qkRes'); if (el) el.innerHTML = qkCombiRes();
  }
});

/* Tools: gas rate (timed meter test), gas pipe sizing, and room-by-room heat loss with radiator sizing at any flow/return temperature.
   These are quick guides for the van. They do not make a certificate and are not a substitute for BS 6891 / IGEM/UP/2 tables or a full heat loss survey. */
const TL_KEY = 'omb_tools';
const TL_DEFAULT = () => ({
  work: false, skip: {}, prop: { same: false, name: '', addr: '', phone: '', email: '', cid: '' }, pulled: {}, note: {}, used: {},
  pipe: { kw: '24', rate: '', basis: 'net', len: '6', dp: '1', f: { b90: '2', e90: '0', b45: '0', tin: '0', tout: '0' } },
  iv: { gas: 'ng', meter: 'u6', mvol: '', runs: [{ pipe: 'cu15', len: '', v: '' }] },
  heat: { outside: '-3', sys: 'cond', flow: '70', ret: '50', room: '', factor: '1.5', rooms: [] },
  ot: (typeof OT_DEFAULT === 'function' ? OT_DEFAULT() : {}),
  xt: (typeof XT_DEFAULT === 'function' ? XT_DEFAULT() : {})
});
let TL = (() => { try { const o = JSON.parse(localStorage.getItem(TL_KEY)); if (o && o.pipe && o.heat) { const d = TL_DEFAULT(); if (!o.iv) o.iv = d.iv; if (!o.ot) o.ot = d.ot; if (!o.prop) o.prop = d.prop; if (!o.pulled) o.pulled = {}; if (!o.note) o.note = {}; if (!o.used) o.used = {}; if (!o.xt) o.xt = {}; return o; } } catch (e) { } return TL_DEFAULT(); })();
const tlUse = () => { try { return JSON.parse(localStorage.getItem('omb_tooluse')) || {}; } catch (e) { return {}; } };
const tlCount = k => { try { const u = tlUse(); u[k] = (u[k] || 0) + 1; localStorage.setItem('omb_tooluse', JSON.stringify(u)); } catch (e) { } };
const tlFav = () => { try { return JSON.parse(localStorage.getItem('omb_toolfav')) || {}; } catch (e) { return {}; } };
const tlSave = () => { try { localStorage.setItem(TL_KEY, JSON.stringify(TL)); } catch (e) { } };
const tlNum = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const tlFmt = (n, d = 1) => n === null || !Number.isFinite(n) ? '–' : (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d);


/* ---------- same property: tick it and results flow from one tool into the next ---------- */
const sameBox = () => `<label class="tlsame"><input type="checkbox" data-tl-chk="prop.same" ${TL.prop.same ? 'checked' : ''}> <span><b>Same property</b> as my other calculators. Results carry through.</span></label>`;
const noteBox = k => TL.prop.same && TL.note[k] ? `<div class="notice" style="margin:0 0 12px">${esc(TL.note[k])}</div>` : '';
const IVIDS = ['cu15', 'cu22', 'cu28', 'cu35'];
function tlPull(tool) {
  if (!TL.prop.same) return;
  if (tool === 'pipe') {
    const g = gasCalc(calcState('tool-gas')), gSig = g ? 'g' + g.net.toFixed(1) : '';
    if (g && gSig !== TL.pulled.gas) { TL.pulled.gas = gSig; TL.pipe.kw = g.net.toFixed(1); TL.pipe.basis = 'net'; TL.used.pipe = 1; TL.note.pipe = 'Heat input filled in from the gas rate result (' + g.net.toFixed(1) + ' kW net). Change it if you need to.'; }
  } else if (tool === 'iv' && mpGet().on) {
    const c = mpCalc(), sig = c.err || !c.ok ? '' : c.sections.map(s => s.size + ':' + s.len).join('|');
    if (sig && sig !== TL.pulled.run) { TL.pulled.run = sig; TL.iv.runs = c.sections.map(s => ({ pipe: IVIDS[s.size], len: String(s.len), v: '' })); TL.note.iv = 'Pipe runs filled in from pipe sizing (' + c.sections.length + ' sections).'; }
  } else if (tool === 'iv') {
    const c = pipeCalc(), sig = c && c.best ? TL.pipe.len + '|' + c.best.n : '';
    if (sig && sig !== TL.pulled.run) {
      TL.pulled.run = sig; const id = IVIDS[PIPES.findIndex(p => p.n === c.best.n)];
      TL.iv.runs[0] = { pipe: id, len: String(TL.pipe.len), v: '' }; TL.note.iv = 'First pipe run filled in from pipe sizing (' + c.best.n + ', ' + TL.pipe.len + ' m). Add the other runs.';
    }
  }
  tlSave();
}

/* ---------- show workings out ---------- */
const workBtn = () => `<button type="button" class="btn ghost block" style="margin-top:10px" data-tl="toggleWork">${TL.work ? 'Hide workings out' : 'Show workings out'}</button>`;
const wk = (title, lines) => `<div class="tlwork"><div class="t">${esc(title)}</div>${lines.map(l => `<div>${l}</div>`).join('')}</div>`;
const w2 = (n, d = 2) => tlFmt(n, d);
function pipeWork(c) {
  const out = [];
  const per = w2(pgK(), 2);
  out.push(wk('1. Gas rate' + (isLpg() ? ' (LPG)' : ''), c.basis === 'rate' ? [isLpg() ? `Gas rate as typed ${w2(tlNum(TL.pipe.rate), 2)} kg/h ÷ ${LPG.kgm3} kg/m³ = <b>${w2(c.flow, 3)} m³/h</b>` : `Gas rate as typed = <b>${w2(c.flow, 2)} m³/h</b>`]
    : (c.basis === 'net' ? [`Gross heat input = ${w2(c.kw, 1)} kW net × ${pgN2G()} = ${w2(c.gross, 2)} kW`] : [])
      .concat(`${w2(c.gross, 2)} kW gross ÷ ${per} kW per m³/h = <b>${w2(c.flow, 2)} m³/h</b>`)));
  c.rows.forEach(r => {
    const fl = r.det.length ? r.det.map(d => `${d.n} × ${d.eq} m`).join(' + ') + ' = ' + w2(r.fit, 2) + ' m' : 'no fittings';
    out.push(wk('2. ' + r.n, [`Effective length = run ${w2(c.len, 1)} m + fittings (${fl}) = <b>${w2(r.eqL, 2)} m</b>`,
      ...(isLpg() ? [`BS 6891 Annex A formula, propane: ${w2(r.perM, 4)} mbar per metre at ${w2(c.flow, 3)} m³/h`] : [`BS 6891 table (interpolated): carries <b>${w2(pipeQ1(PIPES.find(q => q.n === r.n).d, r.eqL), 2)} m³/h</b> at 1 mbar over ${w2(r.eqL, 2)} m`,
      `Drop at your flow = (${w2(c.flow, 2)} ÷ table flow)² = ${w2(r.drop, 2)} mbar, which is ${w2(r.perM, 4)} mbar per metre`]),
      `Pressure drop = <b>${w2(r.drop, 2)} mbar</b>`,
      `Limit ${w2(c.dpMax, 1)} mbar: ${r.drop <= c.dpMax + 1e-9 ? 'passes' : 'fails'}. It would carry ${w2(r.cap, 2)} m³/h at the limit.`]));
  });
  c.steps.forEach(x => out.push(wk('3. Stepping down ' + x.big + ' to ' + x.small, [
    `Loss per metre: ${x.big} ${w2(x.db, 4)} mbar/m, ${x.small} ${w2(x.ds, 4)} mbar/m`,
    `Total length to cover (run + fittings counted on the smaller pipe) = ${w2(x.tot, 2)} m`,
    `Bigger pipe length x so that ${w2(x.db, 4)}·x + ${w2(x.ds, 4)}·(${w2(x.tot, 2)} − x) = ${w2(c.dpMax, 1)}`,
    `x = (${w2(x.ds, 4)} × ${w2(x.tot, 2)} − ${w2(c.dpMax, 1)}) ÷ (${w2(x.ds, 4)} − ${w2(x.db, 4)}) = ${w2(x.raw, 2)} m`,
    x.all ? `That is longer than the run, so the <b>whole run needs ${esc(x.big)}</b>.` : `Rounded up to the next half metre = <b>${w2(x.x, 1)} m of ${esc(x.big)}</b>, then ${w2(x.rest, 1)} m of ${esc(x.small)}`])));
  return out.join('');
}
function ivWork(c) {
  const v = TL.iv, out = [`<div>Meter: <b>${w2(c.mv, 4)} m³</b></div>`];
  v.runs.forEach(r => { const pp = IVPIPES.find(x => x[0] === r.pipe), per = pp[2] === null ? tlNum(r.v) : pp[2], l = tlNum(r.len); if (l > 0 && per > 0) out.push(`<div>${esc(pp[1])}: ${w2(l, 1)} m × ${per} m³/m = ${tlFmt(l * per, 5)} m³</div>`); });
  out.push(`<div>Pipework total = ${w2(c.pipe, 5)} m³</div><div>Fittings allowance = 10% × ${w2(c.pipe, 5)} = ${w2(c.fit, 5)} m³</div>`,
    `<div>IV = ${w2(c.mv, 4)} + ${w2(c.pipe, 5)} + ${w2(c.fit, 5)} = <b>${w2(c.iv, 5)} m³</b></div>`,
    `<div>Looked up in the ${IVGAS[v.gas]} table: ${c.drop ? '<b>' + esc(c.drop) + '</b>' : 'over 0.035 m³, outside the table'}</div>`, `<div>Purge volume = 1.5 × ${w2(c.iv, 5)} = ${w2(c.pv, 5)} m³</div>`);
  return `<div class="tlwork"><div class="t">Workings</div>${out.join('')}</div>`;
}
function heatWork(r) {
  if (r.quick) return '';
  const o = tlNum(TL.heat.outside), t = tlNum(r.temp), L = tlNum(r.l), W = tlNum(r.w), H = tlNum(r.h), ext = tlNum(r.ext) || 0, win = tlNum(r.win) || 0, ach = achOf(r);
  if (o === null || t === null || !(L > 0 && W > 0 && H > 0)) return '';
  const dT = t - o, wallA = Math.max(0, ext * H - win), area = L * W, vol = area * H, uw = WALLS[+r.wall][1], ug = GLAZ[+r.glaz][1], ur = ROOFS[+r.roof][1], uf = FLOORS[+r.floor][1];
  const c = roomCalc(r), re = radEquiv(c.watts, t), sy = hlSys();
  return `<div class="tlwork"><div class="t">Workings</div>
    <div>Temperature difference = ${t} − (${o}) = ${dT}°C</div>
    <div>Outside wall = ${ext} m × ${H} m − ${win} m² windows = ${w2(wallA, 1)} m² × U ${uw} = ${w2(wallA * uw, 1)} W/K</div>
    <div>Windows and doors = ${win} m² × U ${ug} = ${w2(win * ug, 1)} W/K</div>
    <div>Floor = ${w2(area, 1)} m² × U ${uf} = ${w2(area * uf, 1)} W/K</div>
    <div>Above = ${w2(area, 1)} m² × U ${ur} = ${w2(area * ur, 1)} W/K</div>
    <div>Draughts and ventilation = 0.33 × ${ach} × ${w2(vol, 1)} m³ = ${w2(0.33 * ach * vol, 1)} W/K</div>
    <div>Heat loss = (${w2(wallA * uw + win * ug + area * uf + area * ur + 0.33 * ach * vol, 1)} W/K) × ${dT} = <b>${Math.round(c.watts)} W</b></div>
    ${re ? `<div>Radiator mean water = (${sy.flow} + ${sy.ret}) ÷ 2 = ${(sy.flow + sy.ret) / 2}°C, so ΔT = ${w2(re.dT, 1)}°C</div>
    <div>Output factor = (${w2(re.dT, 1)} ÷ 50)^1.3 = ${w2(re.factor, 3)}</div>
    <div>Catalogue size (ΔT50) = ${Math.round(c.watts)} ÷ ${w2(re.factor, 3)} = <b>${Math.round(re.rated)} W</b></div>` : ''}</div>`;
}
function gasWork() {
  const s = calcState('tool-gas'), g = gasCalc(s), v = calcVol(s), t = calcSecs(s.secs), cv = tgNum(s.cv); if (!g) return '';
  const m3 = s.unit === 'ft³' ? v * 0.0283168 : v;
  return `<div class="tlwork"><div class="t">Workings</div>
    ${s.unit === 'ft³' ? `<div>${v} ft³ × 0.0283168 = ${w2(m3, 4)} m³</div>` : ''}
    <div>Gas rate = ${w2(m3, 4)} m³ × 3600 ÷ ${w2(t, 1)} s = <b>${w2(g.m3h, 3)} m³/h</b></div>
    <div>Gross heat input = ${w2(g.m3h, 3)} × ${cv} MJ/m³ ÷ 3.6 = <b>${w2(g.gross, 1)} kW</b></div>
    <div>Net heat input = ${w2(g.gross, 1)} ÷ 1.11 = <b>${w2(g.net, 1)} kW</b></div></div>`;
}

/* ---------- gas pipe sizing (BS 6891 table) ---------- */
const PIPES = [
  { n: '15 mm copper', d: 13.6, eq: { b45: 0.15, b90: 0.20, e90: 0.40, tin: 0.75, tout: 1.20 } },
  { n: '22 mm copper', d: 20.2, eq: { b45: 0.20, b90: 0.30, e90: 0.60, tin: 1.20, tout: 1.80 } },
  { n: '28 mm copper', d: 26.2, eq: { b45: 0.25, b90: 0.40, e90: 0.80, tin: 1.50, tout: 2.30 } },
  { n: '35 mm copper', d: 32.6, eq: { b45: 0.30, b90: 0.50, e90: 1.00, tin: 2.00, tout: 3.00 } }
];
/* BS 6891 capacity table: flow (m3/h of natural gas) a copper pipe carries with a 1 mbar drop, by length.
   15 mm figures are the published ones; 22 mm and 28 mm are the published copper table (0.6 relative density).
   35 mm is estimated from 28 mm. Between and beyond the listed lengths the figures are interpolated on a log-log line.
   For other pressure drops the flow goes with the square root of the drop. */
const PIPE_L = [3, 6, 9, 12, 15, 20, 25, 30];
const PIPE_Q = {
  13.6: [2.9, 1.9, 1.5, 1.3, 1.1, 0.95, 0.92, 0.88],
  20.2: [8.7, 5.8, 4.6, 3.9, 3.4, 2.9, 2.5, 2.3],
  26.2: [18, 12, 9.4, 8.0, 7.0, 5.9, 5.2, 4.7],
  32.6: [32, 21.2, 16.6, 14.2, 12.4, 10.4, 9.2, 8.3]
};
/* Natural gas. kW to m3/h uses the gross calorific value, 38.76 MJ/m3 (10.76 kW per m3/h). A net figure is turned into gross first (x 1.11).
   A maker's gas rate in m3/h is used as typed. */
const KW_PER_M3H = 10.76, NET_TO_GROSS = 1.11;
/* LPG (propane). No published LPG copper pipe table was available to check against, so the pressure loss is worked out with the
   BS 6891 Annex A pressure-loss formula as Gas Engineer Software publishes it (relative density 1.5, Reynolds factor 83,955, copper
   efficiency 0.95), with 93.1 MJ/m3 gross (25.86 kW per m3/h) and gross = net x 1.1. The same formula with the natural gas figures
   comes within about 5% of the BS 6891 natural gas table, on the safe side. A maker's LPG gas rate in kg/h is turned into m3/h at
   1.85 kg/m3 (Calor specifier guide, page 19). Limits: 1 mbar natural gas (BS 6891:2015 clause 5.3.2), 2 mbar LPG (clause 5.4.2). */
const LPG = { kpm: 25.86, n2g: 1.1, s: 1.5, K: 83955, kgm3: 1.85 };
const isLpg = () => !!(TL && TL.pipe && TL.pipe.gas === 'lpg');
const pgK = () => isLpg() ? LPG.kpm : KW_PER_M3H, pgN2G = () => isLpg() ? LPG.n2g : NET_TO_GROSS, pgDp = () => isLpg() ? 2 : 1;
const pgRate = v => isLpg() ? v / LPG.kgm3 : v;      // the maker's gas rate: m3/h natural gas, kg/h LPG
const pgRateUnit = () => isLpg() ? 'kg/h' : 'm³/h';
function lpgDpm(Q, d) {                    // mbar per metre, BS 6891 Annex A formula, propane in copper
  if (!(Q > 0)) return 0;
  const X = Math.log10(Math.max(LPG.K * Q / d, 2000)) - 5, f = Math.pow(14.7519 + 3.5657 * X + 0.0362 * X * X, -2) / (0.95 * 0.95);
  return Q * Q * LPG.s * f / (3.26041e-7 * Math.pow(d, 5));
}
const pipeBasisOf = p => p.basis === 'gross' || p.basis === 'rate' ? p.basis : 'net';
function pipeQ1(dmm, L) {                  // m3/h at 1 mbar over length L
  const q = PIPE_Q[dmm], n = PIPE_L.length; let i = 0;
  if (L > PIPE_L[n - 1]) return q[n - 1] * Math.sqrt(PIPE_L[n - 1] / L);   // past the table: square root rule, which does not flatter the pipe
  while (i < n - 2 && L > PIPE_L[i + 1]) i++;
  const sl = Math.log(q[i + 1] / q[i]) / Math.log(PIPE_L[i + 1] / PIPE_L[i]);
  return q[i] * Math.pow(L / PIPE_L[i], sl);
}
function pipeFlow(dmm, L, dpMbar) {
  if (!isLpg()) return pipeQ1(dmm, L) * Math.sqrt(dpMbar);
  let lo = 0, hi = 500; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (lpgDpm(m, dmm) * L > dpMbar) hi = m; else lo = m; } return lo;
}
function pipeDrop(dmm, L, flow) { if (isLpg()) return lpgDpm(flow, dmm) * L; const r = flow / pipeQ1(dmm, L); return r * r; }
function pipeCalc() {
  const p = TL.pipe, basis = pipeBasisOf(p), len = tlNum(p.len), dpMax = tlNum(p.dp) || pgDp();
  const val = tlNum(basis === 'rate' ? p.rate : p.kw);
  if (!(val > 0) || !(len > 0)) return null;
  const kw = basis === 'rate' ? null : val, gross = basis === 'net' ? val * pgN2G() : basis === 'gross' ? val : null;
  const flow = basis === 'rate' ? pgRate(val) : gross / pgK();     // m3/h
  const rows = PIPES.map(pp => {
    const fit = Object.keys(pp.eq).reduce((s, k) => s + (tlNum(p.f[k]) || 0) * pp.eq[k], 0), eqL = len + fit;
    const cap = pipeFlow(pp.d, eqL, dpMax), drop = pipeDrop(pp.d, eqL, flow);
    const det = Object.keys(pp.eq).filter(k => (tlNum(p.f[k]) || 0) > 0).map(k => ({ k, n: tlNum(p.f[k]), eq: pp.eq[k] }));
    return { n: pp.n, eqL, fit, det, cap, drop, perM: drop / eqL, ok: flow <= cap };
  });
  /* stepping down: how much of the bigger pipe is needed, nearest the meter, before the rest can drop a size.
     Pressure drop is in direct proportion to length, so: drop(big) * x + drop(small) * (rest) = allowed. Fittings are counted on the smaller pipe, which is the safe way round. */
  const steps = [];
  for (let i = 1; i < PIPES.length; i++) {
    const big = PIPES[i], small = PIPES[i - 1], fs = rows[i - 1].eqL - len;
    if (rows[i - 1].ok || !rows[i].ok) continue;                      // only where the smaller size fails on its own and the bigger one works
    const tot = len + fs, db = pipeDrop(big.d, tot, flow) / tot, ds = pipeDrop(small.d, tot, flow) / tot;
    const x = Math.min(len, Math.max(0, Math.ceil(((ds * tot - dpMax) / (ds - db)) * 2) / 2));
    steps.push({ db, ds, tot, raw: (ds * tot - dpMax) / (ds - db), big: big.n, small: small.n, x, rest: Math.round((len - x) * 10) / 10, all: x >= len });
  }
  return { flow, kw, gross, basis, len, dpMax, rows, steps, best: rows.find(r => r.ok) };
}
const pipeWarnings = c => [
  ...(c.dpMax > pgDp() ? [isLpg() ? 'The allowed pressure drop is set above 2 mbar, the limit for LPG in BS 6891. Check this before relying on the result.' : 'The allowed pressure drop is set above 1 mbar, the usual limit for natural gas. Check this before relying on the result.'] : []),
  ...(isLpg() ? ['LPG: worked out with the BS 6891 Annex A formula, not checked against a published LPG table. Treat as a guide and confirm the size.'] : []),
  ...(!isLpg() && c.rows.some(r => r.eqL > PIPE_L[PIPE_L.length - 1]) ? ['Run plus fittings is over 30 m, past the end of the table. These figures are an estimate.'] : [])];
function pipeResHtml() {
  const c = pipeCalc(); if (!c) return `<p class="muted">Enter the ${pipeBasisOf(TL.pipe) === 'rate' ? 'gas rate' : 'heat input'} and the pipe length.</p>`;
  return `${pipeWarnings(c).map(w => `<div class="notice err" style="margin:0 0 10px">${w}</div>`).join('')}<div class="row sp" style="margin-bottom:6px"><span>Gas rate needed</span><b>${tlFmt(c.flow, 2)} m³/h</b></div>
    ${c.basis === 'rate' ? '' : `<div class="row sp" style="margin-bottom:10px"><span class="muted">Heat input (${c.basis})</span><span>${tlFmt(c.kw, 1)} kW</span></div>`}
    ${c.rows.map(r => `<div class="tlrow ${r.ok ? 'ok' : 'no'} ${c === c && c.best === r ? 'best' : ''}">
      <div class="row sp"><b>${esc(r.n)}</b><span>${r.ok ? '&#10003; big enough' : '&#10007; too small'}</span></div>
      <div class="small muted">Run + fittings: ${tlFmt(r.eqL, 1)} m · capacity ${tlFmt(r.cap, 2)} m³/h at ${tlFmt(c.dpMax, 1)} mbar · drop at your flow ${tlFmt(r.drop, 2)} mbar</div></div>`).join('')}
    ${c.steps.length ? '<h2 style="margin:14px 0 6px">Step down to save pipe</h2>' + c.steps.map(x => x.all ? `<div class="tlrow no"><b>${esc(x.big)}</b> for the whole run: stepping down to ${esc(x.small)} doesn't leave enough drop.</div>` : `<div class="tlrow ok"><b>${tlFmt(x.x, 1)} m of ${esc(x.big)}</b> nearest the meter, then <b>${tlFmt(x.rest, 1)} m of ${esc(x.small)}</b> for the rest.</div>`).join('') + '<div class="small muted">Put the bigger pipe at the meter end. Worked out at the full flow all the way along, so it is on the safe side if the run branches.</div>' : ''}
    <p class="small" style="margin:10px 0 0"><b>${c.best ? 'Smallest pipe that works: ' + esc(c.best.n) : 'None of these is big enough: use a larger pipe or split the run.'}</b></p>${TL.work ? pipeWork(c) : ''}`;
}
function pipeView() {
  const p = TL.pipe, f = p.f, inp = (k, label, ph, extra = '') => `<div class="grow f"><span>${label}</span><input data-tl-in="pipe.${k}" type="text" inputmode="decimal" value="${esc(p[k])}" ${ph ? `placeholder="${ph}"` : ''} autocomplete="off" ${extra}></div>`;
  const fit = (k, label) => `<div class="grow f"><span>${label}</span><input data-tl-in="pipe.f.${k}" type="text" inputmode="numeric" value="${esc(f[k])}" autocomplete="off"></div>`;
  tlPull('pipe');
  const many = mpGet().on, head = `<h1>Gas pipe sizing</h1>${sameBox()}<div class="seg" style="margin-bottom:12px">${[['ng', 'Natural gas'], ['lpg', 'LPG (propane)']].map(([k, l]) => `<button type="button" class="${(p.gas || 'ng') === k ? 'on' : ''}" data-tl="pipeGas" data-v="${k}">${l}</button>`).join('')}</div><div class="seg" style="margin-bottom:12px">${[['one', 'One run', !many], ['many', 'Several appliances', many]].map(([k, l, on]) => `<button type="button" class="${on ? 'on' : ''}" data-tl="pipeMode" data-v="${k}">${l}</button>`).join('')}</div>`;
  if (many) return head + mpView() + workBtn() + `<p class="small muted">${pipeNote()}</p>`;
  return head + `${noteBox('pipe')}
    <p class="small muted" style="margin-top:0">Copper pipe, ${isLpg() ? 'LPG (propane)' : 'natural gas'}. Add up the total for everything the pipe feeds and the longest run to it.</p>
    <div class="card">
      <div class="f"><span>What figure do you have?</span><div class="seg">${[['net', 'Net kW'], ['gross', 'Gross kW'], ['rate', 'Gas rate ' + pgRateUnit()]].map(([k, l]) => `<button type="button" class="${pipeBasisOf(p) === k ? 'on' : ''}" data-tl="pipeBasis" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="row">${pipeBasisOf(p) === 'rate' ? inp('rate', `Total gas rate (${pgRateUnit()})`, isLpg() ? 'e.g. 1.9' : 'e.g. 2.5') : inp('kw', `Total heat input (kW ${pipeBasisOf(p)})`, 'e.g. 24')}</div>
      <div class="small muted" style="margin:4px 0 10px">${pipeBasisOf(p) === 'net' ? 'Net is what boiler data plates usually show.' : pipeBasisOf(p) === 'gross' ? 'Use this only where the figure is marked gross.' : 'The maker\'s gas rate at maximum input.'}</div>
      <div class="row">${inp('len', 'Pipe length (m)', 'e.g. 6')}${inp('dp', 'Allowed pressure drop (mbar)', String(pgDp()))}</div>
      <div class="small muted" style="margin:6px 0">Fittings on the run (how many):</div>
      <div class="row">${fit('b90', '90° bends')}${fit('e90', '90° elbows')}${fit('b45', '45° bends')}</div>
      <div class="row">${fit('tin', 'Tees (flow in)')}${fit('tout', 'Tees (flow out)')}</div>
    </div>
    <h2>Result</h2><div class="card" id="tlPipeRes">${pipeResHtml()}</div>${workBtn()}
    <p class="small muted">${pipeNote()}</p>`;
}
const pipeNote = () => isLpg()
  ? 'A guide only. LPG: net kW × 1.1 = gross, gross kW ÷ 25.86 = gas rate (93.1 MJ/m³), and a gas rate in kg/h ÷ 1.85 kg/m³. No published LPG copper pipe table was available to check these against, so the pressure loss is worked out with the BS 6891 Annex A formula as published by Gas Engineer Software (relative density 1.5). Treat LPG results as unconfirmed and check them against BS 6891 or UKLPG guidance. Allowed drop 2 mbar (BS 6891:2015 clause 5.4.2). All fitting lengths are estimated.'
  : 'A guide only. Net kW is multiplied by 1.11 to give gross, and gross kW is divided by 10.76 to give the gas rate (38.76 MJ/m³). Capacities come from the published BS 6891 copper pipe table, interpolated between lengths. Always check the final size against BS 6891 / IGEM/UP/2 and the appliance maker\'s instructions. The 35 mm figures and all fitting lengths are estimated.';


/* ---------- tightness test: installation volume (IGEM/UP/1B Edition 4, mandatory from 1 October 2026) ----------
   IV = meter + pipework + 10% for fittings. The permissible drop now depends on IV and the gas, not the meter size. */
const IVPIPES = [['cu15', 'Copper 15 mm', 0.00014], ['cu22', 'Copper 22 mm', 0.00032], ['cu28', 'Copper 28 mm', 0.00054], ['cu35', 'Copper 35 mm', 0.00084],
  ['st15', 'Steel ½" (15 mm)', 0.00024], ['st20', 'Steel ¾" (20 mm)', 0.00046], ['st25', 'Steel 1" (25 mm)', 0.00064], ['st32', 'Steel 1¼" (32 mm)', 0.0011],
  ['x', 'Other (enter m³ per metre)', null]];
const IVMETERS = [['u6', 'U6 / G4 diaphragm', 0.008], ['e6', 'E6 smart meter', 0.0024], ['u16', 'U16 diaphragm', 0.025], ['none', 'No meter (LPG cylinders)', 0], ['x', 'Other (enter m³)', null]];
const IVBANDS = {
  ng: [[0.005, '8 mbar'], [0.010, '4 mbar'], [0.015, '2.5 mbar'], [0.035, '1 mbar']],
  lpg: [[0.0025, '2 mbar'], [0.005, '1 mbar'], [0.010, '0.5 mbar'], [0.035, 'No perceptible movement']],
  lpgair: [[0.025, '1.5 mbar'], [0.035, '0.5 mbar']]
};
const IVGAS = { ng: 'Natural gas', lpg: 'LPG', lpgair: 'LPG/Air' };
function ivCalc() {
  const v = TL.iv, m = IVMETERS.find(x => x[0] === v.meter), mv = m[2] === null ? tlNum(v.mvol) : m[2];
  let pipe = 0, len = 0, any = false;
  v.runs.forEach(r => { const p = IVPIPES.find(x => x[0] === r.pipe), per = p[2] === null ? tlNum(r.v) : p[2], l = tlNum(r.len); if (l > 0 && per > 0) { pipe += per * l; len += l; any = true; } });
  if (mv === null || (!any && !(mv > 0))) return null;
  const fit = pipe * 0.1, iv = mv + pipe + fit, band = IVBANDS[v.gas].find(b => iv <= b[0] + 1e-12);
  return { mv, pipe, fit, iv, len, drop: band ? band[1] : null, pv: iv * 1.5 };
}
function ivResHtml() {
  const c = ivCalc(); if (!c) return '<p class="muted">Add the meter and at least one pipe run.</p>';
  const g = TL.iv.gas, f = n => tlFmt(n, 4) + ' m³';
  const rows = (a, b) => `<div class="row sp"><span>${a}</span><span>${b}</span></div>`;
  return rows('Meter', f(c.mv)) + rows('Pipework (' + tlFmt(c.len, 1) + ' m)', f(c.pipe)) + rows('Fittings allowance (10%)', f(c.fit))
    + `<div class="row sp" style="margin-top:6px"><b>Installation volume (IV)</b><b>${f(c.iv)} (${tlFmt(c.iv * 1000, 1)} litres)</b></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:10px 0">`
    + (c.drop ? `<div class="tlrow ok"><div class="row sp"><span>Most the pressure may drop in 2 minutes</span><b>${esc(c.drop)}</b></div><div class="small muted">${IVGAS[g]}, IV ${tlFmt(c.iv, 4)} m³. Existing installation with appliances connected and no smell of gas.</div></div>`
      : `<div class="tlrow no"><b>IV is over 0.035 m³.</b><div class="small">This is outside the scope of IGEM/UP/1B. Check the standard for the right procedure.</div></div>`)
    + rows('Purge volume (1.5 × IV)', f(c.pv))
    + `<div class="small muted" style="margin-top:8px">Test pressure: ${g === 'ng' ? '20 to 21 mbar' : g === 'lpg' ? '37 mbar' : 'see the standard'}. Let 1 minute settle, then test for 2 minutes.
      New pipework, or pipework with no appliances connected: no pressure drop allowed. Any movement you can see (0.25 mbar, or 0.2 mbar on a gauge that reads to one decimal place) within the permissible drop means isolate every appliance and retest the pipework alone with no drop allowed.</div>${TL.work ? ivWork(c) : ''}`;
}
function ivView() {
  const v = TL.iv, opt = (list, cur) => list.map(x => `<option value="${x[0]}" ${cur === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('');
  tlPull('iv');
  return `<h1>Tightness test volume</h1>${sameBox()}${noteBox('iv')}
    <p class="small muted" style="margin-top:0">Works out the installation volume (IV) and the pressure drop you are allowed under the new IGEM/UP/1B Edition 4, in force from 1 October 2026.</p>
    <div class="card">
      <div class="f"><span>Gas</span><select data-tl-sel="iv.gas">${Object.keys(IVGAS).map(k => `<option value="${k}" ${v.gas === k ? 'selected' : ''}>${IVGAS[k]}</option>`).join('')}</select></div>
      <div class="f"><span>Meter</span><select data-tl-sel="iv.meter">${opt(IVMETERS, v.meter)}</select></div>
      ${v.meter === 'x' ? `<div class="f"><span>Meter volume (m³), from the meter's data</span><input data-tl-in="iv.mvol" type="text" inputmode="decimal" value="${esc(v.mvol)}" autocomplete="off"></div>` : ''}
    </div>
    <h2>Pipework</h2>
    ${v.runs.map((r, i) => `<div class="card"><div class="row sp"><div class="grow f" style="margin:0"><span>Pipe</span><select data-tl-sel="iv.runs.${i}.pipe">${opt(IVPIPES, r.pipe)}</select></div>${v.runs.length > 1 ? `<button type="button" class="btn ghost" style="margin-left:8px" data-tl="rmRun" data-v="${i}">Remove</button>` : ''}</div>
      <div class="row"><div class="grow f"><span>Length (m)</span><input data-tl-in="iv.runs.${i}.len" type="text" inputmode="decimal" value="${esc(r.len)}" placeholder="e.g. 6" autocomplete="off"></div>
      ${r.pipe === 'x' ? `<div class="grow f"><span>m³ per metre</span><input data-tl-in="iv.runs.${i}.v" type="text" inputmode="decimal" value="${esc(r.v)}" autocomplete="off"></div>` : ''}</div></div>`).join('')}
    <button type="button" class="btn gold block" data-tl="addRun">+ Add another pipe run</button>
    <h2>Result</h2><div class="card" id="tlIvRes">${ivResHtml()}</div>${workBtn()}
    <p class="small muted">Pipe volumes are worked out from the pipe's internal bore with 10% added for fittings, and the meter volumes are common values. For a meter or flexible pipe not listed, use the manufacturer's figure. A guide only: check against the IGEM/UP/1B Edition 4 tables, which are the rules.</p>`;
}

/* ---------- heat loss ---------- */
const WALLS = [['Solid brick, uninsulated', 2.1], ['Cavity wall, unfilled', 1.5], ['Cavity wall, filled', 0.55], ['Modern insulated (after 2002)', 0.30], ['Very well insulated', 0.18]];
const GLAZ = [['Single glazing', 4.8], ['Double glazing (older)', 2.8], ['Double glazing (modern, low-E)', 1.6], ['Triple glazing', 0.8]];
const ROOFS = [['Heated room above', 0], ['Loft, 270 mm insulation', 0.16], ['Loft, 100 mm insulation', 0.35], ['Loft, uninsulated', 2.3], ['Flat roof, insulated', 0.25], ['Flat roof, uninsulated', 1.5]];
const FLOORS = [['Heated room below', 0], ['Solid floor, uninsulated', 0.7], ['Solid floor, insulated', 0.25], ['Timber floor, uninsulated', 0.7], ['Timber floor, insulated', 0.25]];
const ROOMT = { 'Living room': [21, 1.5], 'Dining room': [21, 1.5], 'Kitchen': [18, 2], 'Bedroom': [18, 1], 'Bathroom': [22, 2], 'Hall / landing': [18, 1.5], 'Toilet': [18, 2], 'Study': [21, 1] };
const SYSTEMS = { cond: ['Condensing boiler (70/50)', 70, 50], cond2: ['Low temperature (55/45)', 55, 45], old: ['Older boiler (75/65)', 75, 65], hp: ['Heat pump (45/40)', 45, 40], hp2: ['Heat pump (50/40)', 50, 40], custom: ['My own temperatures', null, null] };
/* plain-English draught level: multiplies the room's usual air changes per hour (kept behind the scenes) */
const DRAUGHT = [['0.6', 'Well sealed'], ['1', 'Normal'], ['1.5', 'Draughty']];
const achOf = r => (tlNum(r.ach) || 0) * (tlNum(r.draught) || 1);
const newRoom = () => ({ name: 'Living room', temp: '21', l: '4', w: '4', h: '2.4', ext: '4', wall: '1', win: '2', glaz: '1', roof: '0', floor: '1', ach: '1.5', quick: '1', exposure: '1', window: '1' });
const hlSys = () => { const h = TL.heat, s = SYSTEMS[h.sys]; return s && s[1] ? { flow: s[1], ret: s[2] } : { flow: tlNum(h.flow) || 70, ret: tlNum(h.ret) || 50 }; };
/* the sums for one set of room details; the quick form feeds it two guesses (better and worse) to give a range */
function roomCore(r, p) {
  const out = tlNum(TL.heat.outside), t = tlNum(r.temp), L = tlNum(r.l), W = tlNum(r.w), H = tlNum(r.h);
  if (out === null || t === null || !(L > 0 && W > 0 && H > 0)) return null;
  const dT = t - out, wallA = Math.max(0, p.ext * H - p.win), area = L * W, vol = area * H;
  const fab = wallA * WALLS[p.wall][1] + p.win * GLAZ[p.glaz][1] + area * ROOFS[p.roof][1] + area * FLOORS[p.floor][1], vent = 0.33 * p.ach * vol;
  return { dT, fab: fab * dT, vent: vent * dT, watts: (fab + vent) * dT, vol };
}
const QWIN = [['Single glazing', 0, 0], ['Double glazing', 2, 1], ['Triple glazing', 3, 3]];   // label, better glazing, worse glazing (rows of GLAZ)
const QEXP = ['Sheltered', 'Normal', 'Exposed'];
/* quick form: guesses the walls, windows, loft and floor, once on the good side and once on the poor side */
function quickParams(r, worse) {
  const L = tlNum(r.l) || 0, W = tlNum(r.w) || 0, H = tlNum(r.h) || 0, e = +r.exposure || 0, w = QWIN[+r.window] || QWIN[1];
  const ext = e === 0 ? L : e === 1 ? L + W : L + 2 * W;
  return { ext, win: Math.max(1, ext * H * (worse ? 0.25 : 0.15)), wall: worse ? 1 : 2, glaz: worse ? w[2] : w[1], roof: worse ? 2 : 0, floor: worse ? 2 : 0, ach: (tlNum(r.ach) || 0) * (worse ? 1.2 : 0.9) };
}
function roomCalc(r) {
  if (r.quick) {
    const hi = roomCore(r, quickParams(r, true)), lo = roomCore(r, quickParams(r, false));
    return hi && lo ? { ...hi, lo: lo.watts } : null;   // sized on the higher figure
  }
  return roomCore(r, { ext: tlNum(r.ext) || 0, win: tlNum(r.win) || 0, wall: +r.wall, glaz: +r.glaz, roof: +r.roof, floor: +r.floor, ach: achOf(r) });
}
/* catalogue radiators are rated at mean water 70°C with the room at 20°C (delta T 50); output scales with delta T^1.3 */
function radEquiv(watts, roomT) {
  const s = hlSys(), mean = (s.flow + s.ret) / 2, dT = mean - roomT;
  if (!(dT > 0)) return null;
  const factor = Math.pow(dT / 50, 1.3);
  return { dT, factor, rated: watts / factor };
}
function roomResHtml(r, i) {
  const c = roomCalc(r); if (!c) return `<div id="tlRoomRes-${i}" class="small muted">Fill in the room size and temperatures.</div>`;
  const re = radEquiv(c.watts, tlNum(r.temp));
  return `<div id="tlRoomRes-${i}" class="tlrow"><div class="row sp"><span>Heat loss</span><b>${c.lo !== undefined ? Math.round(c.lo) + ' to ' : ''}${Math.round(c.watts)} W</b></div>
    <div class="small muted">${c.lo !== undefined ? 'A range, from well insulated to poorly insulated. Sizes below use the higher figure.' : `Walls, windows, floor and roof ${Math.round(c.fab)} W · draughts and ventilation ${Math.round(c.vent)} W`}</div>
    <div class="row sp" style="margin-top:6px"><span>Radiator needed at your temperatures</span><b>${Math.round(c.watts)} W</b></div>
    <div class="row sp"><span>Radiator ΔT (mean water − room)</span><b>${re ? tlFmt(re.dT, 0) + '°C' : '–'}</b></div>
    <div class="row sp"><span>Catalogue size (ΔT50) to buy</span><b>${re ? Math.round(re.rated) + ' W' : '–'}</b></div>${TL.work ? heatWork(r) : ''}</div>`;
}
function heatSums() {
  let tot = 0, rated = 0;
  TL.heat.rooms.forEach(r => { const c = roomCalc(r); if (!c) return; tot += c.watts; const re = radEquiv(c.watts, tlNum(r.temp)); if (re) rated += re.rated; });
  return { tot, rated };
}
function heatTotals() {
  const h = TL.heat, r = heatSums(), f = tlNum(h.factor) || 1.5, s = hlSys();
  if (!h.rooms.length) return '<p class="muted">Add a room to start.</p>';
  const mean = (s.flow + s.ret) / 2;
  return `<div class="row sp"><span>Whole-house heat loss</span><b>${tlFmt(r.tot / 1000, 2)} kW</b></div>
    <div class="row sp"><span>Radiators to fit (catalogue ΔT50)</span><b>${tlFmt(r.rated / 1000, 2)} kW</b></div>
    <div class="row sp"><span class="muted">Water: ${s.flow}°C flow, ${s.ret}°C return (mean ${tlFmt(mean, 1)}°C)</span><span></span></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:10px 0">
    <div class="row sp"><span>Boiler, rule of thumb (radiators at your temperatures × ${tlFmt(f, 1)})</span><b>${tlFmt(r.tot * f / 1000, 1)} kW</b></div>
    <div class="row sp"><span>Boiler, from the heat loss alone</span><b>${tlFmt(r.tot / 1000, 1)} kW</b></div>
    <p class="small muted" style="margin:8px 0 0">Add hot water demand if it is a system or regular boiler with a cylinder. A combi is sized for its hot water output as well.</p>`;
}
function roomForm(r, i) {
  const sel = (k, list) => `<select data-tl-sel="heat.rooms.${i}.${k}">${list.map((x, j) => `<option value="${j}" ${String(r[k]) === String(j) ? 'selected' : ''}>${esc(x[0])}</option>`).join('')}</select>`;
  const n = (k, label, ph) => `<div class="grow f"><span>${label}</span><input data-tl-in="heat.rooms.${i}.${k}" type="text" inputmode="decimal" value="${esc(r[k])}" ${ph ? `placeholder="${ph}"` : ''} autocomplete="off"></div>`;
  return `<div class="card tlroom">
    <div class="row sp"><div class="grow f" style="margin:0"><span>Room</span><select data-tl-sel="heat.rooms.${i}.type">${Object.keys(ROOMT).map(k => `<option ${r.name === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></div>
      <button type="button" class="btn ghost" style="margin-left:8px" data-tl="rmRoom" data-v="${i}">Remove</button></div>
    ${r.quick ? '' : `<div class="row">${n('temp', 'Room temperature (°C)')}<div class="grow f"><span>Draughts</span><select data-tl-sel="heat.rooms.${i}.draught">${DRAUGHT.map(([v, l]) => `<option value="${v}" ${String(r.draught || '1') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>`}
    <div class="row">${n('l', 'Length (m)')}${n('w', 'Width (m)')}${n('h', 'Height (m)')}</div>
    ${r.quick ? `<div class="f"><span>Sheltered or exposed</span><select data-tl-sel="heat.rooms.${i}.exposure">${QEXP.map((x, j) => `<option value="${j}" ${String(r.exposure) === String(j) ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="f"><span>Window type</span><select data-tl-sel="heat.rooms.${i}.window">${QWIN.map((x, j) => `<option value="${j}" ${String(r.window) === String(j) ? 'selected' : ''}>${x[0]}</option>`).join('')}</select></div>
    <button type="button" class="btn ghost" data-tl="moreDetail" data-v="${i}">Enter the walls, windows and loft myself</button>` : `<div class="row">${n('ext', 'Outside wall length (m)')}${n('win', 'Window and door area (m²)')}</div>
    <div class="f"><span>Outside wall type</span>${sel('wall', WALLS)}</div>
    <div class="f"><span>Glazing</span>${sel('glaz', GLAZ)}</div>
    <div class="f"><span>Above the room</span>${sel('roof', ROOFS)}</div>
    <div class="f"><span>Below the room</span>${sel('floor', FLOORS)}</div>`}`;
}
function heatView() {
  const h = TL.heat, custom = h.sys === 'custom';
  return `<h1>Heat loss and radiators</h1>${sameBox()}
    <p class="small muted" style="margin-top:0">Room by room. Radiator sizes change with the water temperature: pick the system, or type your own flow and return.</p>
    <div class="card">
      <div class="f"><span>Heating system</span><select data-tl-sel="heat.sys">${Object.keys(SYSTEMS).map(k => `<option value="${k}" ${h.sys === k ? 'selected' : ''}>${esc(SYSTEMS[k][0])}</option>`).join('')}</select></div>
      ${custom ? `<div class="row"><div class="grow f"><span>Flow (°C)</span><input data-tl-in="heat.flow" type="text" inputmode="decimal" value="${esc(h.flow)}" autocomplete="off"></div><div class="grow f"><span>Return (°C)</span><input data-tl-in="heat.ret" type="text" inputmode="decimal" value="${esc(h.ret)}" autocomplete="off"></div></div>` : ''}
      <details class="small" style="margin-top:8px"><summary class="muted">Outside temperature and boiler allowance (normally leave as they are)</summary>
      <div class="row"><div class="grow f"><span>Coldest outside temperature (°C)</span><input data-tl-in="heat.outside" type="text" inputmode="decimal" value="${esc(h.outside)}" autocomplete="off"></div>
        <div class="grow f"><span>Boiler allowance ×</span><input data-tl-in="heat.factor" type="text" inputmode="decimal" value="${esc(h.factor)}" autocomplete="off"></div></div>
      </details>
    </div>
    <div id="tlRooms">${h.rooms.map((r, i) => roomForm(r, i) + roomResHtml(r, i) + '</div>').join('')}</div>
    <button type="button" class="btn gold block" data-tl="addRoom">+ Add a room</button>
    <h2>Totals</h2><div class="card" id="tlHeatTot">${heatTotals()}</div>${workBtn()}
    <p class="small muted">An estimate using typical U-values and the room-by-room method. It ignores heat flow through internal walls and assumes neighbouring rooms are at a similar temperature. Check against a full heat loss calculation for new systems and heat pumps.</p>`;
}

/* ---------- report: everything you have calculated, on one PDF ---------- */
function tlSections() {
  const out = [], f2 = (n, d = 1) => tlFmt(n, d);
  /* gas rate */
  const gs = calcState('tool-gas'), g = gasCalc(gs);
  if (g) out.push({ id: 'gas', title: 'Gas rate (meter test)', items: [{ t: 'kv', bold: ['Heat input, net'], rows: [['Meter', gs.unit === 'ft³' ? 'Imperial (ft³)' : 'Metric (m³)'], ['Volume used', (calcVol(gs) ?? '–') + ' ' + gs.unit], ['Time taken', gs.secs + ' (' + f2(calcSecs(gs.secs), 1) + ' s)'], ['Calorific value', gs.cv + ' MJ/m³'], ['Gas rate', f2(g.m3h, 3) + ' m³/h'], ['Heat input, gross', f2(g.gross, 1) + ' kW'], ['Heat input, net', f2(g.net, 1) + ' kW']] }] });
  /* pipe sizing */
  const many = mpGet().on, pc = !many && pipeCalc();
  if (many && TL.used.pipe) { const sec = mpReport(); if (sec) out.push(sec); }
  if (pc && TL.used.pipe) { const p = TL.pipe; out.push({ id: 'pipe', title: 'Gas pipe sizing', items: [
    { t: 'kv', rows: [...(pc.basis === 'rate' ? [] : [['Heat input (' + pc.basis + ')', f2(pc.kw, 1) + ' kW']]), ['Gas rate needed', f2(pc.flow, 2) + ' m³/h'], ['Pipe length', p.len + ' m'], ['Fittings', `${p.f.b90 || 0} × 90° bend, ${p.f.e90 || 0} × 90° elbow, ${p.f.b45 || 0} × 45° bend, ${p.f.tin || 0} × tee in, ${p.f.tout || 0} × tee out`], ['Allowed pressure drop', f2(pc.dpMax, 1) + ' mbar'], ['Smallest pipe that works', pc.best ? pc.best.n : 'None of the sizes listed']], bold: ['Smallest pipe that works'] },
    { t: 'table', head: ['Pipe', 'Run + fittings', 'Capacity', 'Drop at your flow', 'Result'], w: [30, 26, 28, 34, 24], a: ['l', 'r', 'r', 'r', 'l'], rows: pc.rows.map(r => [r.n, f2(r.eqL, 1) + ' m', f2(r.cap, 2) + ' m³/h', f2(r.drop, 2) + ' mbar', r.ok ? 'Big enough' : 'Too small']) },
    ...(pc.steps.length ? [{ t: 'table', head: ['Step down to save pipe', 'Bigger pipe, nearest the meter', 'Then, for the rest'], w: [34, 46, 46], a: ['l', 'r', 'r'], rows: pc.steps.map(x => x.all ? [x.big, 'Whole run', '-'] : [x.big + ' to ' + x.small, tlFmt(x.x, 1) + ' m of ' + x.big, tlFmt(x.rest, 1) + ' m of ' + x.small]) }] : []),
    ...pipeWarnings(pc).map(text => ({ t: 'note', text })),
    { t: 'note', text: isLpg() ? 'LPG (propane). ' + (pc.basis === 'rate' ? 'Gas rate as entered in kg/h / 1.85 kg/m3. ' : (pc.basis === 'net' ? 'Net kW x 1.1 = gross kW. ' : '') + 'Gas rate = gross kW / 25.86 (93.1 MJ/m3). ') + 'Pressure loss from the BS 6891 Annex A formula (relative density 1.5), not checked against a published LPG table. Limit 2 mbar (BS 6891:2015 clause 5.4.2). Confirm the final size against BS 6891.' : 'Natural gas. ' + (pc.basis === 'rate' ? 'Gas rate as entered. ' : (pc.basis === 'net' ? 'Net kW x 1.11 = gross kW. ' : '') + 'Gas rate = gross kW / 10.76 (38.76 MJ/m3). ') + 'Capacities from the published BS 6891 copper pipe table, interpolated between lengths. Confirm the final size against BS 6891 / IGEM/UP/2.' }] }); }
  /* tightness test volume */
  const ic = ivCalc();
  if (ic && TL.iv.runs.some(r => tlNum(r.len) > 0)) { const v = TL.iv; out.push({ id: 'iv', title: 'Tightness test: installation volume (IGEM/UP/1B Edition 4)', items: [
    { t: 'table', head: ['Pipe run', 'Length', 'Volume'], w: [60, 30, 40], a: ['l', 'r', 'r'], rows: v.runs.filter(r => tlNum(r.len) > 0).map(r => { const p = IVPIPES.find(x => x[0] === r.pipe), per = p[2] === null ? tlNum(r.v) : p[2]; return [p[1], f2(tlNum(r.len), 1) + ' m', tlFmt(per * tlNum(r.len), 5) + ' m³']; }) },
    { t: 'kv', bold: ['Installation volume (IV)', 'Most the pressure may drop'], rows: [['Gas', IVGAS[v.gas]], ['Meter volume', tlFmt(ic.mv, 4) + ' m³'], ['Pipework', tlFmt(ic.pipe, 4) + ' m³'], ['Fittings allowance (10%)', tlFmt(ic.fit, 4) + ' m³'], ['Installation volume (IV)', tlFmt(ic.iv, 4) + ' m³ (' + f2(ic.iv * 1000, 1) + ' litres)'], ['Most the pressure may drop', ic.drop ? ic.drop + ' in 2 minutes' : 'IV over 0.035 m³: outside the scope of IGEM/UP/1B'], ['Purge volume (1.5 × IV)', tlFmt(ic.pv, 4) + ' m³'], ['Test pressure', v.gas === 'ng' ? '20 to 21 mbar' : v.gas === 'lpg' ? '37 mbar' : 'See the standard']] },
    { t: 'note', text: 'Let the pressure settle for 1 minute, then test for 2 minutes. New pipework, or pipework with no appliances connected: no pressure drop allowed. Any perceptible movement (0.25 mbar, or 0.2 mbar on a gauge reading to one decimal place) within the permissible drop means isolating every appliance and retesting the pipework alone with no drop allowed.' }] }); }
  /* heat loss */
  const h = TL.heat, rooms = h.rooms.map(r => ({ r, c: roomCalc(r) })).filter(x => x.c);
  if (rooms.length && TL.used.heat) { const sy = hlSys(), sm = heatSums(), fct = tlNum(h.factor) || 1.5; out.push({ id: 'heat', title: 'Heat loss and radiator sizing', items: [
    { t: 'kv', rows: [['Heating system', SYSTEMS[h.sys][0] + ': ' + sy.flow + '°C flow, ' + sy.ret + '°C return'], ['Outside design temperature', h.outside + '°C']] },
    { t: 'table', head: ['Room', 'Temp', 'Heat loss', 'Radiator needed', 'Catalogue size (ΔT50)'], w: [38, 16, 26, 32, 36], a: ['l', 'r', 'r', 'r', 'r'], rows: rooms.map(({ r, c }) => { const re = radEquiv(c.watts, tlNum(r.temp)); return [r.name + ' ' + r.l + '×' + r.w + '×' + r.h + ' m', r.temp + '°C', (c.lo !== undefined ? Math.round(c.lo) + ' to ' : '') + Math.round(c.watts) + ' W', Math.round(c.watts) + ' W', re ? Math.round(re.rated) + ' W' : '–']; }) },
    { t: 'kv', bold: ['Whole-house heat loss'], rows: [['Whole-house heat loss', f2(sm.tot / 1000, 2) + ' kW'], ['Radiators to fit (catalogue ΔT50)', f2(sm.rated / 1000, 2) + ' kW'], ['Boiler, rule of thumb (× ' + f2(fct, 1) + ')', f2(sm.tot * fct / 1000, 1) + ' kW']] },
    { t: 'note', text: 'An estimate using typical U-values and the room-by-room method. Check against a full heat loss calculation for new systems and heat pumps.' }] }); }
  return out.concat(typeof xtSections === 'function' ? xtSections() : [], typeof otSections === 'function' ? otSections() : []);
}
const tlPicked = () => tlSections().filter(x => !(TL.skip && TL.skip[x.id]));
function tlPickBox() {
  const all = tlSections(); if (!all.length) return '<p class="small muted" style="margin:0 0 10px">Do a calculation first, then tick which results you want on the report.</p>';
  const skip = TL.skip || {};
  return `<div class="f"><span>Results to include</span>
    <div class="row" style="margin-bottom:6px"><button type="button" class="btn ghost grow" data-tl="pickAll">Select all</button><button type="button" class="btn ghost grow" style="margin-left:8px" data-tl="pickNone">Select none</button></div>
    ${all.map(x => `<label class="tlsame" style="margin-bottom:6px"><input type="checkbox" data-tl-pick="${x.id}" ${skip[x.id] ? '' : 'checked'}> <span>${esc(x.title.replace(/:.*|\(.*/, '').trim())}</span></label>`).join('')}</div>`;
}
async function tlMakeReport() {
  const secs = tlPicked(); if (!secs.length) { toast('Nothing calculated yet, or no results ticked'); return; }
  toast('Creating PDF…');
  try {
    const blob = await buildToolsPdf(secs, TL.prop, settings), nm = (TL.prop.name || 'Calculations').replace(/[^\w ]+/g, '').trim() || 'Calculations';
    ui.toolPdf = { blob, name: `Calculation report - ${nm} ${todayISO()}.pdf` }; tlRepaint(); toast('Report ready: tap Open report');
  } catch (e) { console.error(e); toast('Could not create the PDF: ' + e.message); }
}
async function tlSharePdf(p) {
  p = p || ui.toolPdf; if (!p) return; const file = new File([p.blob], p.name, { type: 'application/pdf' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: p.name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(p.blob); a.download = p.name; document.body.appendChild(a); a.click(); a.remove();
}


/* ---------- reports kept on the customer ---------- */
function tlSaveReport() {
  const cu = customers.find(x => x.id === TL.prop.cid); if (!cu) { toast('Open Tools from a customer to save a report on their card'); return; }
  const secs = tlPicked(); if (!secs.length) { toast('Nothing calculated yet, or no results ticked'); return; }
  cu.reports = [{ id: uid(), date: todayISO(), prop: { name: TL.prop.name, addr: TL.prop.addr, phone: TL.prop.phone, email: TL.prop.email }, sections: secs }].concat(cu.reports || []);
  cu.updated = Date.now(); cu._dirty = true; saveCustomers(); syncAll(); toast('Saved on ' + cu.name + "'s card");
}
function custReports(c) {
  const l = c.reports || []; if (!l.length) return '';
  return `<h2>Calculation reports (${l.length})</h2>` + l.map(r => `<div class="item"><div class="t">${esc(ukDate(r.date))} · ${esc((r.prop.addr || '').split('\n')[0] || 'No address')}</div>
    <div class="s">${esc(r.sections.map(x => x.title.replace(/:.*|\(.*/, '').trim()).join(', '))}</div>
    <div class="row" style="margin-top:8px"><button type="button" class="btn grow" data-act="repOpen" data-id="${r.id}">Open / share PDF</button><button type="button" class="btn ghost" data-act="repDel" data-id="${r.id}">Delete</button></div></div>`).join('');
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act="repOpen"],[data-act="repDel"]'); if (!b) return;
  const cu = customers.find(x => x.id === (ui.cust && ui.cust.id)); const r = cu && (cu.reports || []).find(x => x.id === b.dataset.id); if (!r) return;
  if (b.dataset.act === 'repDel') {
    if (!confirm('Delete this saved report?')) return;
    cu.reports = cu.reports.filter(x => x.id !== r.id); cu.updated = Date.now(); cu._dirty = true; saveCustomers(); syncAll(); tlRepaint(); return;
  }
  try { toast('Creating PDF…'); const blob = await buildToolsPdf(r.sections, r.prop, settings); await tlSharePdf({ blob, name: `Calculation report - ${(r.prop.name || 'Customer').replace(/[^\w ]+/g, '')} ${r.date}.pdf` }); }
  catch (err) { console.error(err); toast('Could not create the PDF: ' + err.message); }
});


/* customer and property pickers for the report */
const tlHit = (q, hay) => { const t = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); const h = hay.toLowerCase().replace(/\s+/g, ' '); return t.length && t.every(x => h.includes(x)); };
function tlCustSug(q) {
  if (!String(q || '').trim()) return '';
  const l = customers.filter(c => tlHit(q, [c.name, c.phone, c.email, c.billing, (c.properties || []).join(' ')].join(' '))).slice(0, 6);
  return l.length ? l.map(c => `<button type="button" class="item" style="display:block;width:100%;text-align:left;margin-top:6px" data-tl="pickCust" data-v="${c.id}"><div class="t">${esc(c.name)}</div><div class="s">${esc([c.phone, addrFirst((c.properties || [])[0] || '')].filter(Boolean).join(' · ') || 'No details')}</div></button>`).join('') : '';
}
function tlAddrSug(q) {
  if (!String(q || '').trim() || TL.prop.cid) return '';
  const l = []; customers.forEach(c => (c.properties || []).forEach((p, i) => { if (tlHit(q, p)) l.push({ c, p, i }); }));
  return l.slice(0, 6).map(x => `<button type="button" class="item" style="display:block;width:100%;text-align:left;margin-top:6px" data-tl="pickProp" data-v="${x.c.id}|${x.i}"><div class="t">${esc(addrLine(x.p))}</div><div class="s">${esc(x.c.name)}</div></button>`).join('');
}
function tlAddrBox() {
  const c = customers.find(x => x.id === TL.prop.cid), ps = c ? (c.properties || []).filter(Boolean) : [];
  const typed = !ps.length || TL.prop.other || (TL.prop.addr && !ps.includes(TL.prop.addr));
  return `<div class="f"><span>Property address${ps.length ? '' : ' (type to search your customers’ properties)'}</span>
    ${ps.length ? `<select data-tl-sel-prop="1">${ps.map(p => `<option value="${esc(p)}" ${p === TL.prop.addr && !typed ? 'selected' : ''}>${esc(addrLine(p))}</option>`).join('')}<option value="__other__" ${typed ? 'selected' : ''}>Another address (type it)</option></select>` : ''}
    ${typed ? `<textarea data-tl-in="prop.addr" rows="2" autocomplete="off" ${ps.length ? 'style="margin-top:8px"' : ''}>${esc(TL.prop.addr)}</textarea>` : ''}
    <div id="tlAddrSug">${typed && !ps.length ? tlAddrSug(TL.prop.addr) : ''}</div></div>`;
}

/* ---------- screens ---------- */
function renderTools(v) {
  if (typeof CLOUD !== 'undefined' && CLOUD.locked()) { v.innerHTML = `<h1>Tools</h1><div class="notice err">Your subscription has ended, so the calculators and reports are switched off. Your saved records are still here to view, download and export.<div style="height:8px"></div><button class="btn gold block" data-act="billing">Subscribe to continue</button></div>`; return; }
  const t = ui.tool || 'menu';
  if (t === 'gas') {
    const s = calcState('tool-gas'); if (s.open === false && !s._seen) { s.open = true; s._seen = true; }
    v.innerHTML = `<h1>Gas rate</h1>${sameBox()}<p class="small muted" style="margin-top:0">Time the meter for a gas rate and heat input without making a certificate.</p>${calcPanel('tool-gas', '')}<div id="tlGasWork">${TL.work ? gasWork() : ''}</div>${workBtn()}
      <div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>`;
  } else if (t === 'pipe') {
    v.innerHTML = pipeView() + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else if (t === 'iv') {
    v.innerHTML = ivView() + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else if (typeof OT_VIEW !== 'undefined' && OT_VIEW[t]) {
    v.innerHTML = OT_VIEW[t]() + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else if (typeof XT_VIEW !== 'undefined' && XT_VIEW[t]) {
    v.innerHTML = XT_VIEW[t]() + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else if (QK_TOOLS.some(x => x[0] === t)) {
    v.innerHTML = qkView(t) + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else if (t === 'binfo') {
    v.innerHTML = biView() + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else if (t === 'man') {
    v.innerHTML = mnView() + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else if (t === 'heat') {
    if (!TL.heat.rooms.length) { TL.heat.rooms.push(newRoom()); tlSave(); }
    v.innerHTML = heatView() + '<div style="height:10px"></div><button class="btn ghost block" data-tl="go" data-v="menu">Back to tools</button>';
  } else {
    const use = tlUse(), fav = tlFav(), list = [['gas', 'Gas rate calculator'], ['pipe', 'Gas pipe sizing'], ['iv', 'Tightness test volume (new regs)'], ['heat', 'Heat loss and radiator sizing'], ['man', 'Boiler manual search'], ['binfo', 'Boiler information']].concat(typeof XT_TOOLS !== 'undefined' ? XT_TOOLS.slice(1) : [], QK_TOOLS, typeof XT_TOOLS !== 'undefined' ? XT_TOOLS.slice(0, 1) : [], typeof OT_TOOLS !== 'undefined' ? OT_TOOLS : [])
      .filter(x => toolOn(x[0])).map((x, i) => ({ k: x[0], l: x[1], n: use[x[0]] || 0, f: !!fav[x[0]], i })).sort((a, b) => ((b.k === 'man') * 2 + (b.k === 'binfo')) - ((a.k === 'man') * 2 + (a.k === 'binfo')) || (b.f ? 1 : 0) - (a.f ? 1 : 0) || b.n - a.n || a.i - b.i);
    v.innerHTML = `<h1>Tools</h1><p class="small muted" style="margin-top:0">Quick calculators for the van. None of these makes a certificate. Tap the heart to pin one to the top. After that, the ones you use most come first.</p>
      ${list.map(x => `<div class="item crow" style="padding:0;margin-bottom:10px"><button type="button" class="btn grow toolbtn" style="flex:1" data-tl="go" data-v="${x.k}">${x.l}</button><button type="button" class="heart ${x.f ? 'on' : ''}" data-tl="favTool" data-v="${x.k}" aria-label="${x.f ? 'Unpin' : 'Pin to the top'}">${x.f ? '♥' : '♡'}</button></div>`).join('')}
 <h2>Report</h2>
      <div class="card">
        <div class="f"><span>Customer (type to search)</span><input data-tl-in="prop.name" type="text" value="${esc(TL.prop.name)}" placeholder="Name, phone or address" autocomplete="off"><div id="tlCustSug">${tlCustSug(TL.prop.cid ? '' : TL.prop.name)}</div></div>
        ${tlAddrBox()}
        ${tlPickBox()}
        <button type="button" class="btn gold block" data-tl="mkPdf">Create PDF report</button>
        ${ui.toolPdf ? `<div style="height:8px"></div><button type="button" class="btn gold block" data-tl="opPdf">Open report</button><div style="height:8px"></div><button type="button" class="btn block" data-tl="shPdf">Share or save</button>` : ''}
        ${TL.prop.cid ? `<div style="height:8px"></div><button type="button" class="btn block" data-tl="svRep">Save these results on ${esc(TL.prop.name)}'s card</button>` : ''}
        <div style="height:8px"></div><button type="button" class="btn ghost block" data-tl="newProp">Start a new property (clear everything)</button>
        <small class="muted">Only the results ticked above go in the report.</small>
      </div>
      <div style="height:10px"></div>${ui.toolBack === 'custEdit' ? '<button class="btn ghost block" data-tl="backCust">Back to the customer</button>' : '<button class="btn ghost block" data-nav="home">Back</button>'}`;
  }
}
const toolOn = k => (typeof doesGas === 'function' && !doesGas() && ['gas', 'pipe', 'iv'].includes(k)) ? false : (typeof OT_IDS !== 'undefined' && OT_IDS.includes(k) && typeof doesOil === 'function' && !doesOil()) ? false : settings['tool' + k[0].toUpperCase() + k.slice(1)] !== 'off';
function toolsForCustomer(c) {
  const same = TL.prop.cid === c.id;
  if (!same) { TL = TL_DEFAULT(); ui.toolPdf = null; try { delete ui.calc['tool-gas']; } catch (e) { } }
  const props = (c.properties || []).filter(Boolean);
  TL.prop.cid = c.id; TL.prop.name = c.name || ''; TL.prop.phone = c.phone || ''; TL.prop.email = c.email || '';
  if (!same || !TL.prop.addr) TL.prop.addr = props[0] || c.billing || '';
  TL.prop.same = true;
  tlSave(); ui.toolBack = 'custEdit'; ui.tool = 'menu'; ui.view = 'tools'; render(); window.scrollTo(0, 0);
}

/* ---------- events (kept separate from the main app handlers) ---------- */
function tlSet(path, val) {
  if (/^(pipe|heat)\./.test(path)) TL.used[path.split('.')[0]] = 1;
  if (path.startsWith('multi.')) TL.used.pipe = 1;
  if (path.startsWith('xt.')) TL.used['x' + path.split('.')[1]] = 1;
  if (path.startsWith('ot.')) { const sg = path.split('.')[1]; TL.used[sg === 'opipe' ? 'opipe' : 'o' + sg] = 1; }
  const k = path.split('.'); let o = TL; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = val; tlSave();
}
function tlRepaint() { const y = window.scrollY; render(); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tl]'); if (!b || ui.view !== 'tools') return;
  const a = b.dataset.tl, v = b.dataset.v;
  if (a === 'go') { if (v !== 'menu') tlCount(v); if (ui.bi) ui.bi.id = ''; ui.tool = v; render(); window.scrollTo(0, 0); }
  else if (a === 'favTool') { const f = tlFav(); if (f[v]) delete f[v]; else f[v] = 1; try { localStorage.setItem('omb_toolfav', JSON.stringify(f)); } catch (e) { } tlRepaint(); }
  else if (a === 'addRun') { TL.iv.runs.push({ pipe: 'cu22', len: '', v: '' }); tlSave(); tlRepaint(); }
  else if (a === 'rmRun') { TL.iv.runs.splice(+v, 1); tlSave(); tlRepaint(); }
  else if (a === 'pickCust') { const c = customers.find(x => x.id === v); if (c) { TL.prop.cid = c.id; TL.prop.name = c.name || ''; TL.prop.phone = c.phone || ''; TL.prop.email = c.email || ''; const ps = (c.properties || []).filter(Boolean); TL.prop.addr = ps[0] || c.billing || ''; TL.prop.other = false; tlSave(); tlRepaint(); } }
  else if (a === 'pickProp') { const [id, ix] = v.split('|'), c = customers.find(x => x.id === id); if (c) { TL.prop.cid = c.id; TL.prop.name = c.name || ''; TL.prop.phone = c.phone || ''; TL.prop.email = c.email || ''; TL.prop.addr = (c.properties || [])[+ix] || ''; TL.prop.other = false; tlSave(); tlRepaint(); } }
  else if (a === 'backCust') { ui.view = 'custEdit'; render(); window.scrollTo(0, 0); }
  else if (a === 'toggleWork') { TL.work = !TL.work; tlSave(); tlRepaint(); }
  else if (a === 'pickAll') { TL.skip = {}; ui.toolPdf = null; tlSave(); tlRepaint(); }
  else if (a === 'pickNone') { TL.skip = {}; tlSections().forEach(x => { TL.skip[x.id] = true; }); ui.toolPdf = null; tlSave(); tlRepaint(); }
  else if (a === 'mkPdf') tlMakeReport();
  else if (a === 'opPdf') { if (ui.toolPdf) { const w = window.open(URL.createObjectURL(ui.toolPdf.blob), '_blank'); if (!w) toast('Tap Open report again, or use Share or save'); } }
  else if (a === 'shPdf') tlSharePdf();
  else if (a === 'svRep') tlSaveReport();
  else if (a === 'newProp') { if (!confirm('Clear all the calculators and the customer details?')) return; const k = TL.prop.same; TL = TL_DEFAULT(); TL.prop.same = k; tlSave(); ui.toolPdf = null; try { delete ui.calc['tool-gas']; } catch (e) { } tlRepaint(); toast('Cleared'); }
  else if (a === 'svToEv') { const c = svCalc(), n = c.tot > 0 ? c.tot : c.quick; if (n > 0) { qkGet().sys = String(Math.round(n)); tlSave(); ui.tool = 'vessel'; render(); window.scrollTo(0, 0); toast('System water filled in'); } }
  else if (a === 'pipeBasis') { TL.used.pipe = 1; TL.pipe.basis = v; tlSave(); tlRepaint(); }
  else if (a === 'pipeGas') { TL.used.pipe = 1; const was = String(pgDp()); TL.pipe.gas = v === 'lpg' ? 'lpg' : 'ng'; if (String(TL.pipe.dp) === was) TL.pipe.dp = String(pgDp()); const m = mpGet(); if (String(m.dp) === was) m.dp = String(pgDp()); tlSave(); tlRepaint(); }
  else if (a === 'addRoom') { TL.used.heat = 1; TL.heat.rooms.push(newRoom()); tlSave(); tlRepaint(); }
  else if (a === 'moreDetail') { const r = TL.heat.rooms[+v], q = quickParams(r, true); Object.assign(r, { ext: String(+q.ext.toFixed(1)), win: String(+q.win.toFixed(1)), wall: String(q.wall), glaz: String(q.glaz), roof: String(q.roof), floor: String(q.floor), quick: '' }); tlSave(); tlRepaint(); }
  else if (a === 'rmRoom') { TL.heat.rooms.splice(+v, 1); tlSave(); tlRepaint(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="toolsOpen"]'); if (!b) return;
  if (TL.prop.cid && ui.view !== 'tools') { TL = TL_DEFAULT(); ui.toolPdf = null; try { delete ui.calc['tool-gas']; } catch (x) { } tlSave(); }   // left over from a customer: start clean from the front page
  if (ui.bi) ui.bi.id = ''; ui.toolBack = ''; ui.tool = 'menu'; ui.view = 'tools'; render(); window.scrollTo(0, 0);
});
document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.calc && ui.view === 'tools') setTimeout(() => { const el = document.getElementById('tlGasWork'); if (el) el.innerHTML = TL.work ? gasWork() : ''; }, 0);
  const t = e.target, p = t.dataset && t.dataset.tlIn; if (!p || ui.view !== 'tools') return;
  tlSet(p, t.value); if (p === 'pipe.kw' || p === 'pipe.rate') delete TL.note.pipe;
  if (p === 'prop.name') { const c = customers.find(x => x.name === t.value); TL.prop.cid = c ? c.id : ''; if (c && !TL.prop.addr) TL.prop.addr = (c.properties || [])[0] || ''; TL.prop.phone = c ? c.phone || '' : ''; TL.prop.email = c ? c.email || '' : ''; tlSave(); }
  if (p === 'prop.name') { const el = document.getElementById('tlCustSug'); if (el) el.innerHTML = tlCustSug(TL.prop.cid ? '' : t.value); }
  if (p === 'prop.addr') { const el = document.getElementById('tlAddrSug'); if (el) el.innerHTML = tlAddrSug(t.value); }
  if (p.startsWith('prop.')) return;
  if (p.startsWith('xt.')) { const el = document.getElementById('tlXtRes'); if (el && typeof XT_RES !== 'undefined' && XT_RES[ui.tool]) el.innerHTML = XT_RES[ui.tool](); }
  else if (p.startsWith('ot.')) { const el = document.getElementById('tlOtRes'); if (el && OT_RES[ui.tool]) el.innerHTML = OT_RES[ui.tool](); }
  else if (p.startsWith('pipe.')) { const el = document.getElementById('tlPipeRes'); if (el) el.innerHTML = pipeResHtml(); }
  else if (p.startsWith('multi.')) { const el = document.getElementById('tlMultiRes'); if (el) el.innerHTML = mpResHtml(); }
  else if (p.startsWith('iv.')) { const el = document.getElementById('tlIvRes'); if (el) el.innerHTML = ivResHtml(); }
  else if (p.startsWith('heat.')) {
    const m = p.match(/^heat\.rooms\.(\d+)\./);
    const paint = i => { const el = document.getElementById('tlRoomRes-' + i); if (el) el.outerHTML = roomResHtml(TL.heat.rooms[i], i); };
    if (m) paint(+m[1]); else TL.heat.rooms.forEach((r, i) => paint(i));
    const tt = document.getElementById('tlHeatTot'); if (tt) tt.innerHTML = heatTotals();
  }
});
document.addEventListener('change', e => {
  if (e.target.dataset && e.target.dataset.tlSelProp && ui.view === 'tools') { if (e.target.value === '__other__') { TL.prop.other = true; TL.prop.addr = ''; } else { TL.prop.other = false; TL.prop.addr = e.target.value; } tlSave(); tlRepaint(); return; }
  const pk = e.target.dataset && e.target.dataset.tlPick; if (pk && ui.view === 'tools') { TL.skip = TL.skip || {}; if (e.target.checked) delete TL.skip[pk]; else TL.skip[pk] = true; ui.toolPdf = null; tlSave(); tlRepaint(); return; }
  const ck = e.target.dataset && e.target.dataset.tlChk; if (ck && ui.view === 'tools') { tlSet(ck, e.target.checked); tlRepaint(); return; }
  const t = e.target, p = t.dataset && t.dataset.tlSel; if (!p || ui.view !== 'tools') return;
  const m = p.match(/^heat\.rooms\.(\d+)\.type$/);
  if (m) { TL.used.heat = 1; const r = TL.heat.rooms[+m[1]], d = ROOMT[t.value]; r.name = t.value; if (d) { r.temp = String(d[0]); r.ach = String(d[1]); } }
  else tlSet(p, t.value);
  tlSave(); tlRepaint();
});

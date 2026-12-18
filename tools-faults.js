/* Fault code lookup and data plate reader.
   Fault codes: only codes taken from a manufacturer's manual or the manufacturer's own website, with the source named on
   every list. Meanings are kept short and in plain English; the manual's wording and remedies are not copied.
   A make or model with no list here has no list on purpose: never fill a gap from memory or a third-party site. */
'use strict';
const FC_LIST = [
  { id: 'wb-8000life-r', make: 'Worcester Bosch', name: 'Greenstar 8000 Life regular (GR8300iW 30 R to 50 R)', range: /8000 Life/i, type: /Regular/i,
    src: 'Worcester Greenstar 8000 Life regular boiler installation and maintenance instructions 6720883866 (2021/09), section 10.1.2 Fault code table, pages 62 to 64',
    key: 'O = operating code (normal running). B = blocking: the boiler shuts down and starts again by itself once the fault clears. V = locking: the boiler stays off until it is reset. W = shown in the manual\'s table, not explained on the page read.',
    codes: [['200', 'O', 'Boiler in heating mode'], ['201', 'O', 'Boiler in hot water mode'], ['202', 'O', 'Boiler in anti-cycle mode'], ['203', 'O', 'Standby, no heat demand'],
      ['204', 'O', 'Primary water temperature higher than set'], ['208', 'O', 'Chimney sweep (flue test) demand'], ['224', 'V', 'Safety temperature limiter has tripped'],
      ['227', 'V', 'No flame signal after ignition'], ['228', 'V', 'Flame signal with no flame present'], ['305', 'O', 'Hot water anti-cycle mode'],
      ['306', 'V', 'Flame signal after the gas supply has closed'], ['360', 'V', 'Code plug not compatible'], ['815', 'W', 'Low loss header temperature sensor faulty'],
      ['1010', 'O', 'No BUS communication (EMS bus cable wrong or damaged)'], ['1017', 'W', 'Water pressure too low'], ['1021', 'B', 'Hot water temperature sensor faulty'],
      ['1037', 'W', 'Outside temperature sensor faulty'], ['1065', 'B', 'Pressure sensor faulty or not connected'], ['1068', 'W', 'Outside temperature sensor faulty'],
      ['1073', 'W', 'Flow temperature sensor short circuit'], ['1074', 'W', 'No signal from the flow temperature sensor'], ['1075', 'W', 'Heat exchanger (heating block) temperature sensor short circuit'],
      ['1076', 'W', 'No signal from the heat exchanger (heating block) temperature sensor'], ['2920', 'V', 'Fault in flame monitoring'], ['2924', 'V', 'No feedback from the modulating gas valve, or gas valve relay fault'],
      ['2925', 'V', 'Feedback from the modulating gas valve too low'], ['2927', 'B', 'Flame lost while the burner was running'], ['2946', 'V', 'Wrong code plug detected'],
      ['2948', 'B', 'No flame signal at low output'], ['2950', 'B', 'No flame signal after the start sequence'], ['2963', 'B', 'Flow or heat exchanger sensor reading out of range'],
      ['2964', 'B', 'Flow through the heat exchanger too low'], ['2965', 'B', 'Flow temperature too high'], ['2966', 'B', 'Flow temperature in the heat exchanger rising too fast'],
      ['2967', 'B', 'Difference between flow and heat exchanger sensors too great'], ['2970', 'B', 'Heating system pressure dropping too fast'], ['2971', 'B', 'System pressure too low']] },
  { id: 'vai-general', make: 'Vaillant', name: 'Any model (Vaillant website list)', range: /./, type: /./,
    src: 'Vaillant UK website, Boiler fault codes list (vaillant.co.uk/service/boiler-fault-codes). The page does not say which models each code applies to. F.22 and F.28 are also in the ecoTEC plus operating instructions 0020261390_01, Appendix C, page 19',
    url: 'https://www.vaillant.co.uk/service/boiler-fault-codes/',
    codes: [['F.0', '', 'Flow temperature sensor interrupted (open circuit)'], ['F.1', '', 'Return temperature sensor interrupted (open circuit)'], ['F.10', '', 'Flow temperature sensor short circuit'],
      ['F.11', '', 'Return temperature sensor short circuit'], ['F.12', '', 'Hot water connection temperature sensor short circuit'], ['F.13', '', 'Cylinder temperature sensor short circuit'],
      ['F.20', '', 'Safety thermal cut-out has operated'], ['F.22', '', 'Low water pressure in the system'], ['F.23', '', 'Difference between flow and return temperature too great'],
      ['F.24', '', 'Temperature rising too quickly'], ['F.25', '', 'Flue gas temperature too high'], ['F.27', '', 'Flame signal while the burner is off'],
      ['F.28', '', 'No flame signal during ignition'], ['F.29', '', 'Re-ignition after flame loss in operation failed'], ['F.32', '', 'Fan fault'],
      ['F.35', '', 'Air / flue pipe blocked'], ['F.52', '', 'Mass flow sensor fault'], ['F.53', '', 'Combustion regulation fault'], ['F.54', '', 'Gas supply fault (with F.28 or F.29)'],
      ['F.57', '', 'Boiler not burning correctly in comfort mode'], ['F.62', '', 'Flame switch-off detected late'], ['F.70', '', 'Device Specific Number (DSN) wrong, missing or not matching the coding resistor'],
      ['F.72', '', 'Flow and return sensor temperature difference not valid'], ['F.83', '', 'Little or no temperature rise at the flow or return sensor when the burner starts'],
      ['F.84', '', 'Flow and return sensor differences not plausible'], ['F.88', '', 'Electrical connection to the gas valve interrupted']] },
  { id: 'ideal-general', make: 'Ideal', name: 'Any model with L and F codes (Ideal website list)', range: /./, type: /./,
    src: 'Ideal Heating website, FAQ "What does my fault code mean?" (idealheating.com/support/faqs/boiler-fault-codes). The page does not say which models each code applies to. Newer models show these as F01, L02 and so on: check the model\'s own guide',
    url: 'https://idealheating.com/support/faqs/boiler-fault-codes',
    key: 'L codes are lockouts. F codes are faults. The display flashes the letter and the number.',
    codes: [['L1', '', 'Flow temperature overheat or no water flow'], ['L2', '', 'Flame loss or ignition lockout'], ['L3', '', 'No water flow'], ['L5', '', 'Reset too many times in 15 minutes'],
      ['L6', '', 'False flame lockout'], ['F1', '', 'Low pressure'], ['F2', '', 'Flame loss or ignition lockout'], ['F3', '', 'Fan fault'], ['F4', '', 'Flow thermistor'], ['F5', '', 'Return thermistor'],
      ['F6', '', 'Outside sensor fault'], ['F7', '', 'Low mains voltage'], ['F0', '', 'No water flow thermistor'], ['C2', '', 'BCC chip'], ['C0', '', 'BCC activation fault']] },
  { id: 'baxi-c2-user', make: 'Baxi', name: 'Baxi 600 Combi 2 and 800 Combi 2 (user manual codes only)', range: /(600|800) Combi 2/i, type: /./,
    src: 'Baxi 600 Combi 2 / 800 Combi 2 user manual 7838599-01, Troubleshooting, page 10. The full list is in the installation and servicing manual, which has not been added yet',
    codes: [['E.04.10', '', 'Frozen condensate pipe'], ['A.02.06', '', 'Boiler needs repressurising'], ['H.02.07', '', 'Boiler needs repressurising']] }
];
const FC_GAPS = 'No list yet for Potterton, Main, Intergas, Ariston or other makes with no manual on file. Always check the manual for the exact boiler: the same code can mean different things on different models.';
const fcNorm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fcState = () => ui.fc || (ui.fc = { make: '', set: '', q: '', mn: '' });
/* The lists read from the manuals (fault-data.js, about 300 KB) load in the background, and straight away when the
   fault codes are opened. They are kept offline with the rest of the app. */
let fcLoadP = null;
function fcLoad() {
  if (window.FC_MANUALS) return Promise.resolve();
  if (fcLoadP) return fcLoadP;
  fcLoadP = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'fault-data.js'; sc.onload = () => { fcAllC = null; ok(); }; sc.onerror = () => { fcLoadP = null; no(new Error('fault codes not loaded')); }; document.body.appendChild(sc); });
  return fcLoadP;
}
window.addEventListener('load', () => setTimeout(() => { fcLoad().catch(() => { }); }, 2500));
const FC_TYPES = { O: 'operating code', B: 'blocking', V: 'locking', M: 'service due', N: 'non-blocking', L: 'lockout, needs a reset', 'B/V': 'blocking or locking', 'B then V': 'blocking, then locking' };
let fcAllC = null;
function fcAll() {
  if (fcAllC) return fcAllC;
  const man = (window.FC_MANUALS || []).map(x => Object.assign({}, x, {
    man: 1, refs: x.src, src: x.src.length === 1 ? 'Installation manual ' + x.src[0][0] : 'Installation manuals: ' + x.src.map(r => r[1] + ', ' + r[0]).join('; '),
    key: [...new Set(x.codes.map(c => c[1]).filter(t => FC_TYPES[t]))].map(t => t + ' = ' + FC_TYPES[t]).join('. ')
  }));
  fcAllC = FC_LIST.concat(man);
  return fcAllC;
}
/* lists that fit a boiler card from the boiler library: the maker's own list for that range, then manuals that name the
   card's GC number, then manuals that name its range */
function fcFor(b) {
  const web = FC_LIST.filter(x => x.make === b.make && x.range.test(b.range + ' ' + b.model) && x.type.test(b.type || '') && x.range.source !== '.');
  const g = String(b.gc || '').replace(/\D/g, ''), r = fcNorm(b.range), man = (window.FC_MANUALS || []).filter(x => x.make === b.make);
  const byGc = g.length === 7 ? man.filter(x => x.g.includes(g)) : [];
  const ty = fcNorm(b.type), score = x => (fcNorm(x.name) === r ? 2 : 0) + (ty && x.t.includes(ty) ? 1 : 0);
  const byRange = r.length >= 4 ? man.filter(x => !byGc.includes(x) && x.t.includes(r)).sort((a, z) => score(z) - score(a)) : [];
  const out = web.concat(byGc, byRange);
  if (!out.length) out.push(...FC_LIST.filter(x => x.make === b.make && x.range.source === '.'));
  return out.slice(0, 4);
}
/* the model drop-down: one line per model (a list can cover several models); a model name found in two different
   lists gets the manual's date added so the two can be told apart */
function fcModels(make) {
  const out = [];
  for (const x of fcAll().filter(z => z.make === make)) {
    if (!x.man) { out.push({ label: x.name, id: x.id, ref: '' }); continue; }
    for (const r of x.refs) if (!out.some(o => o.label === r[1] && o.id === x.id)) out.push({ label: r[1], id: x.id, ref: r[0] });
  }
  for (const o of out) if (out.some(z => z.label === o.label && z.id !== o.id)) { const d = (o.ref.match(/\(([^)]+)\)/) || [])[1] || o.ref.split(' ')[0]; if (d) o.label += ' (' + d + ' manual)'; }
  return out.sort((p, q) => p.label.localeCompare(q.label, 'en', { numeric: true, sensitivity: 'base' }));
}
const fcList = id => fcAll().find(z => z.id === id);
const fcName = id => { const x = fcList(id); return x ? (x.man ? x.models[0] : x.name) : ''; };
const fcHit = (c, q, raw) => !q || fcNorm(c[0]) === q || fcNorm(c[0]).includes(q) || (q.length > 3 && c[2].toUpperCase().includes(raw.trim().toUpperCase()));
const fcRow = (code, txt, sub) => `<div class="row sp" style="gap:12px;padding:8px 0;border-bottom:1px solid var(--line,#ddd5c0);align-items:flex-start"><b style="min-width:72px">${esc(code)}</b><span style="flex:1">${txt}${sub ? `<br><span class="small muted">${sub}</span>` : ''}</span></div>`;
function fcRowsHtml() {
  const s = fcState(), q = fcNorm(s.q), all = fcAll();
  if (!s.make && !q) return '<p class="small muted">Choose the make and model, or just type the code shown on the boiler.</p>';
  if (s.set) {   // one model: its whole list (or the matching codes), with the manual it came from
    const x = fcList(s.set); if (!x) return '';
    const rows = x.codes.filter(c => fcHit(c, q, s.q));
    if (!rows.length) return '<p class="muted small">That code is not in the list for this model. Check the code, or the boiler\'s own manual.</p>';
    const others = x.man ? x.models.filter(m => m !== s.mn) : [];
    return `<h2 style="margin:14px 0 6px">${esc(x.make)} ${esc(s.mn || fcName(x.id))}</h2><div class="card">${rows.map(c => fcRow(c[0], esc(c[2]) + (c[1] ? ` <span class="small muted">(${esc(c[1])})</span>` : ''))).join('')}
      ${x.key ? `<p class="small muted" style="margin:8px 0 0">${esc(x.key)}</p>` : ''}
      <p class="small muted" style="margin:8px 0 0">From: ${esc(x.src)}.${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">Open the maker's page</a>` : ''}</p>
      ${others.length ? `<p class="small muted" style="margin:8px 0 0">Same codes for: ${esc(others.join(', '))}.</p>` : ''}</div>`;
  }
  if (!q) return '<p class="small muted">Choose the model to see its codes, or type the code.</p>';
  /* a code with no model chosen: one line per meaning, with the models it applies to */
  const sets = all.filter(x => !s.make || x.make === s.make), hits = new Map();
  for (const x of sets) for (const c of x.codes) if (fcHit(c, q, s.q)) {
    const k = x.make + '|' + fcNorm(c[0]) + '|' + c[2].toLowerCase(); const h = hits.get(k) || { make: x.make, c, ids: [] }; if (!h.ids.includes(x.id)) h.ids.push(x.id); hits.set(k, h);
  }
  const list = [...hits.values()].sort((a, b) => (fcNorm(a.c[0]) === q ? 0 : 1) - (fcNorm(b.c[0]) === q ? 0 : 1) || b.ids.length - a.ids.length);
  if (!list.length) return '<p class="muted small">No code like that in the lists here. It may be a code for a different model, or a list not added yet. Check the boiler\'s own manual.</p>';
  const shown = list.slice(0, 40);
  return `<p class="small muted" style="margin:10px 0 6px">The same code can mean different things on different boilers. Tap a model to see its full list and the manual page.</p><div class="card">${shown.map(h => {
    const names = [...new Set(h.ids.map(fcName))], ids = names.map(n => h.ids.find(i => fcName(i) === n));
    return fcRow(h.c[0], esc(h.c[2]), (s.make ? '' : esc(h.make) + ': ') + ids.slice(0, 6).map(id => `<a href="#" data-fc-go="${esc(id)}">${esc(fcName(id))}</a>`).join(', ') + (ids.length > 6 ? ` and ${ids.length - 6} more` : ''));
  }).join('')}</div>
    ${list.length > shown.length ? `<p class="small muted">${list.length - shown.length} more. Choose the make or model to narrow it down.</p>` : ''}`;
}
function fcView() {
  const s = fcState(), all = fcAll(), makes = [...new Set(all.map(x => x.make))].sort();
  if (!window.FC_MANUALS) fcLoad().then(() => {
    if (ui.view !== 'tools' || ui.tool !== 'fault') return;
    /* never redraw the screen under someone typing: that drops the box they are in and the keyboard with it */
    const a = document.activeElement;
    if (a && a.hasAttribute && a.hasAttribute('data-fc-q')) { const r = document.getElementById('fcRows'), l = document.getElementById('fcLoading'); if (r) r.innerHTML = fcRowsHtml(); if (l) l.remove(); }
    else { const y = window.scrollY; render(); window.scrollTo(0, y); }
  }).catch(() => { });
  const models = s.make ? fcModels(s.make) : [], cur = s.set ? s.set + '|' + s.mn : '';
  return `<h1>Fault codes</h1><p class="small muted" style="margin-top:0">From the manufacturer's installation manual or website, with the manual and page shown.</p>
    <div class="card">
      <label class="f"><span>Make</span><select data-fc-sel="make"><option value="">Choose a make</option>${makes.map(k => `<option ${k === s.make ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
      ${s.make ? `<label class="f"><span>Model</span><select data-fc-sel="model"><option value="">All ${esc(s.make)} models</option>${models.map(o => { const v = o.id + '|' + o.label; return `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(o.label)}</option>`; }).join('')}</select></label>` : ''}
      <div class="f"><span>Fault code</span><input class="search" type="search" data-fc-q value="${esc(s.q)}" placeholder="e.g. F.28, L2 or 227" autocomplete="off" autocapitalize="characters" enterkeyhint="search"></div>
      ${!window.FC_MANUALS ? '<p class="small muted" id="fcLoading">Loading the lists from the manuals…</p>' : ''}
    </div>
    <div id="fcRows">${fcRowsHtml()}</div>
    <p class="small muted">${esc(FC_GAPS)}</p>`;
}
const fcRedraw = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
document.addEventListener('input', e => {
  const t = e.target; if (!t.hasAttribute || ui.view !== 'tools' || !t.hasAttribute('data-fc-q')) return;
  fcState().q = t.value; const el = document.getElementById('fcRows'); if (el) el.innerHTML = fcRowsHtml();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.hasAttribute && e.target.hasAttribute('data-fc-q')) { e.preventDefault(); e.target.blur(); } });
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.fcSel || ui.view !== 'tools') return; const s = fcState();
  if (t.dataset.fcSel === 'make') { s.make = t.value; s.set = ''; s.mn = ''; }
  else { const i = t.value.indexOf('|'); s.set = i > 0 ? t.value.slice(0, i) : ''; s.mn = i > 0 ? t.value.slice(i + 1) : ''; }
  fcRedraw();
});
document.addEventListener('click', e => {
  if (ui.view !== 'tools' || !e.target.closest) return;
  const g = e.target.closest('[data-fc-go]'), go = e.target.closest('[data-fc-open]');
  if (g) { e.preventDefault(); const x = fcList(g.dataset.fcGo); if (!x) return; Object.assign(fcState(), { make: x.make, set: x.id, mn: fcName(x.id) }); render(); const r = document.getElementById('fcRows'); if (r && r.scrollIntoView) r.scrollIntoView(); }
  else if (go) { const x = fcList(go.dataset.fcOpen); if (x) { ui.fc = { make: x.make, set: x.id, q: '', mn: fcName(x.id) }; ui.tool = 'fault'; if (typeof tlCount === 'function') tlCount('fault'); render(); window.scrollTo(0, 0); } }
});

/* ---------- data plate: read the make, model, GC number and heat input from a photo ---------- */
const PLATE_MAKES = [['Worcester Bosch', /worcester|bosch/i], ['Vaillant', /vaillant/i], ['Baxi', /baxi/i], ['Ideal', /\bideal\b/i], ['Glow-worm', /glow\s*-?\s*worm/i], ['Potterton', /potterton/i],
  ['Viessmann', /viessmann/i], ['Vokera', /vokera/i], ['Alpha', /\balpha\b/i], ['Ferroli', /ferroli/i], ['Biasi', /biasi/i], ['Main', /\bmain\s+(combi|system|heat|eco)/i], ['Intergas', /intergas/i],
  ['Ariston', /ariston/i], ['Keston', /keston/i], ['ATAG', /\batag\b/i], ['Navien', /navien/i], ['Remeha', /remeha/i], ['Halstead', /halstead/i], ['Heatline', /heatline/i], ['Saturn', /\bsaturn\b/i]];
/* OCR often reads 0 as O and 1 as I or l on a plate, so those are mended inside a GC number only */
const plateDigits = s => s.replace(/[oO]/g, '0').replace(/[Il|]/g, '1').replace(/[sS]/g, '5').replace(/B/g, '8');
function plateParse(text) {
  const t = String(text || ''), lines = t.split('\n').map(l => l.trim()).filter(Boolean), out = { make: '', model: '', gc: '', kw: '', basis: '', serial: '', card: null, raw: t };
  const D = '[0-9OoIl|SsB]';
  const gcRe = new RegExp(`G\\.?\\s*C\\.?\\s*(?:N[O0o]\\.?|NUMBER|NUM)?\\s*[:.\\-]?\\s*(${D}{2})\\s*[-–—.\\s]\\s*(${D}{3})\\s*[-–—.\\s]\\s*(${D}{2})(?!\\d)`, 'i');
  let m = t.match(gcRe) || t.match(/\b(\d{2})\s?[-–—]\s?(\d{3})\s?[-–—]\s?(\d{2})\b/);
  if (m) out.gc = plateDigits(m[1]) + '-' + plateDigits(m[2]) + '-' + plateDigits(m[3]);
  const mk = PLATE_MAKES.find(x => x[1].test(t)); if (mk) out.make = mk[0];
  /* heat input: the Qn line (EU plates give it on the net value, Hi); a range such as 6.0 - 24.0 kW gives the top figure */
  for (const l of lines) {
    if (!/(\bQ\s*n\b|Qn|heat\s*input|nominal\s*heat)/i.test(l) || !/kw/i.test(l)) continue;
    const nums = (l.replace(/(\d),(\d)/g, '$1.$2').match(/\d{1,3}(?:\.\d{1,2})?(?=[^\d]*kw)|\d{1,3}(?:\.\d{1,2})?/gi) || []).map(Number).filter(n => n >= 1 && n <= 150);
    if (nums.length) { out.kw = String(Math.max(...nums)); out.basis = /\bHs\b|gross/i.test(l) ? 'gross' : 'net'; break; }
  }
  const sn = t.match(/serial\s*(?:no\.?|number)?\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/]{5,})/i); if (sn) out.serial = sn[1];
  if (out.gc && typeof BI_LIST !== 'undefined') {
    const g = out.gc.replace(/\D/g, ''); out.card = BI_LIST.find(b => String(b.gc || '').replace(/\D/g, '') === g) || null;
    if (out.card) { out.make = out.card.make; out.model = (out.card.range + ' ' + out.card.model).trim(); }
  }
  if (!out.model && mk) {   // the rest of the line that names the make, as a suggestion only
    const l = lines.find(x => mk[1].test(x)); const rest = l ? l.replace(mk[1], '').replace(/[^\w\s.+\-\/]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if (rest.length >= 3 && rest.length <= 40) out.model = rest;
  }
  return out;
}
async function plateRead(file) {
  if (typeof OMBOCR === 'undefined' || !OMBOCR.text) throw new Error('reader not loaded');
  return plateParse(await OMBOCR.text(file));
}
function plateResHtml() {
  const r = ui.plate; if (!r) return '<p class="small muted">Take a clear, square-on photo of the data plate, close enough to fill the picture.</p>';
  if (r.busy) return '<p class="small">Reading the plate… this can take up to a minute the first time.</p>';
  if (r.err) return `<p class="small" style="color:var(--bad)">${esc(r.err)}</p>`;
  const row = (k, v) => `<div class="row sp" style="padding:6px 0;border-bottom:1px solid var(--line,#ddd5c0)"><span class="muted small">${k}</span><b>${v ? esc(v) : '<span class="muted">not read</span>'}</b></div>`;
  const fc = r.card ? fcFor(r.card) : r.make ? fcFor({ make: r.make, range: '', model: '', type: '', gc: r.gc }) : [];
  return `${row('Make', r.make)}${row('Model', r.model)}${row('GC number', r.gc)}${row('Heat input', r.kw ? r.kw + ' kW ' + r.basis : '')}${row('Serial number', r.serial)}
    <p class="small muted" style="margin:8px 0">${r.card ? 'GC number found in the boiler library.' : r.gc ? 'This GC number is not in the boiler library yet.' : ''} Check every figure against the plate.</p>
    ${r.card ? `<button type="button" class="btn gold block" data-plate="card">Open the boiler card</button><div style="height:8px"></div>` : ''}
    ${fc.length ? `<button type="button" class="btn block" data-fc-open="${esc(fc[0].id)}">Fault codes for this boiler</button><div style="height:8px"></div>` : ''}
    ${r.kw ? `<button type="button" class="btn block" data-plate="pipe">Use ${esc(r.kw)} kW in gas pipe sizing</button><div style="height:8px"></div>` : ''}
    ${r.gc ? `<button type="button" class="btn ghost block" data-plate="copy">Copy the GC number</button>` : ''}`;
}
function plateView() {
  return `<h1>Read a data plate</h1><p class="small muted" style="margin-top:0">Photograph the boiler's data plate. The app reads the make, GC number and heat input, and finds the boiler in the library. The photo is read on your phone and not kept.</p>
    <div class="row" style="gap:8px"><label class="btn gold grow" style="text-align:center">📷 Take photo<input type="file" accept="image/*" capture="environment" hidden data-plate-file></label>
    <label class="btn grow" style="text-align:center">🖼 Choose photo<input type="file" accept="image/*" hidden data-plate-file></label></div>
    <h2>What was read</h2><div class="card" id="plateRes">${plateResHtml()}</div>`;
}
document.addEventListener('change', async e => {
  const t = e.target; if (!t.hasAttribute || !t.hasAttribute('data-plate-file') || !t.files || !t.files[0]) return;
  const f = t.files[0]; t.value = ''; ui.plate = { busy: 1 }; const paint = () => { const el = document.getElementById('plateRes'); if (el) el.innerHTML = plateResHtml(); }; paint();
  try { ui.plate = await plateRead(f); if (!ui.plate.gc && !ui.plate.make && !ui.plate.kw) ui.plate.err = 'Could not read the plate. Try again closer, square-on and without glare.'; }
  catch (x) { ui.plate = { err: navigator.onLine ? 'Could not read this photo. Try again.' : 'No signal, so the reader could not load. It needs a signal the first time.' }; }
  paint();
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-plate]'); if (!b || ui.view !== 'tools' || !ui.plate) return;
  const r = ui.plate, a = b.dataset.plate;
  if (a === 'card' && r.card) { biState().id = r.card.id; ui.tool = 'binfo'; render(); window.scrollTo(0, 0); }
  else if (a === 'pipe' && r.kw) { if (typeof mpGet === 'function') mpGet().on = false; TL.pipe.basis = r.basis || 'net'; TL.pipe.kw = r.kw; TL.used.pipe = 1; tlSave(); ui.tool = 'pipe'; render(); window.scrollTo(0, 0); toast('Heat input filled in from the data plate'); }
  else if (a === 'copy' && r.gc) { try { navigator.clipboard.writeText(r.gc); toast('GC number copied'); } catch (x) { } }
});

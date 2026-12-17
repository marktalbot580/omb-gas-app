/* Readings into forms without retyping:
   - Analyser readings: from a photo of the analyser's printout or screen, a CSV or text file shared from the analyser's
     phone app (for example Kane LIVE's CSV), or pasted text. Anton, Kane and TPI do not publish their Bluetooth
     connection, so the app cannot talk to the analyser directly.
   - Data plate: photo of the boiler's data plate fills the model and GC number on the form.
   Nothing is filled without the engineer seeing it first, and a box that already has something in it is left alone. */
'use strict';
const ANA = (() => {
  const num = s => { const n = parseFloat(String(s).replace(',', '.')); return Number.isFinite(n) ? n : null; };
  /* label patterns, checked against one line at a time. Order matters: CO2 and the ratio before CO. */
  const PATS = [
    ['ratio', /(ratio|c[o0]\s*\/\s*c[o0]\s*[2₂z])/i, v => v > 0 && v < 1],
    ['co2', /\bc[o0]\s?[2₂z](?![\d.,])(?!\s*\/)/i, v => v > 0 && v < 20],
    ['o2', /(^|[^c\w])[o0]\s?[2₂](?![\d.,])(?!\s*\/)/i, v => v >= 0 && v <= 21],
    ['co', /\bc[o0]\b(?!\s?[2₂z](?![\d.,]))(?!\s*\/)(?!.*(free|air\s*free|amb))/i, v => v >= 0 && v < 10000],
    ['temp', /(flue\s*(gas)?\s*temp|\bflue\b|\bFT\b|\bT\s*flue|gas\s*temp|\bTG\b)/i, v => v > -10 && v < 500],
    ['amb', /(ambient|amb\b|inlet|air\s*temp|\bAT\b|\bT\s*air)/i, v => v > -30 && v < 60],
    ['eff', /(eff(iciency)?\b|\beff\s*n|\bnet\s*eff|\bE\s*n\b)/i, v => v > 30 && v <= 110]
  ];
  const NUMRE = /-?\d+(?:[.,]\d+)?/;
  /* one set of readings from a block of text */
  function readSet(lines) {
    const got = {};
    lines.forEach((l, i) => {
      for (const [k, re, ok] of PATS) {
        if (got[k] !== undefined) continue;
        const m = l.match(re); if (!m) continue;
        const after = l.slice(m.index + m[0].length).replace(/^[^\d\-]*?(?=-?\d)/, ''), x = after.match(NUMRE) || (lines[i + 1] || '').match(NUMRE);
        const v = x ? num(x[0]) : null;
        if (v !== null && ok(v)) { got[k] = v; break; }
      }
    });
    if (got.ratio === undefined && got.co !== undefined && got.co2 > 0) got.ratio = got.co / (got.co2 * 10000);
    return got;
  }
  /* CSV from an analyser app: a header row naming the columns, then one row per reading. The last full row is used. */
  function readCsv(text) {
    const rows = text.split(/\r?\n/).filter(l => l.trim()).map(l => l.split(/[,;\t]/).map(c => c.trim().replace(/^"|"$/g, '')));
    const h = rows.findIndex(r => r.filter(c => /co|o2|o₂|temp|eff/i.test(c)).length >= 2); if (h < 0 || h === rows.length - 1) return null;
    const head = rows[h], body = rows.slice(h + 1).filter(r => r.length >= head.length - 1 && r.some(c => NUMRE.test(c)));
    if (!body.length) return null;
    const last = body[body.length - 1];
    return readSet(head.map((c, i) => c + ' ' + (last[i] || '')));
  }
  /* split into a maximum and a minimum rate set where the printout labels them */
  function parse(text) {
    const t = String(text || '').replace(/\u00a0/g, ' ');
    if (/[,;\t]/.test(t.split('\n')[0] || '') && /co/i.test(t)) { const c = readCsv(t); if (c && Object.keys(c).length) return { max: c }; }
    const lines = t.split('\n').map(l => l.trim()).filter(Boolean);
    const hi = lines.findIndex(l => /\b(max(imum)?|high|full)\b/i.test(l));
    const lo = lines.findIndex(l => /\b(min(imum)?|low)\b/i.test(l));
    if (hi >= 0 && lo >= 0 && hi !== lo) {
      const [a, b] = hi < lo ? [hi, lo] : [lo, hi], first = readSet(lines.slice(a, b)), second = readSet(lines.slice(b));
      const max = hi < lo ? first : second, min = hi < lo ? second : first;
      if (Object.keys(max).length && Object.keys(min).length) return { max, min };
    }
    const one = readSet(lines);
    return Object.keys(one).length ? { max: one } : null;
  }
  return { parse, readSet };
})();

(function () {
  /* where the readings go on each form, found by the boxes on screen */
  const FORMS = [
    { test: /^appliances\.\d+\.coMax$/, two: true, map: (b, w) => ({ co: b + 'co' + w, co2: b + 'co2' + w, ratio: b + 'ratio' + w }) },
    { test: /^fgCoMax$/, two: true, map: (b, w) => ({ co: 'fgCo' + w, co2: 'fgCo2' + w, ratio: 'fgRatio' + w }) },
    { test: /^maxCo$/, two: true, map: (b, w) => ({ co: w === 'Max' ? 'maxCo' : 'minCo', co2: w === 'Max' ? 'maxCo2' : 'minCo2' }) },
    { test: /^fgCo2$/, two: false, map: () => ({ co2: 'fgCo2', o2: 'fgO2', co: 'fgCo', temp: 'fgTemp', amb: 'fgAmb', eff: 'fgEff' }) }
  ];
  const NAMES = { co: 'CO', co2: 'CO₂', ratio: 'CO/CO₂ ratio', o2: 'O₂', temp: 'Flue temperature', amb: 'Ambient', eff: 'Efficiency' };
  const UNIT = { co: ' ppm', co2: ' %', o2: ' %', temp: ' °C', amb: ' °C', eff: ' %', ratio: '' };
  const fmt = (k, v) => k === 'ratio' ? v.toFixed(4) : String(+v.toFixed(k === 'co' ? 0 : 1));
  let found = null, target = null;
  const and = a => a.join(', ').replace(/, ([^,]*)$/, ' and $1');
  const box = p => document.querySelector(`[data-k="${CSS.escape(p)}"]`);
  function put(path, val) {
    const el = box(path); if (!el || String(el.value || '').trim()) return false;
    el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true;
  }
  function panelHtml() {
    const f = target, set = found;
    const list = s => Object.keys(NAMES).filter(k => s[k] !== undefined).map(k => `<div class="row sp" style="padding:3px 0"><span class="small muted">${NAMES[k]}</span><b>${fmt(k, s[k])}${UNIT[k]}</b></div>`).join('');
    if (!set) return `<p class="small muted" style="margin:8px 0 0">Photo: the analyser's printout or screen. File: the CSV or text file the analyser's phone app shares. Paste: text copied from the app.</p>`;
    if (set.busy) return '<p class="small" style="margin:8px 0 0">Reading… this can take up to a minute the first time.</p>';
    if (set.err) return `<p class="small" style="margin:8px 0 0;color:var(--bad)">${esc(set.err)}</p>`;
    return `<div style="margin-top:10px">${set.min ? '<div class="small"><b>Maximum rate</b></div>' : ''}${list(set.max)}${set.min ? '<div class="small" style="margin-top:6px"><b>Minimum rate</b></div>' + list(set.min) : ''}
      <p class="small muted" style="margin:6px 0">Check these against the analyser before you use them. Boxes you have already filled are not changed.</p>
      ${f.two ? (set.min ? `<button type="button" class="btn gold block" data-ana="both">Fill in both</button>` : `<div class="row" style="gap:8px"><button type="button" class="btn gold grow" data-ana="Max">Fill as maximum rate</button><button type="button" class="btn grow" data-ana="Min">Fill as minimum rate</button></div>`)
        : `<button type="button" class="btn gold block" data-ana="Max">Fill in</button>`}</div>`;
  }
  function paint() { const el = document.getElementById('anaPanel'); if (el) el.innerHTML = panelHtml(); }
  function addButtons() {
    for (const f of FORMS) {
      const el = [...document.querySelectorAll('[data-k]')].find(x => f.test.test(x.dataset.k)); if (!el) continue;
      const card = el.closest('.card'); if (!card || card.querySelector('.anaBtn')) return;
      const k = el.dataset.k, base = k.replace(/[^.]*$/, '');
      const wrap = document.createElement('div'); wrap.className = 'anaBtn'; wrap.style.marginBottom = '12px';
      wrap.innerHTML = `<div class="small" style="margin-bottom:6px"><b>Fill in from the analyser</b></div><div class="row" style="gap:8px"><label class="btn grow" style="text-align:center;white-space:nowrap">📷 Photo<input type="file" accept="image/*" capture="environment" hidden data-ana-file></label>
        <label class="btn grow" style="text-align:center;white-space:nowrap">📄 File<input type="file" accept=".csv,.txt,text/csv,text/plain" hidden data-ana-file></label>
        <button type="button" class="btn ghost grow" data-ana="paste">Paste</button></div><div id="anaPanel"></div>`;
      wrap.dataset.base = base; wrap.dataset.form = FORMS.indexOf(f);
      card.insertBefore(wrap, card.firstChild);
      if (!target || target.base !== base || target.form !== f) { target = { ...f, base, form: f }; found = null; }
      paint();
      return;
    }
  }
  /* the plate button sits under each Gas Council number box */
  function addPlate() {
    document.querySelectorAll('label.f[data-f]').forEach(l => {
      if (!/(^|\.)gc$/.test(l.dataset.f) || (l.nextElementSibling && l.nextElementSibling.classList.contains('plateBtn'))) return;
      const d = document.createElement('div'); d.className = 'plateBtn'; d.style.margin = '-4px 0 12px';
      d.innerHTML = `<label class="btn ghost block" style="text-align:center">📷 Read the data plate<input type="file" accept="image/*" capture="environment" hidden data-plate-form="${esc(l.dataset.f)}"></label><div class="small muted plateMsg" style="margin-top:6px"></div>`;
      l.after(d);
    });
  }
  const mo = new MutationObserver(() => { const v = document.getElementById('view'); if (!v || typeof ui === 'undefined' || !ui.rec || ui.view === 'tools') return; mo.disconnect(); try { addButtons(); addPlate(); } finally { mo.observe(document.body, { childList: true, subtree: true }); } });
  mo.observe(document.body, { childList: true, subtree: true });

  async function readFile(file) {
    if (/^image\//.test(file.type)) { if (typeof OMBOCR === 'undefined') throw new Error('no reader'); return OMBOCR.text(file); }
    return file.text();
  }
  function gotText(t) { const r = ANA.parse(t); found = r || { err: 'No readings found. Check the photo or file, or type them in.' }; paint(); }
  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.hasAttribute && t.hasAttribute('data-ana-file') && t.files && t.files[0]) {
      const f = t.files[0]; t.value = ''; found = { busy: 1 }; paint();
      try { gotText(await readFile(f)); } catch (x) { found = { err: navigator.onLine ? 'Could not read that. Type the readings in.' : 'No signal, so the photo reader could not load. It needs a signal the first time.' }; paint(); }
    }
    if (t.hasAttribute && t.hasAttribute('data-plate-form') && t.files && t.files[0]) {
      const f = t.files[0], gcPath = t.dataset.plateForm, base = gcPath.replace(/gc$/, ''), msg = t.closest('.plateBtn').querySelector('.plateMsg'); t.value = '';
      msg.textContent = 'Reading the plate… this can take up to a minute the first time.';
      try {
        const r = await plateRead(f), got = []; let later = null;
        if (r.gc && put(gcPath, r.gc)) got.push('GC number');
        if (r.model && r.card && put(base + 'model', r.model)) got.push('model');
        const mk = ['make', 'manufacturer'].map(k => document.querySelector(`input[data-k="${CSS.escape(base + k)}"]`)).find(Boolean);
        if (r.make && mk && mk.tagName === 'INPUT' && put(mk.dataset.k, r.make)) got.push('make');
        else if (r.make && !mk) {   // make shown as buttons: tap the matching one, if none is chosen yet
          const sq = x => String(x || '').toLowerCase().replace(/[^a-z]/g, ''), fp = ['manufacturer', 'make'].map(k => base + k).find(k => document.querySelector(`.f[data-f="${CSS.escape(k)}"]`));
          const btn = fp && !getP(ui.rec, fp) && [...document.querySelectorAll(`.f[data-f="${CSS.escape(fp)}"] button`)].find(x => { const a = sq(x.textContent), m = sq(r.make); return a.length > 2 && a !== 'other' && (a === m || m.startsWith(a) || a.startsWith(m)); });
          if (btn) { later = btn; got.push('make'); }
        }
        const said = [r.make && 'make ' + r.make, r.model && 'model ' + r.model, r.gc && 'GC ' + r.gc, r.kw && r.kw + ' kW'].filter(Boolean).join(', ');
        msg.textContent = got.length ? `Filled in the ${and(got)}. Read: ${said}. Check against the plate.` : said ? `Read: ${said}. Nothing filled in, because those boxes already have something in them${r.model && !r.card ? ' or the model is not certain' : ''}.` : 'Could not read the plate. Try again closer, square-on and without glare.';
        if (later) { later.click(); toast(`Filled in the ${and(got)}. Check against the plate.`); }
      } catch (x) { msg.textContent = navigator.onLine ? 'Could not read this photo. Try again.' : 'No signal, so the reader could not load. It needs a signal the first time.'; }
    }
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-ana]'); if (!b || !target) return;
    const a = b.dataset.ana;
    if (a === 'paste') {
      let t = ''; try { t = await navigator.clipboard.readText(); } catch (x) { }
      if (!t) t = prompt('Paste the analyser readings here') || '';
      if (t.trim()) gotText(t); return;
    }
    if (!found || !found.max) return;
    const fill = (set, w) => { const m = target.map(target.base, w); let n = 0; Object.keys(m).forEach(k => { if (set && set[k] !== undefined && put(m[k], fmt(k, set[k]))) n++; }); return n; };
    const n = a === 'both' ? fill(found.max, 'Max') + fill(found.min, 'Min') : fill(found.max, a);
    found = null; paint();
    toast(n ? `${n} reading${n > 1 ? 's' : ''} filled in. Check them.` : 'Nothing filled in: those boxes already have readings');
  });
})();

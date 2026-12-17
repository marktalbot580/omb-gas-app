/* Reads a receipt photo on the phone and suggests the total, date, shop and how it was paid. The photo is never sent anywhere.
   The reader (lib/ocr, about 7 MB) is only fetched the first time it is needed; sw.js then keeps it across releases. */
(function () {
  const DIR = new URL('lib/ocr/', location.href).href;
  const SHOPS = ['Screwfix', 'Toolstation', 'City Plumbing', 'Plumb Center', 'Wolseley', 'Plumbase', 'Plumbfix', 'BSS', 'Travis Perkins', 'Jewson', 'Selco', 'Wickes', 'B&Q', 'Halfords', 'Euro Car Parts', 'Howdens', 'Edmundson', 'CEF', 'Shell', 'BP', 'Esso', 'Texaco', 'Tesco', 'Sainsbury’s', 'Asda', 'Morrisons', 'Amazon'];
  const squash = s => String(s).toLowerCase().replace(/[’']/g, '');

  function amountIn(line) {
    const all = line.match(/\d{1,3}(?:,\d{3})+\s?\.\s?\d{2}(?!\d)|\d+\s?\.\s?\d{2}(?!\d)/g);
    return all ? Number(all[all.length - 1].replace(/[\s,]/g, '')) : 0;
  }
  /* only a line that says it is the total is trusted: a wrong figure is worse than an empty box */
  function totalIn(lines) {
    const strong = /(grand\s*total|total\s*(to\s*pay|due|paid|inc)|amount\s*(due|paid)|balance\s*(due|to\s*pay)|to\s*pay)/i;
    const plain = /\btotal\b/i, not = /(sub\s*-?\s*total|savings?|saved|discount|items?|qty|points|ex(cl)?\.?\s*vat|net\b|vat\s*total|total\s*vat)/i;
    for (const re of [strong, plain]) {
      const hits = lines.filter(l => re.test(l) && !not.test(l))
        .map(l => /\d\.\s?\d{2}(?!\d)/.test(l) ? l : l.replace(/(\d)\s?[:,]\s?(\d{2})\s*$/, '$1.$2'))   // faint print often reads the point as : or ,
        .map(amountIn).filter(n => n > 0);
      if (hits.length) return Math.max(...hits).toFixed(2);
    }
    return '';
  }
  /* how it was paid, only when the receipt is clear about it; loyalty and trade cards don't count */
  function paidIn(lines) {
    const t = lines.join('\n').replace(/\b(club|loyalty|trade|gift|nectar|reward|points|account)\s*card\b/gi, '');
    const is = [
      ['Card', /\b(visa|master\s?card|maestro|amex|contactless|debit|chip\s*(and|&)\s*pin|credit\s*card|card)\b/i],
      ['Cash', /(\bpaid\s*(by|in)?\s*cash\b|^\s*cash(\s*(paid|tendered))?\b(?!\s*(back|and|&)).*\d\.\d{2})/im],
      ['Bank transfer', /(\bpaid\s*by\s*(bank\s*transfer|bacs)\b|\bfaster\s*payment\s*received\b)/i]
    ].filter(x => x[1].test(t));
    return is.length === 1 ? is[0][0] : '';
  }
  function dateIn(text, today) {
    const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const iso = (y, m, d) => {
      if (y < 100) y += 2000;
      const t = new Date(Date.UTC(y, m - 1, d));
      if (t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return '';
      const s = t.toISOString().slice(0, 10), oldest = (+today.slice(0, 4) - 2) + today.slice(4);
      return s <= today && s >= oldest ? s : '';
    };
    const re = /\b(\d{1,2})\s?([\/.\-])\s?(\d{1,2})\s?\2\s?(\d{4}|\d{2})\b|\b(\d{1,2})(?:st|nd|rd|th)?[\s\-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-,']*(\d{4}|\d{2})\b/gi;
    for (const m of text.matchAll(/\b(20\d\d)-(\d\d)-(\d\d)\b/g)) { const s = iso(+m[1], +m[2], +m[3]); if (s) return s; }
    for (const m of text.matchAll(re)) {
      const s = m[1] ? iso(+m[4], +m[3], +m[1]) : iso(+m[7], MON.indexOf(m[6].toLowerCase()) + 1, +m[5]);
      if (s) return s;
    }
    return '';
  }
  /* only shops already known (his own past receipts first), so the box never fills with misread letters */
  function shopIn(lines, known) {
    const head = squash(lines.join('\n'));
    for (const name of [...known, ...SHOPS]) {
      const n = squash(name).trim(); if (n.length < 2) continue;
      if (new RegExp('(^|[^a-z0-9])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])').test(head)) return name;
    }
    return '';
  }
  function parse(text, known, today) {
    const lines = String(text).split('\n').map(l => l.trim()).filter(Boolean);
    return { total: totalIn(lines), date: dateIn(lines.join('\n'), today), supplier: shopIn(lines, known || []), payBy: paidIn(lines) };
  }

  let lib = null, worker = null, idle = 0, queue = Promise.resolve();
  const loadLib = () => lib || (lib = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = DIR + 'tesseract.min.js';
    s.onload = () => res(window.Tesseract); s.onerror = () => { s.remove(); lib = null; rej(new Error('no reader')); };
    document.head.appendChild(s);
  }));
  async function getWorker() {
    if (worker) return worker;
    const T = await loadLib();
    const core = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]))
      ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js';   // older phones have no SIMD
    let fail; const failed = new Promise((res, rej) => { fail = rej; });
    const made = T.createWorker('eng', 1, { workerPath: DIR + 'worker.min.js', corePath: DIR + core, langPath: DIR.slice(0, -1), workerBlobURL: false, cacheMethod: 'none', errorHandler: e => fail(e) });
    worker = await Promise.race([made, failed]);
    return worker;
  }
  function picture(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const s = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      img.src = url;
    });
  }
  const within = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('too slow')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
  function stop() { const w = worker; worker = null; if (w) w.terminate(); }
  /* one photo at a time; the reader is closed after two quiet minutes to give the phone its memory back */
  function text(file) {
    const job = queue.then(async () => {
      clearTimeout(idle);
      try {
        const c = await picture(file), w = await within(getWorker(), 90000);
        const { data } = await within(w.recognize(c), 60000);
        idle = setTimeout(stop, 120000);
        return data.text;
      } catch (e) { stop(); throw e; }
    });
    queue = job.catch(() => { });
    return job;
  }
  /* also used for data plates and analyser printouts, which want the plain text */
  const read = (file, known, today) => text(file).then(t => parse(t, known, today));
  window.OMBOCR = { read, parse, text };
})();

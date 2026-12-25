/* Service history report PDF: a cover page (property, key facts and a short index), then every visit newest first.
   With more than one property the cover lists them, and each one starts on its own page.
   groups = [{ addr, list: [{ date, title, ref, lines: [[label, text]] }] }], cust = { name }, s = settings */
'use strict';
async function buildHistPdf(groups, cust, s) {
  const many = groups.length > 1, oneLine = a => String(a || '').replace(/\s*\n\s*/g, ', ');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = 210, H = 297, M = 14, CW = W - 2 * M, BOTTOM = H - 20, LX = 34;
  const GOLD = [201, 162, 75], GOLD_T = [230, 199, 120], GOLD_L = [246, 242, 233], INK = [22, 22, 22], GREY = [105, 105, 105], LINE = [218, 214, 204];
  const DARK = [14, 14, 14], WHITE = [255, 255, 255], RED = [168, 40, 34], GREEN = [38, 112, 58], RED_L = [251, 236, 234], GREEN_L = [232, 244, 234];
  const logo = await getLogo().catch(() => null);
  const cl = t => String(t ?? '').replace(/³/g, '3').replace(/²/g, '2').replace(/₂/g, '2').replace(/Δ/g, 'd').replace(/[\u2018\u2019]/g, "'");
  const ukd = iso => (iso ? iso.split('-').reverse().join('/') : '');
  const txt = (t, x, y, fs, style, col, align) => { doc.setFont('helvetica', style || 'normal'); doc.setFontSize(fs); doc.setTextColor(...(col || INK)); doc.text(cl(t), x, y, align ? { align } : undefined); };
  const wrap = (t, w, fs, style) => { doc.setFont('helvetica', style || 'normal'); doc.setFontSize(fs); return cl(t).split('\n').flatMap(l => doc.splitTextToSize(l || ' ', w)); };

  const fill = c => doc.setFillColor(...c);
  const box = (x, y, w, h, c, r) => { fill(c); r ? doc.roundedRect(x, y, w, h, r, r, 'F') : doc.rect(x, y, w, h, 'F'); };
  const rule = (x1, y, x2, c, lw) => { doc.setDrawColor(...(c || LINE)); doc.setLineWidth(lw || 0.2); doc.line(x1, y, x2, y); };
  const addLogo = (x, y, size) => { if (logo) { try { doc.addImage(logo, 'PNG', x, y, size, size); return true; } catch (e) { /* no logo */ } } return false; };
  const all = groups.flatMap(g => g.list), dates = all.map(v => v.date).filter(Boolean).sort();
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const clip = (t, w, fs, style) => { const l = wrap(t, w, fs, style); return l.length > 1 ? l[0].replace(/\s+\S*$/, '') + '...' : l[0] || ''; };

  /* ---------- cover ---------- */
  box(0, 0, W, 118, DARK); box(0, 118, W, 1.6, GOLD);
  const tx = addLogo(M, 13, 22) ? M + 28 : M;
  txt(s.businessName || 'Your business', tx, 23, 14, 'bold', WHITE);
  if (s.gasSafeReg) txt('Gas Safe Register No: ' + s.gasSafeReg, tx, 30, 8.5, 'normal', GOLD_T);
  txt('Service', M, 63, 40, 'bold', WHITE); txt('history', M, 78, 40, 'bold', GOLD_T);
  box(M, 85, 22, 1.2, GOLD);
  const place = many ? [groups.length + ' properties'] : String(groups[0].addr || '').split(/\n|,\s*/).filter(Boolean);
  let py = 96;
  wrap(place[0] || '', CW, 17, 'bold').slice(0, 2).forEach(ln => { txt(ln, M, py, 17, 'bold', WHITE); py += 7; });
  if (place.length > 1) txt(clip(place.slice(1).join(', '), CW, 10.5), M, py, 10.5, 'normal', [200, 200, 200]);

  txt('PREPARED FOR', M, 132, 7.5, 'bold', GREY); txt(clip(cust.name || '', 110, 13, 'bold'), M, 139, 13, 'bold');
  txt('DATE OF REPORT', W - M, 132, 7.5, 'bold', GREY, 'right'); txt(ukd(todayISO()), W - M, 139, 13, 'bold', INK, 'right');

  const tiles = [[String(all.length), all.length === 1 ? 'record' : 'records'], [ukd(dates[0]), 'first visit'], [ukd(dates[dates.length - 1]), 'latest visit']];
  const tw = (CW - 8) / 3;
  tiles.forEach(([big, small], i) => {
    const x = M + i * (tw + 4);
    box(x, 147, tw, 24, GOLD_L, 2); box(x, 147, tw, 1.4, GOLD);
    txt(big, x + tw / 2, 160, big.length > 4 ? 15 : 21, 'bold', INK, 'center');
    txt(small, x + tw / 2, 166.5, 8, 'normal', GREY, 'center');
  });

  /* a short index: the properties, or the visits to the one property */
  const items = many ? groups.map(g => [String(g.addr).replace(/\s*\n\s*/g, ', '), `${plural(g.list.length, 'record')}, latest ${ukd(g.list[0].date)}`])
    : groups[0].list.map(v => [v.title, ukd(v.date)]);
  txt(many ? 'Properties in this report' : 'Visits in this report', M, 184, 12, 'bold');
  rule(M, 187.5, W - M, INK, 0.4);
  let y = 195;
  const room = Math.floor((246 - y) / 9) + 1, shown = items.length > room ? room - 1 : items.length;
  items.slice(0, shown).forEach(([a, b]) => {
    fill(GOLD); doc.circle(M + 1.6, y - 1.2, 1.3, 'F');
    txt(clip(a, CW - 62, 10, 'bold'), M + 6, y, 10, 'bold'); txt(b, W - M, y, 9, 'normal', GREY, 'right');
    rule(M, y + 3.4, W - M); y += 9;
  });
  if (items.length > shown) txt(`and ${items.length - shown} more, inside`, M + 6, y, 9, 'normal', GREY);

  const contact = [s.engineerName, s.phone, s.email].map(x => String(x || '').trim()).filter(Boolean);
  if (contact.length) {
    box(M, 252, CW, 20, DARK, 2);
    txt('QUESTIONS, OR TIME TO BOOK?', M + 6, 260, 8, 'bold', GOLD_T);
    txt(clip(contact.join('   ·   '), CW - 12, 10.5, 'bold'), M + 6, 267, 10.5, 'bold', WHITE);
  }

  /* ---------- visit pages ---------- */
  let here = '';   // the property being drawn, shown at the top of its pages
  const page = () => {
    doc.addPage();
    box(0, 0, W, 17, DARK); box(0, 17, W, 0.9, GOLD);
    txt(clip(here, 130, 11, 'bold'), M, 10.8, 11, 'bold', WHITE);
    txt('Service history', W - M, 10.8, 8.5, 'normal', GOLD_T, 'right');
    y = 26;
  };
  const visit = v => {
    const rows = v.lines.map(([a, b]) => [a, wrap(b, CW - LX - 5, 9, 'normal'), b]);
    const height = 14 + rows.reduce((n, r) => n + r[1].length * 4.4 + 1.6, 0);
    if (y + Math.min(height, 60) > BOTTOM) page();   // keep a visit together unless it is very long
    box(M, y, CW, 10, GOLD_L, 1.5); box(M, y, 25, 10, DARK, 1.5);
    txt(ukd(v.date), M + 12.5, y + 6.5, 9, 'bold', GOLD_T, 'center');
    txt(clip(v.title, CW - 70, 10.5, 'bold'), M + 29, y + 6.6, 10.5, 'bold'); txt(v.ref, W - M - 3, y + 6.5, 7.5, 'normal', GREY, 'right');
    y += 16;
    rows.forEach(([a, lines, raw]) => {
      const bad = a === 'Failed' || a === 'Defect' || a === 'Fault';
      lines.forEach((ln, i) => {
        if (y + 4.4 > BOTTOM) page();
        if (!i) txt(a, M + 3, y, 8.4, bad ? 'bold' : 'normal', bad ? RED : GREY);
        if (a === 'Safe to use') {
          const no = raw === 'No';
          box(M + LX, y - 3.5, 12, 4.9, no ? RED_L : GREEN_L, 1.2); txt(ln, M + LX + 6, y, 8.6, 'bold', no ? RED : GREEN, 'center');
        } else txt(ln, M + LX, y, 9, 'normal');
        y += 4.4;
      });
      rule(M + 3, y - 2.4, W - M - 3, [236, 233, 226], 0.15); y += 1.6;
    });
    y += 5;
  };
  groups.forEach(g => {
    here = String(g.addr || '').replace(/\s*\n\s*/g, ', '); page();
    g.list.forEach(visit);
  });

  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p); doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(M, H - 16, W - M, H - 16);
    txt(`A summary of the records held for this customer at ${many ? 'these addresses' : 'this address'}, as recorded at each visit.`, M, H - 11.5, 7, 'normal', GREY);
    txt('It is not a certificate or safety record and does not replace the original documents.', M, H - 8, 7, 'normal', GREY);
    txt(`Page ${p} of ${n}`, W - M, H - 8, 7, 'normal', GREY, 'right');
  }
  doc.setProperties({ title: 'Service history', subject: many ? 'All properties' : groups[0].addr, author: s.businessName || 'Your business' });
  return doc.output('blob');
}

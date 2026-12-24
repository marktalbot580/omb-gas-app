/* Service history report PDF: the engineer's details, then every visit newest first. With more than one property there is a
   list of them first, and each one starts on its own page.
   groups = [{ addr, list: [{ date, title, ref, lines: [[label, text]] }] }], cust = { name }, s = settings */
'use strict';
async function buildHistPdf(groups, cust, s) {
  const many = groups.length > 1, oneLine = a => String(a || '').replace(/\s*\n\s*/g, ', ');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = 210, H = 297, M = 12, CW = W - 2 * M, BOTTOM = H - 20, LX = 32;
  const GOLD = [201, 162, 75], GOLD_T = [230, 199, 120], GOLD_L = [246, 242, 233], INK = [22, 22, 22], GREY = [105, 105, 105], LINE = [200, 200, 200];
  const logo = await getLogo().catch(() => null);
  const cl = t => String(t ?? '').replace(/³/g, '3').replace(/²/g, '2').replace(/₂/g, '2').replace(/Δ/g, 'd').replace(/[\u2018\u2019]/g, "'");
  const ukd = iso => (iso ? iso.split('-').reverse().join('/') : '');
  const txt = (t, x, y, fs, style, col, align) => { doc.setFont('helvetica', style || 'normal'); doc.setFontSize(fs); doc.setTextColor(...(col || INK)); doc.text(cl(t), x, y, align ? { align } : undefined); };
  const wrap = (t, w, fs, style) => { doc.setFont('helvetica', style || 'normal'); doc.setFontSize(fs); return cl(t).split('\n').flatMap(l => doc.splitTextToSize(l || ' ', w)); };

  doc.setFillColor(12, 12, 12); doc.rect(0, 0, W, 26, 'F'); doc.setFillColor(...GOLD); doc.rect(0, 26, W, 0.7, 'F');
  let tx = M; if (logo) { try { doc.addImage(logo, 'PNG', M, 3.5, 19, 19); tx = 36; } catch (e) { /* no logo */ } }
  txt('SERVICE HISTORY', tx, 13.5, 20, 'bold', [255, 255, 255]);
  txt(s.businessName || 'Your business', tx, 19.5, 8.5, 'normal', [215, 215, 215]);
  const reg = [s.gasSafeReg ? 'Gas Safe Register No: ' + s.gasSafeReg : '', s.phone || '', s.email || ''].filter(Boolean).join('   ·   ');
  if (reg) txt(reg, tx, 23.6, 7, 'normal', GOLD_T);
  let y = 34;
  [['Property', many ? '' : oneLine(groups[0].addr)], ['Customer', cust.name || ''], ['Date of report', ukd(todayISO())]].filter(m => m[1]).forEach(([a, b]) => {
    txt(a, M, y, 8.6, 'normal', GREY);
    wrap(b, CW - LX, 9.4, 'bold').forEach(ln => { txt(ln, M + LX, y, 9.4, 'bold'); y += 4.4; });
    y += 0.8;
  });
  y += 3;

  let here = '';   // the property being drawn, repeated at the top of its following pages
  const page = () => { doc.addPage(); y = M + 2; if (many && here) { txt(here + ' (continued)', M, y + 2, 8, 'normal', GREY); y += 7; } };
  const visit = v => {
    const rows = v.lines.map(([a, b]) => [a, wrap(b, CW - LX, 9, 'normal')]);
    const height = 11 + rows.reduce((n, r) => n + r[1].length * 4.2 + 1, 0);
    if (y + Math.min(height, 60) > BOTTOM) page();   // keep a visit together unless it is very long
    doc.setFillColor(...GOLD_L); doc.rect(M, y, CW, 7.4, 'F'); doc.setFillColor(...GOLD); doc.rect(M, y, 1.4, 7.4, 'F');
    txt(`${ukd(v.date)}   ${v.title}`, M + 4, y + 5.1, 10, 'bold'); txt(v.ref, W - M - 2, y + 5.1, 8, 'normal', GREY, 'right'); y += 11;
    rows.forEach(([a, b]) => {
      b.forEach((ln, i) => {
        if (y + 4.2 > BOTTOM) page();
        if (!i) txt(a, M + 1, y + 1, 8.4, 'normal', GREY);
        txt(ln, M + LX, y + 1, 9, 'normal'); y += 4.2;
      });
      y += 1;
    });
    y += 3;
  };
  if (many) {
    txt('Properties in this report', M, y, 11, 'bold'); y += 6;
    groups.forEach(g => {
      const a = wrap(oneLine(g.addr), CW - 62, 9, 'bold');
      if (y + a.length * 4.2 + 3 > BOTTOM) page();
      txt(`${g.list.length} record${g.list.length === 1 ? '' : 's'}, last visit ${ukd(g.list[0].date)}`, W - M, y, 8.4, 'normal', GREY, 'right');
      a.forEach(ln => { txt(ln, M, y, 9, 'bold'); y += 4.2; });
      doc.setDrawColor(...LINE); doc.setLineWidth(0.15); doc.line(M, y - 1.8, W - M, y - 1.8); y += 3;
    });
  }
  groups.forEach(g => {
    if (many) {
      here = ''; page(); here = oneLine(g.addr);
      wrap(here, CW, 12, 'bold').forEach(ln => { txt(ln, M, y + 4, 12, 'bold'); y += 5.6; });
      y += 4;
    }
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

/* Service history report: one PDF listing every finished job at a customer's property, or at all of them, ready to email.
   Only this customer's records are used, so an earlier or later owner of the same house is never included.
   Drafts, samples and quotes are left out. The PDF itself is drawn in pdf-svchist.js. */
'use strict';
const SVCH = (() => {
  const nm = s => String(s || '').trim().toLowerCase();
  const mine = (r, c) => r.customerId === c.id || (!r.customerId && nm(c.name) && nm(r.customer && r.customer.name) === nm(c.name));

  /* properties with finished work, the most recently visited first */
  function properties(c) {
    const by = new Map();
    records.filter(r => r.status === 'complete' && !r.sample && !isQuo(r) && addrKey(r.jobAddress) && mine(r, c))
      .sort((a, b) => String(b.inspectionDate).localeCompare(String(a.inspectionDate)) || ORDER[typeOf(a)] - ORDER[typeOf(b)])
      .forEach(r => { const k = addrKey(r.jobAddress); if (!by.has(k)) by.set(k, { key: k, addr: r.jobAddress, list: [] }); by.get(k).list.push(r); });
    return [...by.values()];
  }

  const join = a => a.map(x => String(x || '').trim()).filter(Boolean).join(' · ');
  const yesNo = v => (/^yes$/i.test(v || '') ? 'Yes' : /^no$/i.test(v || '') ? 'No' : '');
  const CLS = { ID: 'Immediately dangerous', AR: 'At risk', NCS: 'Not to current standards' };
  const SERIOUS = ['ID', 'AR', 'At risk', 'Immediately dangerous'];
  /* a defect, with what happened to it afterwards if it was a dangerous one */
  function defect(r, key, cls, text, action) {
    const st = SERIOUS.includes(cls) && (r.dfRes || {})[key];
    return join([(CLS[cls] || cls || 'Defect') + ': ' + (String(text || '').trim() || 'no description'), action ? 'Action: ' + action : '',
      st ? (st.st === 'ack' ? 'Customer informed on ' + ukDate(st.d) + ' and chose not to have it repaired then' : 'Marked fixed on ' + ukDate(st.d)) : '']);
  }

  /* one record as [label, text] lines */
  function lines(r) {
    const t = typeOf(r), out = [], add = (l, v) => { v = String(v || '').trim(); if (v) out.push([l, v]); };
    if (t === 'gas') {
      const probs = WARN.gasProblems(r);
      (r.appliances || []).slice(0, +r.applianceCount || 1).forEach((a, i) => {
        add('Appliance', join([typeText(a), [a.manufacturer, a.model].filter(Boolean).join(' '), a.location === 'Other' ? a.locationOther : a.location, a.serial ? 'Serial ' + a.serial : '']));
        add('Safe to use', yesNo(a.safe));
        probs.filter(p => p.kind === 'app' && p.i === i).forEach(p => add('Failed', p.p.filter(x => x !== 'not safe to use').join(', ')));
      });
      probs.filter(p => p.kind === 'inst').forEach(p => add('Failed', p.text));
      (r.defects || []).slice(0, +r.defectCount || 0).forEach((d, i) => add('Defect', defect(r, 'g' + i, d.cls, d.text, d.action)));
    } else if (t === 'warning') {
      (r.faults || []).slice(0, +r.faultCount || 1).forEach(f => add('Fault', join([CLS[f.cls] || f.cls, f.type, [f.make, f.model].filter(Boolean).join(' '), f.location === 'Other' ? f.locationOther : f.location, f.notes])));
    } else {
      const of = OFORM.of(r), v = k => (of ? OFORM.val(r, k) : r[k] === 'Other' ? r[k + 'Other'] || 'Other' : r[k]), f = of ? r.f : r;
      add('Appliance', join([of ? v('appType') : '', [v('make') || f.manufacturer, f.model].filter(Boolean).join(' '), v('location'), f.serial ? 'Serial ' + f.serial : '']));
      if (t === 'jobsheet') { add('Fault reported', f.reported); add('Found', f.found); add('Work done', f.work); add('Parts fitted', f.parts); add('Result', v('outcome')); }
      if (t === 'service') WARN.reasons(r).filter(x => !/NOT safe/.test(x)).forEach(x => add('Failed', x));
      if (t === 'oil' || t === 'oiltank') (t === 'oil' ? [...OIL.APP, ...OIL.SAFE] : []).forEach(ch => { if (r.chk && r.chk[ch.k] === 'FAIL') add('Failed', join([ch.label, (r.fault || {})[ch.k]])); });
      add('Safe to use', yesNo(f.safe));
      if (t === 'legionella') add('Overall risk', r.overall);
      else if (f.defectClass && f.defectClass !== 'None') add('Defect', defect(r, 'oil', f.defectClass, f.defects, ''));
    }
    const due = (FORM_DOC[t] || [])[1];
    if (due && r.renewal) add('Next due', ukDate(r.renewal));
    return out;
  }

  const entry = r => ({ date: r.inspectionDate, title: formName(r), ref: r.ref || '', lines: lines(r) });

  /* ---- screen ---- */
  let cur = null;   // { c, prop, pdf }
  const button = c => (properties(c).length ? '<button type="button" class="btn block" data-act="svchOpen" style="margin-bottom:12px">Service history report</button>' : '');
  function sheet(inner) {
    let d = document.getElementById('svchSheet');
    if (!d) { d = document.createElement('div'); d.id = 'svchSheet'; d.className = 'sheetbg'; document.body.appendChild(d); }
    d.innerHTML = `<div class="sheet"><div class="grab"></div><h2>Service history report</h2>${inner}<button type="button" class="btn ghost block" data-act="svchClose" style="margin-top:8px">Close</button></div>`;
  }
  const close = () => { cur = null; const d = document.getElementById('svchSheet'); if (d) d.remove(); };
  function open() {
    const c = ui.cust && customers.find(z => z.id === ui.cust.id); if (!c) return;
    const props = properties(c); if (!props.length) return;
    cur = { c, props };
    if (props.length === 1) return make(props[0].key);
    const total = props.reduce((n, p) => n + p.list.length, 0);
    sheet(`<p class="small muted" style="margin-top:0">Which property?</p>
      <button type="button" class="item" data-act="svchAll"><div class="t">All properties</div><div class="s">One PDF · ${props.length} properties · ${total} records</div></button>` + props.map(p => `<button type="button" class="item" data-act="svchProp" data-k="${esc(p.key)}"><div class="t">${esc(addrFirst(p.addr))}</div><div class="s">${p.list.length} record${p.list.length === 1 ? '' : 's'} · last ${esc(ukDate(p.list[0].inspectionDate))}</div></button>`).join(''));
  }
  const safeName = s => String(s || '').replace(/[^\w ]+/g, '').trim();
  /* key = one property, or null for all of them */
  async function make(key) {
    const job = cur, chosen = job ? job.props.filter(p => key === null || p.key === key) : [];
    if (!chosen.length) return;
    sheet('<p class="small muted">Creating PDF…</p>');
    try {
      const blob = await buildHistPdf(chosen.map(p => ({ addr: p.addr, list: p.list.map(entry) })), { name: job.c.name }, settings);
      if (cur !== job) return;   // closed while it was being made
      job.chosen = chosen;
      job.pdf = { blob, name: `Service history - ${chosen.length > 1 ? 'all properties - ' + (safeName(job.c.name) || 'customer') : safeName(addrFirst(chosen[0].addr)) || 'property'}.pdf` };
      const n = chosen.reduce((t, p) => t + p.list.length, 0);
      sheet(`<p class="small muted" style="margin-top:0">${esc(chosen.length > 1 ? chosen.length + ' properties' : addrLine(chosen[0].addr))} · ${n} record${n === 1 ? '' : 's'}</p>
        <button type="button" class="btn gold block" data-act="svchEmail">Email it</button><div style="height:8px"></div>
        <button type="button" class="btn block" data-act="svchSave">Save the PDF</button>`);
    } catch (err) { console.error(err); close(); toast('Could not create the PDF: ' + err.message); }
  }
  function save() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(cur.pdf.blob); a.download = cur.pdf.name; document.body.appendChild(a); a.click(); a.remove();
  }
  async function email() {
    const { c, chosen, pdf } = cur, many = chosen.length > 1;
    copyEmail(c.email);
    const subject = 'Service history – ' + (many ? 'your properties' : addrFirst(chosen[0].addr));
    const text = `Hi ${greetName(c.name)},\n\nPlease find attached the service history for ${many ? 'your properties:\n' + chosen.map(p => '- ' + addrLine(p.addr)).join('\n') : addrLine(chosen[0].addr) + '.'}\n\nKind regards,\n${signOff()}`;
    const file = new File([pdf.blob], pdf.name, { type: 'application/pdf' });
    try { if (canShareFiles({ files: [file] })) { await navigator.share({ files: [file], title: subject, text }); return; } }
    catch (err) { if (err.name === 'AbortError') return; console.warn(err); }
    save();
    openMail(`mailto:${mailAddr(c.email || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text + '\n\n(Attach the downloaded PDF)')}`);
  }
  document.addEventListener('click', e => {
    if (e.target.id === 'svchSheet') { close(); return; }
    const b = e.target.closest('[data-act^="svch"]'); if (!b) return;
    e.stopImmediatePropagation();
    const a = b.dataset.act;
    if (a === 'svchOpen') open();
    else if (a === 'svchAll') make(null);
    else if (a === 'svchProp') make(b.dataset.k);
    else if (a === 'svchClose') close();
    else if (!cur || !cur.pdf) return;
    else if (a === 'svchEmail') email();
    else if (a === 'svchSave') save();
  }, true);
  return { properties, lines, entry, button };
})();

/* One rule for getting out of a page: the button at the top takes you to the page you came from, at the same spot.
   It says Back everywhere, and Close on a form (where Back and Next at the bottom move through the form's own pages). */
(function () {
  const ROOT = ['home', 'customers', 'invoices', 'dash', 'cal', 'tools'];   // the bottom bar pages: nothing to go back to
  const OLD = /^(←\s*)?back( to (settings|invoices|services|tools|the customer|boiler list|the dashboard|the visit))?$/i;
  let stack = [], last = null, going = false;

  const idOf = () => ({ custEdit: ui.cust && ui.cust.id, invEdit: ui.inv && ui.inv.id, invPrint: ui.inv && ui.inv.id, book: ui.book && ui.book.id, expEdit: ui.exp && ui.exp.id, settings: ui.sTab }[ui.view] || '');
  function snap() {
    return { view: ui.view, id: idOf(), invTab: ui.invTab, sTab: ui.sTab, cTab: ui.cTab, calMode: ui.calMode, invFrom: ui.invFrom, book: ui.book, bookFrom: ui.bookFrom,
      rec: ui.view === 'form' && ui.rec ? ui.rec.id : '', job: ui.job, step: ui.step, formFrom: ui.formFrom, toolBack: ui.toolBack, y: 0 };
  }
  const same = (a, b) => a.view === b.view && (a.view === 'form' || a.id === b.id);
  function track() {
    const now = snap();
    if (going || !last) return;
    if (ROOT.includes(now.view)) { stack = []; return; }
    const top = stack[stack.length - 1];
    if (top && same(top, now)) stack.pop();   // the app took you back by itself (Done, Save and so on)
    else if ((last.view !== now.view || (now.view === 'settings' && last.id !== now.id)) && last.view !== 'pick') { last.y = window.scrollY; stack.push(last); if (stack.length > 20) stack.shift(); }
  }

  /* puts a page back as it was; false if the thing on it has since been deleted */
  function restore(s) {
    if (s.view === 'custEdit') { const c = customers.find(x => x.id === s.id); if (!c) return false; ui.cust = JSON.parse(JSON.stringify(c)); }
    if (s.view === 'invEdit' || s.view === 'invPrint') { const i = invoices.find(x => x.id === s.id); if (!i) return false; ui.inv = i; ui.invPdf = null; ui.invFrom = s.invFrom; }
    if (s.view === 'expEdit') { const e = expenses.find(x => x.id === s.id); if (!e) return false; ui.exp = e; }
    if (s.view === 'form') { const r = records.find(x => x.id === s.rec); if (!r) return false; ui.rec = r; ui.job = s.job; ui.step = s.step; ui.formFrom = s.formFrom; ui.showErr = false; ui.pdfs = {}; }
    else { ui.job = null; }
    if (s.view === 'book') { if (!s.book) return false; const live = bookings.find(x => x.id === s.book.id); ui.book = live ? { ...live, types: [...(live.types || [])] } : s.book; ui.bookFrom = s.bookFrom; }
    ui.view = s.view; ui.invTab = s.invTab; ui.sTab = s.sTab; ui.cTab = s.cTab; ui.calMode = s.calMode; ui.toolBack = s.toolBack;
    return true;
  }
  function goPrevious() {
    while (stack.length) {
      const s = stack.pop();
      if (!restore(s)) continue;
      going = true; try { render(); } finally { going = false; }
      setTimeout(() => window.scrollTo(0, s.y), 0);
      return true;
    }
    return false;
  }

  const oldBack = v => [...v.querySelectorAll('button, a.btn, a[data-nav="settings"]')].find(x => !x.closest('.fgback') && (OLD.test(x.textContent.trim()) || x.dataset.act === 'pickCancel'));
  function leave() {
    if (ui.view === 'admin' && ui.admin && ui.admin.person) return accountAct('adBack', {});   // one person's page goes back to the list
    const v = document.querySelector('#view'), old = oldBack(v);
    if (ui.view === 'form') {
      const m = jobRecs() || [ui.rec];
      if (!stack.length) return exitForm();
      if (m.some(r => r.status !== 'complete')) { commitCustomer(m[0]); m.forEach(persistRec); syncAll(); }   // a finished form is only being looked at
      if (!goPrevious()) exitForm();
      return;
    }
    if (old && (old.dataset.tl || old.dataset.bi)) return old.click();   // a page inside Tools knows its own way back
    const visit = ui.view === 'invEdit' && ui.invFrom === 'visit';
    if (goPrevious()) { if (visit && ui.view === 'form') ensureInvPdf(jobRecs() || [ui.rec]).then(() => render()).catch(e => console.error(e)); return; }
    if (old) return old.click();
    if (ui.view === 'settings' && ui.sTab) ui.sTab = ''; else ui.view = 'home';
    render();
  }

  /* draws the top button and puts away the older Back buttons, so there is only ever one */
  function tidy() {
    const v = document.querySelector('#view'); if (!v || document.getElementById('gate')) return;
    const olds = [...v.querySelectorAll('button, a.btn, a[data-nav="settings"]')].filter(x => !x.closest('.fgback') && (OLD.test(x.textContent.trim()) || x.dataset.act === 'pickCancel'));
    olds.forEach(x => { if (x.style.display !== 'none') x.style.display = 'none'; });
    const form = ui.view === 'form';
    const inside = olds.some(x => x.dataset.tl || x.dataset.bi);
    const want = form || inside || !ROOT.includes(ui.view), bar = v.querySelector('.fgback');
    if (form) { const b = document.querySelector('#nav [data-act="back"]'); if (b && /save/i.test(b.textContent) && b.style.visibility !== 'hidden') b.style.visibility = 'hidden'; }
    if (!want) { if (bar) bar.remove(); return; }
    const label = form ? '✕ Close' : '‹ Back';
    if (!bar) v.insertAdjacentHTML('afterbegin', `<div class="fgback"><button type="button" class="btn block" data-back="1">${label}</button></div>`);
  }

  const draw = render;
  render = function () { track(); draw.apply(this, arguments); tidy(); last = snap(); };
  new MutationObserver(tidy).observe(document.querySelector('#view'), { childList: true, subtree: true });   // Tools and Help redraw parts of the page themselves
  window.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('[data-back]')) return leave();
    if (e.target.closest && e.target.closest('#nav [data-nav], #nav [data-act="calOpen"], #nav [data-act="toolsOpen"]')) stack = [];
  }, true);
  tidy(); last = snap();
})();

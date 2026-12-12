/* Finishes your wording from what you have typed on invoices and quotes before.
   Laptop: the rest shows in a light colour, press Tab to take it. Phone: tap the suggestion under the box.
   Everything stays on the device: nothing is sent anywhere. */
(function () {
  const clean = s => String(s == null ? '' : s).trim();
  const split = s => String(s || '').split('\n');
  /* which boxes, and where their past wording comes from */
  function kindOf(el) {
    const n = el.dataset.n, k = el.dataset.k;
    if (n && /^lines\.\d+\.d$/.test(n)) return 'item';
    if (n === 'notes') return 'note';
    if (k && /^lines\.\d+\.name$/.test(k)) return 'item';
    if (k === 'labourDesc') return 'labour';
    if (k === 'title') return 'title';
    if (k === 'scope') return 'scope';
    return null;
  }
  function past(kind) {
    const inv = [...invoices].sort((a, b) => (b.updated || 0) - (a.updated || 0));
    const quo = records.filter(r => r.type === 'quote').sort((a, b) => (b.updated || 0) - (a.updated || 0));
    const out = [];
    if (kind === 'item' || kind === 'labour') {
      if (kind === 'labour') quo.forEach(q => out.push(q.labourDesc));
      inv.forEach(i => (i.lines || []).forEach(l => out.push(l.d)));
      quo.forEach(q => (q.lines || []).forEach(l => out.push(l.name)));
      (settings.qList || []).forEach(x => out.push(x.name));
    } else if (kind === 'note') inv.forEach(i => { if (!/^Quote [A-Z]+-/.test(clean(i.notes))) out.push(...split(i.notes)); });
    else if (kind === 'title') quo.forEach(q => out.push(q.title));
    else if (kind === 'scope') quo.forEach(q => out.push(...split(q.scope)));
    return out.map(clean).filter(Boolean);
  }
  /* the wording used most often that starts with what has been typed (newest wins a tie) */
  function best(kind, typed) {
    const t = typed.toLowerCase(), seen = new Map();
    past(kind).forEach(s => {
      const key = s.toLowerCase();
      if (key.length <= t.length || !key.startsWith(t)) return;
      const hit = seen.get(key); if (hit) hit.n++; else seen.set(key, { s, n: 1 });
    });
    let top = null; seen.forEach(x => { if (!top || x.n > top.n) top = x; });
    return top ? top.s : '';
  }

  let cur = null;   // { el, start, full, ghost, chip }
  function clear() { if (!cur) return; if (cur.ghost) cur.ghost.remove(); cur.chip.remove(); cur = null; }
  /* only the line being typed, and only when the cursor is at its end */
  function lineAt(el) {
    const v = el.value, at = el.selectionStart;
    if (at == null || at !== el.selectionEnd || (at < v.length && v[at] !== '\n')) return null;
    const start = v.lastIndexOf('\n', at - 1) + 1;
    return { start: at === 0 ? 0 : start, end: at, text: v.slice(at === 0 ? 0 : start, at) };
  }
  function show(el) {
    clear();
    const kind = kindOf(el), line = kind && lineAt(el);
    if (!line || line.text.trim().length < 2) return;
    const typed = line.text.replace(/^\s+/, ''), full = best(kind, typed);
    if (!full) return;
    const box = el.closest('label'); if (!box) return;
    box.classList.add('sgw');
    const chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'sgchip';
    const small = document.createElement('small'), b = document.createElement('b');
    small.textContent = matchMedia('(pointer:fine)').matches ? 'Press Tab or click' : 'Tap to use';
    b.textContent = full; chip.append(b, small);
    el.after(chip);
    let ghost = null;
    if (el.tagName === 'INPUT' && el.scrollWidth <= el.clientWidth) {
      const cs = getComputedStyle(el);
      ghost = document.createElement('div'); ghost.className = 'sgghost'; ghost.setAttribute('aria-hidden', 'true');
      Object.assign(ghost.style, { left: el.offsetLeft + 'px', top: el.offsetTop + 'px', width: el.offsetWidth + 'px', height: el.offsetHeight + 'px', font: cs.font, letterSpacing: cs.letterSpacing,
        paddingLeft: (parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth)) + 'px', paddingRight: cs.paddingRight });
      const hid = document.createElement('i'), rest = document.createElement('b');
      hid.textContent = el.value; rest.textContent = full.slice(typed.length); ghost.append(hid, rest);
      box.append(ghost);
    }
    cur = { el, start: line.start + (line.text.length - typed.length), end: line.end, full, ghost, chip };
  }
  function take() {
    if (!cur) return;
    const { el, start, end, full } = cur;
    clear();
    el.value = el.value.slice(0, start) + full + el.value.slice(end);
    el.focus();
    try { el.setSelectionRange(start + full.length, start + full.length); } catch (e) { }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    clear();   // the input event above may have offered a longer one
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  document.addEventListener('input', e => { if (e.target && e.target.dataset && kindOf(e.target)) show(e.target); });
  document.addEventListener('keydown', e => {
    if (!cur || e.target !== cur.el) return;
    if ((e.key === 'Tab' && !e.shiftKey) || (e.key === 'ArrowRight' && cur.ghost)) { e.preventDefault(); take(); }
    else if (e.key === 'Escape') clear();
  });
  document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.sgchip')) e.preventDefault(); }, true);   // keep the keyboard up
  document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.sgchip')) e.preventDefault(); }, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.sgchip')) { e.preventDefault(); e.stopImmediatePropagation(); take(); } }, true);
  document.addEventListener('focusout', e => { if (cur && e.target === cur.el) setTimeout(() => { if (cur && document.activeElement !== cur.el) clear(); }, 150); });
})();

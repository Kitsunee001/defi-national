// app.js : event wiring and boot. Loaded last.
{
  const isText = t => t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type === 'text');
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-a]');
    if (!t || t.disabled) return;
    const fn = ACT[t.dataset.a];
    if (!fn) return;
    e.preventDefault();
    try { fn(t, e); } catch (err) { console.error(err); toast('Action impossible, réessaie.'); }
  });
  document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.in && isText(t) && INP[t.dataset.in]) INP[t.dataset.in](t, e); });
  document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.in && !isText(t) && INP[t.dataset.in]) INP[t.dataset.in](t, e); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
  document.addEventListener('focusout', () => setTimeout(() => { if (renderPending) render(); }, 0));
  window.addEventListener('hashchange', route);
  setInterval(() => {
    if (!ST.live) return;
    const c = $('#liveClock');
    if (c) c.textContent = clockTxt(Date.now() - ST.live.t0);
    updateLivePill();
  }, 1000);
  setInterval(() => { if (ST.view === 'spots') render(); }, 300000);
  tipInit();
  route();
  connectDB();
}

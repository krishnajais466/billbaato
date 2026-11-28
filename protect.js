/* BillBaato anti-inspect deterrent (28 Nov 2026).
   Disables right-click and the common inspect shortcuts (F12,
   Ctrl+Shift+I / J / C, Ctrl+U) on every page that loads this file.
   Plain script, no Firebase, no modules - it only listens for those
   keys and the context menu, so it cannot break any button, login,
   scan, or split flow.

   HONEST NOTE: this is only a deterrent. A website's HTML/JS can
   never be truly hidden from a browser - anyone determined can still
   see it. Real secrets (API keys) must never be in the files at all
   and stay server-side only (Netlify/Vercel env vars), which is how
   BillBaato already handles the Gemini key. */
(function () {
  // No right-click menu.
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // Block the common inspect shortcuts.
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    if (e.key === 'F12') { e.preventDefault(); return; }
    if (e.ctrlKey && e.shiftKey && (k === 'i' || k === 'j' || k === 'c')) { e.preventDefault(); return; }
    if (e.ctrlKey && k === 'u') { e.preventDefault(); return; }
  });
})();

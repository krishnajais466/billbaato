/* BillBaato custom cursor (28 Nov 2026), like Vibe Checker.
   A small sage-green dot + a ring that follows the mouse smoothly
   and grows a little over buttons and links. Light and subtle only:
   one rAF loop, transform-only movement, no trailing effect, no lag.
   Plain script, no Firebase - it never touches clicks or taps:
   both elements have pointer-events: none, so every button, login,
   scan, and split flow works exactly as before.
   Touch devices (phones/tablets): the cursor is hidden/disabled
   automatically - it only runs when the device has a fine pointer
   (a mouse/trackpad) and the user has not asked for reduced motion. */
(function () {
  if (!window.matchMedia) return;
  if (!window.matchMedia('(pointer: fine)').matches) return; // touch: off
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var dot = document.createElement('div');
  dot.className = 'bb-cursor-dot';
  dot.setAttribute('aria-hidden', 'true');
  var ring = document.createElement('div');
  ring.className = 'bb-cursor-ring';
  ring.setAttribute('aria-hidden', 'true');
  document.body.appendChild(dot);
  document.body.appendChild(ring);

  var x = -100, y = -100, rx = -100, ry = -100, shown = false;
  function place(el, px, py) {
    el.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-50%)';
  }
  document.addEventListener('mousemove', function (e) {
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; dot.classList.add('on'); ring.classList.add('on'); }
    place(dot, x, y);
  }, { passive: true });
  // Smooth follow for the ring: it eases toward the dot, never lags.
  (function loop() {
    rx += (x - rx) * 0.18;
    ry += (y - ry) * 0.18;
    if (shown) place(ring, rx, ry);
    requestAnimationFrame(loop);
  })();
  // Grow a little over anything you can tap or click.
  document.addEventListener('mouseover', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('a, button, input, select, textarea, label, [role="button"]') : null;
    ring.classList.toggle('grow', !!t);
    dot.classList.toggle('grow', !!t);
  }, { passive: true });
  document.addEventListener('mouseleave', function () {
    shown = false; dot.classList.remove('on'); ring.classList.remove('on');
  });
})();

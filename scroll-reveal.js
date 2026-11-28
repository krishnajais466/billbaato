// Scroll animation for every BillBaato page (20 Nov 2026, kept simple
// 28 Nov 2026): smooth, subtle fade + slide as sections appear while
// scrolling. Slow and gentle only (0.6s), never over-the-top.
// Plain script (no Firebase, no modules) so it works on every page, even
// if a page's module script fails. The hidden state is only added BY this
// script - if it never loads, or JS is off, everything stays visible.
//
// What it animates: every .dark-card and .steps-grid on the page, plus
// cards added later by JS (MutationObserver re-scans). Cards that already
// had a load-time .rise animation are converted to scroll-reveal instead,
// keeping their rise-N stagger as the scroll delay, so nothing animates
// twice and nothing is left hidden below the fold.
// Respects prefers-reduced-motion: the CSS shows everything at once.
(function () {
  var RISE_DELAYS = { 'rise-1': 0.05, 'rise-2': 0.16, 'rise-3': 0.28, 'rise-4': 0.4, 'rise-5': 0.52, 'rise-6': 0.64 };
  var SELECTOR = '.dark-card, .steps-grid, .simple-steps, .transfer-row, .site-footer, .scroll-reveal-soft';

  function prepare(el, index) {
    if (el.classList.contains('scroll-reveal') || el.classList.contains('scroll-reveal-done')) return;
    var delay = 0;
    Object.keys(RISE_DELAYS).forEach(function (cls) {
      if (el.classList.contains(cls)) delay = Math.max(delay, RISE_DELAYS[cls]);
    });
    // Drop the load-time rise animation so the scroll animation owns it.
    el.classList.remove('rise', 'rise-1', 'rise-2', 'rise-3', 'rise-4', 'rise-5', 'rise-6');
    // Gentle stagger across cards on the same page (capped so a long page
    // never makes a card wait too long).
    delay = Math.max(delay, Math.min(index * 0.08, 0.4));
    el.style.transitionDelay = delay + 's';
    el.classList.add('scroll-reveal');
  }

  function revealAll() {
    var cards = Array.prototype.slice.call(document.querySelectorAll(SELECTOR));
    cards.forEach(function (el, i) { prepare(el, i); });
    return cards;
  }

  function start() {
    var cards = revealAll();
    if (!('IntersectionObserver' in window)) {
      cards.forEach(function (el) { el.classList.add('visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          entry.target.classList.add('scroll-reveal-done');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    cards.forEach(function (el) { io.observe(el); });

    // Cards rendered later by a page's own JS (host/bill lists, history).
    if ('MutationObserver' in window) {
      var mo = new MutationObserver(function () {
        var fresh = revealAll();
        fresh.forEach(function (el) {
          if (!el.classList.contains('visible')) io.observe(el);
        });
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

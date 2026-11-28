/* BillBaato shared header menu (hamburger) - plain script, no Firebase.
   Every page loads this right after its nav. It only touches the header:
   toggles the mobile menu, closes it on link tap / outside tap / Escape /
   swipe-down, and handles Sign out. The button lives INSIDE the header
   bar (never floating) and scrolls away with it.

   SIGN IN / SIGN OUT RULE (20 Nov 2026): the menu and the header nav show
   ONLY ONE of them - "Sign in" when signed out, "Sign out" when signed
   in, never both. Default (before Firebase answers) is signed OUT, so
   Sign out starts hidden. nav-auth.js (module, loaded after this file)
   calls window.__bb_setNavAuth(true/false) when Firebase reports the
   real auth state. */
(function () {
  var nav = document.querySelector('.topnav');
  var btn = document.getElementById('navToggle');
  var menu = document.getElementById('mobileMenu');
  if (!nav || !btn || !menu) return;

  /* ---- Sign in / Sign out: exactly one visible, everywhere ---- */
  function setNavAuth(signedIn) {
    var showSignIn = !signedIn;
    var signIns = document.querySelectorAll('.nav-signin, .mobile-signin');
    var signOuts = document.querySelectorAll('.nav-signout, .mobile-signout');
    for (var i = 0; i < signIns.length; i++) signIns[i].hidden = !showSignIn;
    for (var j = 0; j < signOuts.length; j++) signOuts[j].hidden = showSignIn;
    window.__bb_signedIn = !!signedIn;
  }
  window.__bb_setNavAuth = setNavAuth;
  setNavAuth(false); /* default: signed out until Firebase says otherwise */

  /* ---- One shared sign-out for the header button + the menu item ---- */
  function doSignOut() {
    close();
    if (typeof window.__bb_signOut === 'function') { window.__bb_signOut(); return; }
    try { sessionStorage.removeItem('billbaato_guest'); } catch (err) { /* ignore */ }
    window.location.href = 'login.html';
  }

  /* Menu-bar opening animation (28 Nov 2026): adding .nav-open starts
     the menuBarOpen slide + fade animation in style.css. */
  function open() {
    nav.classList.add('nav-open');
    btn.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Close menu');
  }
  function close() {
    nav.classList.remove('nav-open');
    btn.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open menu');
  }
  function isOpen() { return nav.classList.contains('nav-open'); }

  // Tap the button: toggle, with the hard open/close animation.
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (isOpen()) close(); else open();
  });

  // Header "Sign out" button (desktop nav): same working sign-out.
  var headerSignOut = document.getElementById('navSignOutLink');
  if (headerSignOut) headerSignOut.addEventListener('click', doSignOut);

  // Tap a link: navigate and close. Tap Sign out in the menu: sign out.
  menu.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('a, button') : null;
    if (!t) return;
    if (t.id === 'navSignOut') {
      e.preventDefault();
      doSignOut();
      return;
    }
    close();
  });

  // Tap anywhere outside the header/menu: close.
  document.addEventListener('click', function (e) {
    if (isOpen() && !nav.contains(e.target) && !menu.contains(e.target)) close();
  });

  // Escape: close.
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
  });

  // Swipe the panel down (touch screens): close.
  var startY = null, startX = null;
  menu.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    startY = t.clientY; startX = t.clientX;
  }, { passive: true });
  menu.addEventListener('touchend', function (e) {
    if (startY === null) return;
    var t = e.changedTouches[0];
    var dy = t.clientY - startY, dx = t.clientX - startX;
    if (dy > 60 && Math.abs(dy) > Math.abs(dx)) close();
    startY = null; startX = null;
  }, { passive: true });
})();

/* Follow the system light/dark setting automatically when the user has
   not picked a theme by hand. The manual toggle stores a choice, and
   that stored choice always wins. */
(function () {
  /* System theme (28 Nov 2026): default is always the device's system
     setting. No stored choice -> follow the system live, on every load
     and whenever the system mode changes. The header toggle is only an
     override: once tapped it stores a choice, and that choice wins
     until the user clears it (site data). */
  try {
    if (localStorage.getItem('billbaato_theme')) return;
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var apply = function () { document.body.classList.toggle('dark', mq.matches); };
    apply();
    if (mq.addEventListener) mq.addEventListener('change', apply);
  } catch (e) { /* ignore */ }
})();

// BillBaato skeleton loading screen (shared by every page).
// The skeleton overlay is plain HTML in each page, painted on first
// paint. This script fades it out once the page has loaded, or after
// 1.5 seconds at the latest, so it never stays on screen. If this
// script never runs, the CSS hides the overlay on its own after ~3s.
(function () {
  function hide() {
    var sk = document.getElementById('skeletonScreen');
    if (sk) sk.classList.add('skeleton-done');
  }
  if (document.readyState === 'complete') {
    setTimeout(hide, 350);
  } else {
    window.addEventListener('load', function () { setTimeout(hide, 350); });
    setTimeout(hide, 1500);
  }
})();

// BillBaato skeleton loading screen (shared by every page).
// The skeleton overlay is plain HTML in each page, painted on first
// paint. It hides as soon as the page content is ready
// (DOMContentLoaded), NOT after window load - load waits for every
// CDN script and font, which made page switches feel slow. The short
// cap below is only a fallback so it never stays on screen.
(function () {
  function hide() {
    var sk = document.getElementById('skeletonScreen');
    if (sk) sk.classList.add('skeleton-done');
  }
  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    setTimeout(hide, 120);
  } else {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(hide, 120); });
    setTimeout(hide, 700);
  }
})();

/* BillBaato cookie consent banner.
   Shows a small fixed banner at the bottom of the page until the
   visitor picks Accept or Decline. Either choice is saved in
   localStorage under "cookieConsent" ("accepted" or "declined") and
   the banner does not show again on the next visit. Decline is a
   real choice: it saves "declined" and hides the banner, same as
   Accept. The banner is non-modal, so the page stays usable. */
(function () {
  var KEY = 'cookieConsent';

  function savedChoice() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function saveChoice(value) {
    try {
      localStorage.setItem(KEY, value);
    } catch (e) {
      /* Storage unavailable: the choice still hides the banner. */
    }
  }

  function showBanner() {
    if (document.getElementById('cookieBanner')) return;

    var banner = document.createElement('div');
    banner.id = 'cookieBanner';
    banner.className = 'cookie-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Cookie consent');

    var inner = document.createElement('div');
    inner.className = 'cookie-banner-inner';

    var text = document.createElement('p');
    text.textContent = 'We use cookies to keep you signed in with Firebase, so you stay signed in when you come back. We set no advertising or tracking cookies. Read our ';
    var link = document.createElement('a');
    link.href = 'privacy.html';
    link.textContent = 'Privacy Policy';
    text.appendChild(link);
    text.appendChild(document.createTextNode('.'));

    var actions = document.createElement('div');
    actions.className = 'cookie-banner-actions';

    var acceptBtn = document.createElement('button');
    acceptBtn.type = 'button';
    acceptBtn.className = 'cookie-banner-accept';
    acceptBtn.textContent = 'Accept';

    var declineBtn = document.createElement('button');
    declineBtn.type = 'button';
    declineBtn.className = 'cookie-banner-decline';
    declineBtn.textContent = 'Decline';

    function choose(value) {
      saveChoice(value);
      if (banner.parentNode) banner.parentNode.removeChild(banner);
    }

    acceptBtn.addEventListener('click', function () { choose('accepted'); });
    declineBtn.addEventListener('click', function () { choose('declined'); });

    actions.appendChild(acceptBtn);
    actions.appendChild(declineBtn);
    inner.appendChild(text);
    inner.appendChild(actions);
    banner.appendChild(inner);
    document.body.appendChild(banner);
  }

  var choice = savedChoice();
  if (choice === 'accepted' || choice === 'declined') return;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showBanner);
  } else {
    showBanner();
  }
})();

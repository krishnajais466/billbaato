/* BillBaato nav auth state (20 Nov 2026) — module, loads right after nav.js
   on all 11 pages. Listens to Firebase auth and tells nav.js (plain script)
   whether a user is signed in, so the header + hamburger menu show ONLY
   "Sign in" (signed out) or ONLY "Sign out" (signed in) — never both.
   Guest mode is NOT signed in: guests see "Sign in" too.
   Also registers a fallback window.__bb_signOut. Pages with their own
   working sign-out (account.html, host.html) overwrite it with theirs,
   because their module scripts run after this one. */
import { auth, onAuthStateChanged, signOut } from './firebase-config.js';

if (typeof window.__bb_signOut !== 'function') {
  window.__bb_signOut = async function () {
    try { sessionStorage.removeItem('billbaato_guest'); } catch (e) { /* ignore */ }
    try { await signOut(auth); } catch (e) { /* sign-out failed; user still goes to login */ }
    window.location.href = 'login.html';
  };
}

onAuthStateChanged(auth, (user) => {
  window.__bb_signedIn = !!user;
  if (typeof window.__bb_setNavAuth === 'function') window.__bb_setNavAuth(!!user);
});

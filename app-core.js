/* BillBaato shared helpers - security first.
   No secrets here. Firebase web config lives in firebase-config.js
   (web keys are public by design; real protection comes from
   Firebase Auth + Firestore security rules - see firestore.rules). */

/** Escape text before putting it into the page. Never use innerHTML with user data. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Create an element with safe text content. */
export function el(tag, text, className) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

/** Show a plain message box (no HTML injection). */
export function showMsg(box, text, kind = 'error') {
  if (!box) return;
  box.classList.remove('hidden', 'msg-error', 'msg-ok', 'msg-info');
  box.classList.add('msg', `msg-${kind}`);
  box.textContent = text;
}
export function hideMsg(box) {
  if (!box) return;
  box.classList.add('hidden');
  box.textContent = '';
}

/* ---------- Plain-language Firebase auth errors ---------- */
/** Turn a Firebase auth error into a message a beginner can act on.
    Never show the raw error object - it leaks internals and confuses. */
export function authErrorMessage(err) {
  const code = (err && err.code) || '';
  // Log the real error for debugging - the screen message stays plain.
  if (typeof console !== 'undefined' && console.error && code) {
    console.error('[BillBaato auth]', code, (err && err.message) || '');
  }
  switch (code) {
    case 'auth/unauthorized-domain':
      return 'Sign-in is not set up for this website yet. Try again later, or sign in with email.';
    case 'auth/invalid-email':
      return 'That email does not look right. Check it and try again.';
    case 'auth/user-not-found':
      return 'No account with this email. Make an account first, or check the email.';
    case 'auth/wrong-password':
      return 'Wrong password. Try again, or tap “Forgot password?” to make a new one.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in instead, or reset the password.';
    case 'auth/weak-password':
      return 'That password is too easy to guess. Use 6 or more letters and numbers.';
    case 'auth/operation-not-allowed':
      return 'This way of signing in is switched off. Try another way.';
    case 'auth/internal-error':
      return 'Google sign-in did not work this time. Your Google account is fine. Try again, or sign in with email.';
    case 'auth/invalid-api-key':
      return 'Sign-in is not set up right. Try again later.';
    case 'auth/app-not-authorized':
      return 'Sign-in is not set up right. Try again later.';
    case 'auth/invalid-credential':
      return 'Those sign-in details did not work. Try again, or use another way to sign in.';
    case 'auth/user-disabled':
      return 'This account is closed. Ask the app owner for help.';
    case 'auth/web-storage-unsupported':
      return 'Your browser is blocking sign-in. Turn off private browsing and try again.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Sign-in does not work in this browser. Try Chrome on your phone, or carry on as a guest.';
    case 'auth/timeout':
      return 'Sign-in took too long. Check your internet and try again.';
    case 'auth/missing-or-invalid-nonce':
      return 'Sign-in did not pass a safety check. Reload the page and try again.';
    case 'auth/popup-blocked':
      return 'The Google sign-in window was blocked. Signing in another way instead - please wait.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was closed. Tap the Google button again.';
    case 'auth/account-exists-with-different-credential':
      return 'This email was used with another sign-in way. Use the way you used before.';
    case 'auth/invalid-phone-number':
      return 'That phone number does not look right. Add the country code, like +91 98765 43210.';
    case 'auth/missing-phone-number':
      return 'Type your phone number first.';
    case 'auth/captcha-check-failed':
      return 'The safety check did not work. Reload the page and try again.';
    case 'auth/invalid-verification-code':
      return 'Wrong code. Check the 6-digit code and try again.';
    case 'auth/code-expired':
      return 'That code is too old. Tap Resend for a new code.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'No internet. Check your connection and try again.';
    case 'auth/requires-recent-login':
      return 'For safety, sign out and sign in again, then try again.';
    case 'auth/credential-already-in-use':
      return 'This phone number is already linked to another account.';
    default:
      // Never hide the real code: it is the only way to know what failed.
      return code
        ? `Sign-in did not work. Check your internet and try again.`
        : 'Sign-in failed. Check your connection and try again.';
  }
}

/* ---------- Saved profile name (fallback when Firebase displayName is empty) ----------
   The name typed at sign-up is saved on this device. The Account page uses
   it when the Firebase profile has no displayName yet (older accounts, or a
   sign-up where updateProfile had not finished). Never shows a blank name. */
const PROFILE_NAME_KEY = 'billbaato_profile_name';
export function saveProfileName(name) {
  try { if (name) localStorage.setItem(PROFILE_NAME_KEY, String(name).trim()); } catch { /* ignore */ }
}
export function storedProfileName() {
  try { return localStorage.getItem(PROFILE_NAME_KEY) || ''; } catch { return ''; }
}

/* ---------- Saved account profile (Google sign-in, 20 Nov 2026) ----------
   After a Google sign-in, the Google name, email and photo are SAVED on
   this device (localStorage) so the Account page can show them at once,
   even on a slow connection - it reads the saved profile first and only
   then refreshes from Firebase in the background. The same profile is
   also written to Firestore users/{uid} (best-effort; see
   saveSignedInProfile below - it must never block sign-in). */
const PROFILE_KEY = 'billbaato_profile_v1';
export function saveProfile(user) {
  if (!user) return;
  try {
    const p = {
      name: user.displayName || '',
      email: user.email || '',
      photo: user.photoURL || '',
      phone: user.phoneNumber || '',
      uid: user.uid || '',
      savedAt: Date.now()
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    // Keep the old name-only key in sync for older code paths.
    if (p.name) saveProfileName(p.name);
  } catch { /* storage blocked - Firebase profile is the fallback */ }
}
export function storedProfile() {
  try {
    const v = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    return v && typeof v === 'object' ? v : null;
  } catch { return null; }
}
/** Best photo URL: Firebase photoURL, then the saved Google photo. */
export function profilePhoto(user) {
  if (user && user.photoURL) return user.photoURL;
  const saved = storedProfile();
  return (saved && saved.photo) || '';
}
/** Best email: Firebase email, then the saved Google email. */
export function profileEmail(user) {
  if (user && user.email) return user.email;
  const saved = storedProfile();
  return (saved && saved.email) || '';
}

/** Save a signed-in user's profile everywhere it is needed.
    1) localStorage first, always - the Account page reads this at once.
    2) Firestore users/{uid} (merge), best-effort only: if the rules are
       not deployed yet or the device is offline, the write fails quietly
       and sign-in still succeeds - the localStorage copy is enough. */
export async function saveSignedInProfile(user) {
  saveProfile(user);
  if (!user || !user.uid) return;
  try {
    const { db, doc, setDoc, serverTimestamp } = await import('./firebase-config.js');
    await setDoc(doc(db, 'users', user.uid), {
      displayName: user.displayName || '',
      email: user.email || '',
      photoURL: user.photoURL || '',
      phoneNumber: user.phoneNumber || '',
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch { /* rules not deployed / offline - local copy is enough */ }
}
/** Best display name: Firebase displayName, then the name saved at sign-up / Google sign-in, then the email prefix. Never blank. */
export function profileName(user) {
  if (user && user.displayName) return user.displayName;
  const saved = storedProfile();
  if (saved && saved.name) return saved.name;
  const savedName = storedProfileName();
  if (savedName) return savedName;
  const email = profileEmail(user);
  if (email) return email.split('@')[0];
  return 'Not set';
}
/** First letter of a name, for the fallback avatar circle. */
export function profileInitial(name) {
  const n = String(name || '').trim();
  return n ? n[0].toUpperCase() : '?';
}

/* ---------- Validation ---------- */
export function validName(name) {
  const v = String(name || '').trim();
  return v.length >= 2 && v.length <= 40 && !/[<>]/.test(v);
}
export function validPhone(phone) {
  // E.164: + followed by 10-15 digits
  return /^\+[1-9]\d{9,14}$/.test(String(phone || '').trim().replace(/[\s-]/g, ''));
}
/** Simple email check: something@something.tld, no spaces. */
export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}
/** Firebase needs at least 6 characters for email/password accounts. */
export function validPassword(pw) {
  return String(pw || '').length >= 6;
}

/* ---------- Paying the host (UPI) ----------
   No money moves inside BillBaato. A "Pay now" tap just opens the
   friend's own payment app with a UPI link (upi://pay) that already
   has the host's UPI ID and the amount filled in - the friend checks
   it and pays there. The host's QR photo is only shown, never sent
   anywhere by the app. */
export function validUpiId(v) {
  return /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(String(v || '').trim());
}
export function upiPayLink(upiId, amount, payeeName) {
  const pa = String(upiId || '').trim();
  if (!validUpiId(pa)) return '';
  const am = (Math.round(Number(amount || 0) * 100) / 100).toFixed(2);
  const q = new URLSearchParams({ pa, pn: payeeName || 'BillBaato', am, cu: 'INR', tn: 'BillBaato bill' });
  return `upi://pay?${q.toString()}`;
}
/* ---------- Host payment details (QR code preview) ----------
   The host's UPI ID lives in ONE place now: My Account. It is saved
   on this phone (localStorage) and copied onto each bill the host
   makes, so friends see the QR code on the bill page. No bill page
   asks anyone to type a UPI ID. The QR code itself is made from the
   saved UPI ID as a plain picture (api.qrserver.com, a free public
   QR picture service - no key, no account); a host-uploaded QR photo
   is used instead when the host added one. */
export const HOST_PAY_KEY = 'billbaato_host_pay_v1';
export function loadHostPay() {
  try {
    const p = JSON.parse(localStorage.getItem(HOST_PAY_KEY) || '{}');
    return { upi: String(p.upi || '').trim(), qr: p.qr || '' };
  } catch { return { upi: '', qr: '' }; }
}
export function saveHostPay(pay) {
  try { localStorage.setItem(HOST_PAY_KEY, JSON.stringify({ upi: String(pay.upi || '').trim(), qr: pay.qr || '' })); } catch { /* storage full - the bill still saves */ }
}
export function qrCodeImageUrl(upiId, payeeName) {
  if (!validUpiId(upiId)) return '';
  // Build the UPI link by hand and encode it ONCE for the QR service,
  // so the QR code holds exactly "upi://pay?pa=name@bank&pn=...".
  const link = `upi://pay?pa=${encodeURIComponent(String(upiId).trim())}&pn=${encodeURIComponent(payeeName || 'BillBaato')}&cu=INR`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(link)}`;
}
export function normalisePhone(raw) {
  let v = String(raw || '').trim().replace(/[\s-]/g, '');
  if (/^\d{10}$/.test(v)) v = '+91' + v; // India default, like the original app
  return v;
}
export function validUpi(vpa) {
  return /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(String(vpa || '').trim());
}
export function validAmount(n) {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 && v <= 1000000;
}
export function validOtp(code) {
  return /^\d{6}$/.test(String(code || '').trim());
}

/* ---------- Rate limiting (client-side; server rules are the real backstop) ---------- */
const LIMITS_KEY = 'billbaato_limits_v1';
function loadLimits() {
  try { return JSON.parse(localStorage.getItem(LIMITS_KEY) || '{}'); } catch { return {}; }
}
function saveLimits(l) {
  try { localStorage.setItem(LIMITS_KEY, JSON.stringify(l)); } catch { /* storage full/blocked */ }
}
/**
 * Allow at most `max` actions of `key` per `windowMs`. Returns { allowed, waitSec }.
 * Wrong OTP tries use their own counter with a longer lockout.
 */
export function rateCheck(key, max, windowMs) {
  const now = Date.now();
  const all = loadLimits();
  const rec = all[key] || { count: 0, resetAt: now + windowMs };
  if (now > rec.resetAt) { rec.count = 0; rec.resetAt = now + windowMs; }
  if (rec.count >= max) {
    return { allowed: false, waitSec: Math.ceil((rec.resetAt - now) / 1000) };
  }
  rec.count += 1;
  all[key] = rec;
  saveLimits(all);
  return { allowed: true, waitSec: 0 };
}
export function resetLimit(key) {
  const all = loadLimits();
  delete all[key];
  saveLimits(all);
}

/* ---------- Guest (offline) store - used only when Firebase is unavailable ---------- */
const GUEST_KEY = 'billbaato_guest_v1';
export function guestLoad() {
  try { return JSON.parse(localStorage.getItem(GUEST_KEY) || '{"bills":[]}'); } catch { return { bills: [] }; }
}
export function guestSave(data) {
  try { localStorage.setItem(GUEST_KEY, JSON.stringify(data)); } catch { /* ignore */ }
}
export function guestBillId() {
  return 'guest_' + Math.random().toString(36).slice(2, 9);
}

/* ---------- Bill model (shared by every page) ----------
   bill = {
     id, hostUid, hostName, mode: 'equal' | 'itemized',
     people: [{ name, paid }],        // paid = what that person already paid
     items: [{ name, price, category, claimedBy: [names] }],
     totalAmount, peopleCount, createdAt (ISO), updatedAt,
     settlements: { 'From>To': true } // transfers marked settled
   }
   Equal mode: every item is claimed by everyone. Itemized/unequal: each
   item lists the people who shared it. A person's share is the sum of
   their claimed slices; balance = paid − share. */

/** Indian rupee formatting: ₹300.00 */
export function formatINR(n) {
  return '₹' + Number(n || 0).toFixed(2);
}

export const CATEGORIES = ['food', 'travel', 'stay', 'fun', 'other'];
export function categoryLabel(c) {
  return { food: 'Food', travel: 'Travel', stay: 'Stay', fun: 'Fun', other: 'Other' }[c] || 'Other';
}

/** Who owes whom, in plain numbers. Greedy match: biggest debtor pays
    biggest creditor first, so the list stays short and readable. */
export function computeSettlement(bill) {
  const people = bill.people || [];
  const names = people.map((p) => p.name);
  const shares = {};
  names.forEach((n) => { shares[n] = 0; });
  (bill.items || []).forEach((it) => {
    const claim = (it.claimedBy && it.claimedBy.length) ? it.claimedBy : names;
    const per = Number(it.price || 0) / Math.max(1, claim.length);
    claim.forEach((n) => { if (n in shares) shares[n] += per; });
  });
  const balances = {};
  names.forEach((n) => {
    const paid = Number((people.find((p) => p.name === n) || {}).paid || 0);
    balances[n] = Math.round((paid - (shares[n] || 0)) * 100) / 100;
  });
  const debtors = names.filter((n) => balances[n] < -0.009)
    .map((n) => ({ name: n, amt: -balances[n] })).sort((a, b) => b.amt - a.amt);
  const creditors = names.filter((n) => balances[n] > 0.009)
    .map((n) => ({ name: n, amt: balances[n] })).sort((a, b) => b.amt - a.amt);
  const transfers = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(debtors[i].amt, creditors[j].amt);
    transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: Math.round(amt * 100) / 100 });
    debtors[i].amt -= amt; creditors[j].amt -= amt;
    if (debtors[i].amt < 0.01) i++;
    if (creditors[j].amt < 0.01) j++;
  }
  return { shares, balances, transfers };
}

export function transferKey(t) { return `${t.from}>${t.to}`; }

/** "Rohan owes Aarav ₹175" - one plain line per transfer. */
export function transferText(t) {
  return `${t.from} owes ${t.to} ${formatINR(t.amount)}`;
}

/** Totals per category: where the money went. */
export function categoryTotals(items) {
  const out = {};
  (items || []).forEach((it) => {
    const c = CATEGORIES.includes(it.category) ? it.category : 'other';
    out[c] = (out[c] || 0) + Number(it.price || 0);
  });
  return out;
}

/* ---------- Local bill store (history + offline) ---------- */
const BILLS_KEY = 'billbaato_bills_v1';
export function loadBills() {
  try { const v = JSON.parse(localStorage.getItem(BILLS_KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
export function saveBills(list) {
  try { localStorage.setItem(BILLS_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}
export function upsertBill(bill) {
  const list = loadBills();
  const i = list.findIndex((b) => b.id === bill.id);
  if (i >= 0) list[i] = bill; else list.unshift(bill);
  saveBills(list.slice(0, 100));
  return bill;
}
export function deleteLocalBill(id) {
  saveBills(loadBills().filter((b) => b.id !== id));
}
export function getLocalBill(id) {
  return loadBills().find((b) => b.id === id) || null;
}

/* ---------- Groups store ---------- */
const GROUPS_KEY = 'billbaato_groups_v1';
export function loadGroups() {
  try { const v = JSON.parse(localStorage.getItem(GROUPS_KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
export function saveGroups(list) {
  try { localStorage.setItem(GROUPS_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

/* ---------- Settled marks (per bill, per transfer) ---------- */
const SETTLED_KEY = 'billbaato_settled_v1';
export function loadSettled() {
  try { return JSON.parse(localStorage.getItem(SETTLED_KEY) || '{}'); } catch { return {}; }
}
export function saveSettled(map) {
  try { localStorage.setItem(SETTLED_KEY, JSON.stringify(map)); } catch { /* ignore */ }
}
export function isSettled(billId, t) {
  return !!((loadSettled()[billId] || {})[transferKey(t)]);
}
export function markSettled(billId, t, done) {
  const map = loadSettled();
  map[billId] = map[billId] || {};
  if (done) map[billId][transferKey(t)] = true; else delete map[billId][transferKey(t)];
  saveSettled(map);
}

/* ---------- Sample bill for "Try it without signing in" ----------
   Only ever shown when the user taps the demo button - never auto-loaded. */
export function demoBill() {
  return {
    id: 'demo', hostUid: 'demo', hostName: 'Aarav', mode: 'equal',
    people: [
      { name: 'Aarav', paid: 900 },
      { name: 'Meera', paid: 0 },
      { name: 'Rohan', paid: 0 }
    ],
    items: [
      { name: 'Dinner at the cafe', price: 900, category: 'food', claimedBy: ['Aarav', 'Meera', 'Rohan'] }
    ],
    totalAmount: 900, peopleCount: 3,
    createdAt: new Date().toISOString(), settlements: {}
  };
}

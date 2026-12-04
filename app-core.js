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

/** Show a plain message box (no HTML injection). Empty text hides the box. */
export function showMsg(box, text, kind = 'error') {
  if (!box) return;
  if (!text) { hideMsg(box); return; }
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
      // Closing the Google popup is not an error: show nothing at all.
      // showMsg hides the box when the text is empty.
      return '';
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
    return { upi: String(p.upi || '').trim(), qr: p.qr || '', phone: String(p.phone || '').trim(), payLink: String(p.payLink || '').trim() };
  } catch { return { upi: '', qr: '', phone: '', payLink: '' }; }
}
export function saveHostPay(pay) {
  try {
    // Merge with what is already saved: a UPI save must not wipe the
    // phone number or the extracted payment link, and vice versa.
    const cur = loadHostPay();
    const next = {
      upi: pay.upi !== undefined ? String(pay.upi || '').trim() : cur.upi,
      qr: pay.qr !== undefined ? (pay.qr || '') : cur.qr,
      phone: pay.phone !== undefined ? String(pay.phone || '').trim() : cur.phone,
      payLink: pay.payLink !== undefined ? String(pay.payLink || '').trim() : cur.payLink
    };
    localStorage.setItem(HOST_PAY_KEY, JSON.stringify(next));
  } catch { /* storage full - the bill still saves */ }
}
/** Indian mobile: exactly 10 digits, starting 6-9. Accepts +91 / spaces.
    Returns the 10 digits, or '' when it is not a valid Indian mobile. */
export function validIndianMobile(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  const ten = (d.length === 12 && d.startsWith('91')) ? d.slice(2) : d;
  return /^[6-9]\d{9}$/.test(ten) ? ten : '';
}
/** A QR code from a UPI app holds a payment link inside it, usually
    upi://pay?pa=name@bank (some hold an https link that carries pa=).
    Return that link, or '' when the text is not a payment link. */
export function extractPaymentLink(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  if (/^upi:\/\/pay/i.test(t)) return t;
  if (/^https?:\/\//i.test(t)) {
    try { const u = new URL(t); if (u.searchParams.get('pa')) return t; } catch { /* not a URL */ }
  }
  return '';
}
/** Put the guest's amount into a saved payment link. Keeps pa/pn/cu,
    sets am (and a plain note). Returns '' when the link is not usable. */
export function payLinkWithAmount(link, amount, payeeName) {
  const base = extractPaymentLink(link);
  if (!base) return '';
  try {
    const u = new URL(base);
    const am = (Math.round(Number(amount || 0) * 100) / 100).toFixed(2);
    u.searchParams.set('am', am);
    u.searchParams.set('cu', 'INR');
    if (payeeName) u.searchParams.set('pn', payeeName);
    if (!u.searchParams.get('tn')) u.searchParams.set('tn', 'BillBaato bill');
    return u.toString();
  } catch { return ''; }
}
/** Read the text out of a QR code photo (data URL, blob URL or File).
    Uses the small jsQR reader (jsDelivr, about 40 KB), loaded only when
    needed. Returns the text inside the QR code, or '' when no QR code
    could be read (blurry photo, not a QR code, reader blocked). */
export async function decodeQrText(imageSrc) {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return '';
    if (!window.jsQR) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
        s.integrity = 'sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx';
        s.crossOrigin = 'anonymous';
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    if (!window.jsQR) return '';
    const src = (imageSrc && typeof imageSrc === 'object' && imageSrc instanceof Blob)
      ? URL.createObjectURL(imageSrc) : String(imageSrc || '');
    if (!src) return '';
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
    const max = 1000;
    const scale = Math.min(1, max / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const out = window.jsQR(data.data, data.width, data.height);
    return out && out.data ? String(out.data) : '';
  } catch { return ''; }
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
  // Unequal split: the host set one amount per person. Use those amounts
  // when they add up to the bill total; otherwise fall back to item math.
  if (bill.customShares && typeof bill.customShares === 'object') {
    let sum = 0;
    names.forEach((n) => { shares[n] = Number(bill.customShares[n] || 0); sum += shares[n]; });
    if (Math.abs(sum - Number(bill.totalAmount || 0)) < 0.02) {
      const balances = {};
      names.forEach((n) => {
        const paid = Number((people.find((p) => p.name === n) || {}).paid || 0);
        balances[n] = Math.round((paid - (shares[n] || 0)) * 100) / 100;
      });
      return { shares, balances, transfers: matchTransfers(names, balances) };
    }
    names.forEach((n) => { shares[n] = 0; });
  }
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
  return { shares, balances, transfers: matchTransfers(names, balances) };
}

/** Greedy match: biggest debtor pays biggest creditor first. */
function matchTransfers(names, balances) {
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
  return transfers;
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

/* ---------- Account extras in Firebase (phone, UPI, QR, payment link) ----------
   The phone number, UPI ID, uploaded QR photo and the payment link read
   from that QR code live in the user's Firebase record:
   users/{uid} = { phoneNumber, upiId, qrPhoto, payLink, updatedAt }.
   That way they stay saved when the user logs in on another phone.
   The same values are ALSO kept on this phone (loadHostPay) so the
   pages work offline; the local copy is the fallback, Firebase is
   the real record. Every write is best-effort and never blocks the page. */
export async function saveAccountExtras(uid, fields) {
  if (!uid || !fields) return false;
  try {
    const { db, doc, setDoc, serverTimestamp } = await import('./firebase-config.js');
    await setDoc(doc(db, 'users', uid), { ...fields, updatedAt: serverTimestamp() }, { merge: true });
    return true;
  } catch { return false; }
}
export async function loadAccountExtras(uid) {
  if (!uid) return null;
  try {
    const { db, doc, getDoc } = await import('./firebase-config.js');
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? snap.data() : null;
  } catch { return null; }
}

/* ---------- Site stats in Firebase (visits, scans, announcements) ----------
   One small document per counter, updated best-effort, never blocking.
   siteStats/visits = { total, days: { '2026-11-28': 3 }, pages: { index: 2 } }
   siteStats/scans  = { ok, failed }  (receipt scans that worked vs failed)
   siteStats/announcement = { text, on }  (admin message shown on Home) */
export async function recordVisit(page) {
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('bb_visit_' + page)) return;
    const { db, doc, setDoc, increment, serverTimestamp } = await import('./firebase-config.js');
    const day = new Date().toISOString().slice(0, 10);
    await setDoc(doc(db, 'siteStats', 'visits'), {
      total: increment(1),
      [`days.${day}`]: increment(1),
      [`pages.${page}`]: increment(1),
      updatedAt: serverTimestamp()
    }, { merge: true });
    try { sessionStorage.setItem('bb_visit_' + page, '1'); } catch { /* ignore */ }
  } catch { /* offline / rules - counted again next visit */ }
}
export async function recordScan(ok) {
  try {
    const { db, doc, setDoc, increment, serverTimestamp } = await import('./firebase-config.js');
    await setDoc(doc(db, 'siteStats', 'scans'), {
      [ok ? 'ok' : 'failed']: increment(1),
      lastAt: serverTimestamp(),
      lastOk: !!ok,
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch { /* offline - the scan itself still worked */ }
}
export async function loadSiteDoc(name) {
  try {
    const { db, doc, getDoc } = await import('./firebase-config.js');
    const snap = await getDoc(doc(db, 'siteStats', name));
    return snap.exists() ? snap.data() : null;
  } catch { return null; }
}
export async function saveAnnouncement(text, on) {
  try {
    const { db, doc, setDoc, serverTimestamp } = await import('./firebase-config.js');
    await setDoc(doc(db, 'siteStats', 'announcement'), { text: String(text || '').slice(0, 200), on: !!on, updatedAt: serverTimestamp() }, { merge: true });
    return true;
  } catch { return false; }
}
/** Is this email blocked by the admin? Blocked emails live in
    Firebase: blocked/{lowercase-email} = { email, blockedAt }. */
export async function isEmailBlocked(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return false;
  try {
    const { db, doc, getDoc } = await import('./firebase-config.js');
    const snap = await getDoc(doc(db, 'blocked', e));
    return snap.exists();
  } catch { return false; }
}

/* ---------- Blocked emails (admin only) ----------
   Blocked emails live in Firestore collection `blocked`, one document
   per email, document id = the lowercase email. login.html refuses
   them with "Not allowed". */
export async function listBlockedEmails() {
  try {
    const { db, collection, getDocs } = await import('./firebase-config.js');
    const snap = await getDocs(collection(db, 'blocked'));
    return snap.docs.map((d) => d.id).sort();
  } catch { return null; }
}
export async function blockEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e || !e.includes('@')) return false;
  try {
    const { db, doc, setDoc, serverTimestamp } = await import('./firebase-config.js');
    await setDoc(doc(db, 'blocked', e), { email: e, blockedAt: serverTimestamp() });
    return true;
  } catch { return false; }
}
export async function unblockEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return false;
  try {
    const { db, doc, deleteDoc } = await import('./firebase-config.js');
    await deleteDoc(doc(db, 'blocked', e));
    return true;
  } catch { return false; }
}

/* ---------- Offline mode: bills that could not upload yet ----------
   When a bill is saved but the internet (or Firebase) fails, it is
   marked pendingSync on this phone. syncPendingBills() retries the
   upload whenever the app opens or the internet comes back. */
const PENDING_KEY = 'billbaato_pending_sync_v1';
export function markPendingBill(id) {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]');
    if (!list.includes(id)) list.push(id);
    localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(0, 50)));
  } catch { /* ignore */ }
}
export function clearPendingBill(id) {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]');
    localStorage.setItem(PENDING_KEY, JSON.stringify(list.filter((x) => x !== id)));
  } catch { /* ignore */ }
}
export async function syncPendingBills(user) {
  if (!user || !user.uid) return 0;
  let done = 0;
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]');
    if (!list.length) return 0;
    const { db, doc, setDoc, serverTimestamp } = await import('./firebase-config.js');
    for (const id of list) {
      const bill = getLocalBill(id);
      if (!bill) { clearPendingBill(id); continue; }
      try {
        await setDoc(doc(db, 'bills', id), { ...bill, updatedAt: serverTimestamp() });
        clearPendingBill(id);
        done++;
      } catch { /* still offline - try again later */ }
    }
  } catch { /* ignore */ }
  return done;
}

/* ---------- Favourites: star regular groups and people ----------
   Starred groups and people show first everywhere. Saved on this phone. */
const FAV_KEY = 'billbaato_favs_v1';
export function loadFavs() {
  try {
    const v = JSON.parse(localStorage.getItem(FAV_KEY) || '{}');
    return { groups: Array.isArray(v.groups) ? v.groups : [], people: Array.isArray(v.people) ? v.people : [] };
  } catch { return { groups: [], people: [] }; }
}
export function toggleFav(kind, id) {
  const favs = loadFavs();
  const list = favs[kind] || [];
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1); else list.push(id);
  favs[kind] = list;
  try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch { /* ignore */ }
  return list.includes(id);
}
export function isFav(kind, id) { return loadFavs()[kind].includes(id); }

/* ---------- Export: all bills as a CSV sheet ---------- */
export function billsToCsv(bills) {
  const head = ['Bill ID', 'Host', 'Date', 'Total', 'Items', 'People', 'Mode', 'Settled'];
  const rows = (bills || []).map((b) => {
    const settled = (computeSettlement(b).transfers || []).every((t) => isSettled(b.id, t) || (b.settlements || {})[transferKey(t)]);
    const cells = [b.id || '', b.hostName || '', (b.createdAt || '').slice(0, 10), Number(b.totalAmount || 0).toFixed(2), (b.items || []).length, (b.people || []).map((p) => p.name).join('; '), b.mode || '', settled ? 'Yes' : 'No'];
    return cells.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',');
  });
  return [head.join(','), ...rows].join('\n');
}

/* ---------- Site settings (admin Settings section) ----------
   One document: siteSettings/settings = {
     maintenance: { on, message },
     allowSignups: true/false, guestMode: true/false, scanEnabled: true/false
   }
   Readable by anyone (the site needs to read the switches before sign-in);
   writable only by the two owner emails (see firestore.rules).
   Cached for 60 seconds so pages do not re-read on every check. */
let _siteSettingsCache = null;
let _siteSettingsAt = 0;
export async function loadSiteSettings() {
  if (_siteSettingsCache && Date.now() - _siteSettingsAt < 60000) return _siteSettingsCache;
  try {
    const { db, doc, getDoc } = await import('./firebase-config.js');
    const snap = await getDoc(doc(db, 'siteSettings', 'settings'));
    _siteSettingsCache = snap.exists() ? snap.data() : {};
    _siteSettingsAt = Date.now();
    return _siteSettingsCache;
  } catch { return _siteSettingsCache || {}; }
}
export async function saveSiteSettings(patch) {
  try {
    const { db, doc, setDoc, serverTimestamp } = await import('./firebase-config.js');
    await setDoc(doc(db, 'siteSettings', 'settings'), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
    _siteSettingsCache = { ...(_siteSettingsCache || {}), ...patch };
    _siteSettingsAt = Date.now();
    return true;
  } catch { return false; }
}

/* ---------- Extra admins (admin Settings section) ----------
   siteSettings/admins = { emails: ['extra@example.com'] }.
   The two owner emails are always admins and are never stored here,
   so they can never be removed. */
export async function loadAdminEmails() {
  try {
    const { db, doc, getDoc } = await import('./firebase-config.js');
    const snap = await getDoc(doc(db, 'siteSettings', 'admins'));
    const list = snap.exists() ? (snap.data().emails || []) : [];
    return list.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean);
  } catch { return []; }
}
export async function saveAdminEmails(emails) {
  try {
    const { db, doc, setDoc, serverTimestamp } = await import('./firebase-config.js');
    const clean = [...new Set(emails.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))];
    await setDoc(doc(db, 'siteSettings', 'admins'), { emails: clean, updatedAt: serverTimestamp() }, { merge: true });
    return true;
  } catch { return false; }
}

# BillBaato — Security

Developer-grade security for BillBaato. This document covers the **real**
app — the original multi-page Firebase app whose source is in
`billbaato-original/` (`index.html` login, `host.html`, `bill.html`,
`admin.html`, `firebase-config.js`, `index.js` Cloud Function) — and the
rebuild in this folder (`app-core.js`, `coin.js`).

## November 2026 update — payment entry removed

Payment entry was removed from the app entirely (November 2026): there
is no UPI ID field, no UPI deep link and no "I Have Paid" button
anywhere, and no `participants` payment tracking. Bills only split and
show who owes whom. That makes holes **2 and 3 below moot in the
rebuild** — they remain documented here as findings in the ORIGINAL
code only. The old `verifyUpiId` Cloud Function is kept in
`functions-index.js` for reference and is called by nothing. The data
model is now: `bills/{billId}` with `hostUid`, `mode`
(`equal`/`itemized`), `people` (`{name, paid}`), `items`
(`{name, price, category, claimedBy}`), `totalAmount`, `peopleCount`,
`createdAt`, and a `settlements` map (`"From>To": true`). Bills are
readable by anyone with the link (`allow get: if true`), nobody can list
bills (`allow list: if false`), and only the host can create/edit/delete
their own bill. Settled marks sync to the cloud for the host and to
localStorage for everyone else. Camera is now allowed
(`Permissions-Policy: camera=(self)`) because receipt scanning needs it.

## ⚠️ Fix first — three real holes in the original code

These are in the original files. Do not ship the original pages as-is.

### 1. Hardcoded admin password — SEVERE
`billbaato-original/admin.html` contains:
`const SYSTEM_ADMIN_KEY = "admin_secret_superkey_2026";`
Anyone who opens View Source can read it, type it in, and then
`getDocs(collection(db, "bills"))` reads **every bill in the database** —
every host's UPI ID, every participant, every amount.

**Fix (done in this rebuild):** the hardcoded key is deleted. Admin access
is now checked against the `admins/{uid}` allow-list in Firestore, and
bill listing goes only through the server-side `listBills` Cloud Function
(which checks the allow-list with the Admin SDK). The Firestore rules deny
list queries for everyone. Never check a password in browser code — the
browser is the attacker's computer.

### 2. UPI "verification" is fake — HIGH
In `billbaato-original/host.html`, the Verify button never calls the
`verifyUpiId` Cloud Function. It just prints "NPCI Verified" for any
input. Anyone can put in any UPI ID and the page calls it genuine.

**Fix:** call the Cloud Function and only show the verified badge when it
returns `valid: true` with a real bank name. The function itself must
also fail closed (see 3).

### 3. Cashfree fallback returns valid:true — HIGH
In `billbaato-original/index.js`, when the Cashfree API call fails, the
catch block returns `{ valid: true, nameAtBank: "Account Holder (...)" }`.
A failed check looks exactly like a passed check.

**Fix (fail closed):** on any error return
`{ success: false, valid: false, error: "verification unavailable" }`
and make the app show "could not verify, try again" instead of a badge.
Never invent a bank name. The Cashfree keys must stay in environment
variables (`process.env.CASHFREE_APP_ID` / `CASHFREE_SECRET_KEY`) — never
commit them.

## XSS holes in the original pages (fixed by the rebuild)
- `host.html` `renderItems()` puts `item.name` inside `value="..."` in an
  `innerHTML` template — a name containing `"` breaks out of the attribute
  and can run code. Same for `bill.html` `renderClaimItems()` and the
  participants list, and `admin.html`'s table (`d.hostName`, `d.upiId`).
- **Fix (already in `app-core.js`):** use `escapeHtml()` and the `el()`
  helper, which set `textContent` — user data must never go through
  `innerHTML`. A name like `<script>alert(1)</script>` then shows as
  plain text and does nothing. The rebuild must not reintroduce
  `innerHTML` with user data anywhere.

## Auth — Google + phone OTP
- Google sign-in and phone OTP via Firebase Auth (`firebase-config.js`
  already has the real project config: project `billbaato`).
- Phone OTP uses an invisible reCAPTCHA (`RecaptchaVerifier`).
- **Session handling:** sign out is always available. If the session ends
  on its own (token expired / signed out elsewhere), show
  "Your session ended — please sign in again" instead of silently
  dropping the user to guest mode. Show "Signed in since HH:MM" so the
  user knows the session is live.
- **Error messages must not leak info:** the original pages do
  `alert(err.message)` — Firebase error text can reveal whether an
  account exists and why a check failed. Show a plain
  "Sign-in did not work. Please try again." message; technical details go
  only to the browser console.
- **No secrets in the code:** the Firebase web config (`apiKey`, etc.) is a
  public identifier, not a secret — the real protection is
  `firestore.rules`. Never commit a service-account key, a Cashfree secret,
  or any password. No passwords or tokens are stored by this code;
  Firebase keeps its own tokens in IndexedDB.

## Rate limiting — the exact limits to wire
Use `rateCheck()` / `resetLimit()` from `app-core.js`
(`billbaato_limits_v1` in localStorage, survives refresh). Wire them into
the new login page like this:

| Action | Limit | Key | What the user sees |
|---|---|---|---|
| OTP send | max **3 sends per 10 minutes** | `otp_send` | "Too many OTPs sent — please wait X minutes." |
| OTP resend cooldown | **60 seconds** between sends | (timer) | Text counts down: "You can resend the OTP in 42s" |
| OTP verify (wrong code) | max **5 wrong tries**, then **15-minute lock** | `otp_verify` | "Too many wrong codes — OTP is locked for X minutes." |
| Google sign-in (failed) | max **5 failed attempts per 10 minutes** | `google_login` | "Too many sign-in attempts — please wait X minutes." |
| Add person / add expense | max **10 changes per minute** | `actions` | "Too many changes at once — please wait X seconds." |

Reset `otp_verify` and `otp_send` on a successful verification. These
limits are anti-abuse only: a person who clears their own browser storage
resets their own counters. Real enforcement is Firebase App Check +
server-side quotas (see below).

## Input validation — the exact rules
Use the validators in `app-core.js` (`validName`, `validPhone`,
`normalisePhone`, `validAmount`, `validOtp`):
- Names: 2–40 characters, no `<` or `>`.
- Phone: exactly 10 digits (normalised to `+91…`); E.164 `+` + 10–15 digits.
- Amounts: real numbers, over ₹0, at most ₹10,00,000.
- OTP: exactly 6 digits.
- Expense/item text: max 60 characters; control characters stripped.
- Categories: only `food`, `travel`, `stay`, `fun`, `other`.
- **Validate saved data on load too:** anything in localStorage or
  Firestore that is not a proper member/expense (wrong shape, bad amount,
  unknown person) is dropped, so tampered data cannot break the page.

## Data — per-user, and Firestore rules
- Guest data lives in localStorage (`billbaato_bills_v1` for bills,
  `billbaato_groups_v1` for groups, `billbaato_settled_v1` for settled
  marks); a signed-in user's bills live in Firestore. Each user only
  ever loads their own data, except that anyone with a bill link can
  view that one bill.
- **Firestore rules are in `firestore.rules` in this folder** (deploy with
  `firebase deploy --only firestore:rules`). They match the real data
  model (`bills/{billId}` with `hostUid`, `mode`, `people`, `items`,
  `totalAmount`, `peopleCount`, `createdAt`, `settlements`):
  - A bill can be read by anyone who has its link. Listing all bills is
    denied for everyone.
  - Only the host can create, edit or delete their own bill; `hostUid`
    can never change.
  - Field shapes and amounts are validated in the rules, not just in the app.
- "Delete my data" must erase every BillBaato data key in the browser.
  Rate-limit counters are kept — they are anti-abuse counters, not
  personal data.

## Content Security Policy & headers
- `netlify.toml` in this folder sends: HSTS (HTTPS only, 1 year),
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy` (camera allowed for this site
  only — receipt scanning needs it; microphone, geolocation and payment
  off), and a CSP.
- **Honest note on the CSP:** the original pages use Tailwind CDN,
  Tesseract.js from jsDelivr, inline `<script type="module">` blocks and
  `onclick="..."` attributes. A strict CSP breaks those, so the current
  `netlify.toml` policy allows the CDNs and (temporarily) `'unsafe-inline'`
  for scripts. **Once the rebuild removes all inline scripts and inline
  handlers, drop `'unsafe-inline'` from `script-src`** — that is when the
  CSP actually protects against XSS. Until then, `escapeHtml()` /
  `textContent` is the real XSS defence.
- **HTTPS only:** Firebase Auth refuses plain HTTP (except localhost).
  HSTS tells browsers never to use HTTP for this site again. Netlify
  serves HTTPS by default — keep it that way.

## What still needs a real backend (before full production)
1. Deploy `firestore.rules` (see above) — without them, anyone with the
   Firebase config can read/write the whole `bills` collection.
2. **Firebase App Check** — so only the real BillBaato site can call
   Firebase, not a copied page.
3. **Server-side rate limiting** (Cloud Functions / Firebase quotas) — the
   in-app limits are a first line, not the real wall.
4. Fix the admin-key hole at the top (the UPI holes are moot — payment
   entry was removed) and remove `alert(err.message)` everywhere.
5. Add the live domain to Firebase Authorized domains; enable Google +
   Phone sign-in in the Firebase console.
6. Never put `index.js` secrets in code — Cashfree keys only in
   environment variables / Firebase Functions config.

## Security checklist for going live
- [ ] `firestore.rules` deployed and tested (host can read/edit own bill;
  anyone with a link can read that one bill; nobody can list all bills).
- [ ] `admin.html` gated by the `admins/{uid}` allow-list + `listBills` function (done in code; add admin UIDs in the console).
- [ ] No payment entry anywhere (no UPI field, no "I Have Paid" button); `verifyUpiId` unused.
- [ ] No `alert(err.message)`; no `innerHTML` with user data anywhere.
- [ ] OTP + Google + action rate limits wired (table above) and tested,
  including the wrong-OTP lock and the resend cooldown.
- [ ] Firebase App Check on; live domain in Authorized domains.
- [ ] Site loads over HTTPS; headers in `netlify.toml` are served.
- [ ] Test on a real phone: sign in with Google, sign in with OTP,
  wrong OTP lock, sign out, session-ended notice, "Delete my data".

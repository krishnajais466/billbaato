# BillBaato — Split Bills, Settle Up

Rebuilt from Krishna's **original BillBaato files** (`~/workspace/billbaato-original/`):
login, host dashboard, pay page, admin console, Firebase config and the
Cashfree Cloud Function. Same features and flow — redesigned in a premium
dark-green theme with an interactive 3D golden rupee coin, unique
animations, and every security feature a developer needs.

**November 2026 rebuild:** payment entry was removed (no UPI ID, no
"I Have Paid" button anywhere) — BillBaato now only splits and shows who
owes whom. The homepage comes first (explore the idea before signing in),
login is asked only when you act, guest mode starts empty, and there are
separate pages for Groups, Unequal Split, Settle, History and Monthly
Summary, plus a light mode and big animations throughout.

## How it flows

- **Homepage (`index.html`)** — explore first: what BillBaato is, how
  splitting works (add people, add expenses, split equally or item-wise,
  see who owes whom), a worked example (dinner ₹900 split 3 ways = ₹300
  each), the 3D coin, and buttons: "Generate a bill" → login, and
  "Try it without signing in" → a sample bill you can look at.
- **Login (`login.html`)** — Continue with Google (redirect), or email +
  password sign-in with forgot-password, or continue as a guest. Phone OTP
  was REMOVED 20 Nov 2026 (Firebase SMS needs paid Blaze billing). If the link was a bill link (`?billId=…`), you are sent to that
  bill after signing in. Guest mode works even if Firebase fails to load.
- **Host dashboard (`host.html`)** — pick Equal Split or Pay What You Eat,
  add people (or pick a saved group), say who paid, add food items by hand
  (each with a category: food / travel / stay / fun / other) or scan a
  receipt photo (live camera or photo picker, Tesseract OCR on-device),
  see the live "who owes whom" preview, create the bill and get a share
  link. Guest mode starts EMPTY — no demo bill; "Load example items"
  fills the sample only when tapped.
- **Bill page (`bill.html`)** — anyone with the link can VIEW the bill,
  no sign-in needed: total, your share, the who-owes-whom summary at the
  top, WhatsApp reminders, category breakdown, full-bill modal, and
  itemized claiming ("I am… / tick what you had").
- **Unequal Split (`split.html`)** — its own page: tick who shared each
  item (one friend drinks only, another food only), shares update live,
  host saves it to the cloud.
- **Settle (`settle.html`)** — its own page: every "X owes Y ₹…" line with
  a one-tap "Mark as settled" (syncs to the cloud for the host) and a
  WhatsApp reminder button per person who owes.
- **Groups (`groups.html`)** — save usual groups (hostel, trip, office),
  add people once, pick a group when hosting.
- **History (`history.html`)** — past bills saved on this device, open or
  delete them.
- **Monthly Summary (`summary.html`)** — total spent with friends this
  month, by category and by friend.
- **Account page (`account.html`)** — see your photo (Google users) or
  initial-letter avatar, name, email and phone; change your display name;
  sign out. "Delete my data" was removed entirely (20 Nov 2026, at
  Krishna's request — do not re-add). Phone-number change by OTP was
  removed with OTP (20 Nov 2026); phone shows "Not added" when none is
  linked.
- **Admin console (`admin.html`)** — audit view of all bills and totals.
- **Cloud Function (`functions-index.js`)** — `listBills` (admin-only bill
  listing). `verifyUpiId` (Cashfree VPA check) is kept for reference only
  — payment entry was removed, so nothing calls it.

## Firebase — setup with .env (private)
The Firebase values live in `.env` — a private file that is never pushed
to GitHub (it is in `.gitignore`, and the repo stays public). To run the
app from a fresh copy of this repo:
1. Copy `.env.example` to `.env` and fill in your Firebase values.
2. Run `node generate-config.js` — this creates `firebase-config.js`
   from `.env` and `firebase-config.template.js`.
3. Open `index.html` (or deploy the folder). `firebase-config.js` is
   also in `.gitignore`, so the real key never goes to GitHub.
Firebase web keys are public identifiers, not secrets — the real
protection is Auth + Firestore rules (below). **Do not paste
service-account keys or Cashfree secrets anywhere in this folder.**
Cashfree keys go in Functions env config only.

## Receipt scan — Gemini first, Tesseract as backup
Scanning a receipt photo tries Gemini first (free tier, Google AI Studio,
model `gemini-3.5-flash-lite`): it reads Indian bills — items, CGST/SGST,
service charge, total — and returns them as JSON. If Gemini is not set
up, fails, or hits its free daily limit, the page falls back to the
on-device Tesseract reader (`vendor/tesseract/`), so scanning still works.
Setup (free, no card):
1. Go to https://aistudio.google.com/api-keys and create a free API key.
2. In Netlify: Site settings > Environment variables > Add `GEMINI_API_KEY`
   with that key (and optionally `GEMINI_MODEL`). Never put the key in the
   code, in `.env` on GitHub, or in chat — `.env` is gitignored.
3. Redeploy the site. The Function lives in `netlify/functions/scan-receipt.js`
   and reads the key only from Netlify's environment.

## Design
Premium dark-green theme: near-black green background, glass cards, gold
₹ accents, Plus Jakarta Sans. The **interactive 3D golden rupee coin**
(`coin.js`, Three.js) slowly spins, floats and tilts toward your mouse or
finger on the login, host and pay pages. Login card rises in, buttons lift
on tap. No AI images, no emoji decoration.
Animations stop if the device has Reduce Motion on.

## Guest mode
Guest mode starts EMPTY — no demo bill, no demo items, no ₹560 total.
If Firebase is unreachable (or you tap "Continue without signing in"),
the app still works as a guest: bills are saved in this browser only
(localStorage) and the bill link works on this device. A plain note says
so. Sign in to save bills in the cloud. "Load example items" on the host
page and "Try it without signing in" on the homepage load a sample only
when tapped — never automatically.

## Security — what is protected
- **Firebase Auth:** Google sign-in (redirect) + email/password sign-in
  with forgot-password. Phone OTP removed 20 Nov 2026 (needs paid Blaze
  billing for SMS). Sign out everywhere; session state is watched on every
  page.
- **No HTML injection (XSS):** user data is shown only with `textContent` /
  DOM building — never `innerHTML` with user data. (The original used
  `innerHTML` with item names and participant names; that is fixed.)
- **Input validation:** names 2–40 chars, phone must be E.164, amounts
  ₹1–₹10,00,000, max 100 items per bill, receipt images max 8 MB and
  image-only, categories limited to food / travel / stay / fun / other.
- **No hardcoded secrets:** the old admin page had a hardcoded key
  (`admin_secret_superkey_2026`) — removed. Admin access is now checked
  against the `admins/{uid}` allow-list in Firestore, and bill listing
  goes through the server-side `listBills` function only.
- **No payment entry:** there is no UPI ID field, no UPI deep link and no
  "I Have Paid" button anywhere in the app. Bills only split and show who
  owes whom. The old `verifyUpiId` Cloud Function is unused (kept in
  `functions-index.js` for reference only).
- **Per-user data:** bills store `hostUid`; only the host can edit or
  delete their own bill. Share links open bills read-only for anyone with
  the link (Firestore rule: `allow get: if true`, `allow list: if false`).
  Delete-my-data (Account page) deletes your bills from Firestore and
  clears local data.
- **CSP + secure headers:** CSP meta tag on every page and the same policy
  as headers in `netlify.toml` (HSTS, nosniff, X-Frame-Options: DENY,
  Referrer-Policy, Permissions-Policy).
- **Error messages don't leak info:** plain messages on screen, details
  only in the console.

## Security — what to do before going fully live
1. Deploy Firestore rules: `firebase deploy --only firestore:rules`
   (rules in `firestore.rules` — anyone with a link can read one bill,
   nobody can list bills, only the host can edit/delete their own bill).
2. Deploy functions: `firebase deploy --only functions`
   (needs `firebase-admin` + `axios`; only `listBills` is used by the app).
3. In the Firebase console: enable Google + Phone sign-in, add the live
   domain to Authorized domains, and add admin UIDs to `admins/{uid}`.
3. In the Firebase console: enable Google + Phone sign-in, add the live
   domain to Authorized domains, and add admin UIDs to `admins/{uid}`.
4. Turn on Firebase App Check so only the real site can call Firebase.
5. Serve over HTTPS only (Netlify does this by default).

## Security checklist for going live
- [ ] Firestore rules deployed (`firestore.rules`)
- [ ] Functions deployed, Cashfree keys set in env (never in code)
- [ ] Google + Phone sign-in enabled; live domain in Authorized domains
- [ ] Admin UIDs added to `admins/{uid}` in Firestore
- [ ] App Check turned on
- [ ] Site loads over HTTPS with the `netlify.toml` headers
- [ ] Test: Google login, email sign-in/sign-up, forgot-password, guest mode with
      Firebase blocked, name change, sign out, delete-my-data,
      camera scan, and a full host → share link → settle flow

## Files
- `index.html` — explore-first homepage (concept, how it works, example, try-it demo)
- `login.html` — sign in (Google redirect + email/password + guest)
- `host.html` — host dashboard (modes, people/groups, who paid, items + categories, receipt camera/OCR, live who-owes-whom, share link)
- `bill.html` — public bill view (share link, no sign-in needed: shares, who owes whom, reminders, categories)
- `bill.html` also has **People & Reminders** (20 Nov 2026): add people by name + phone, see what each owes, "Remind on WhatsApp" per person (wa.me link, message ready — you tap Send in WhatsApp) and "Remind all" (opens one chat per debtor, one at a time). People are saved on the bill (localStorage always, Firestore when signed in as host).
- `split.html` — unequal split page (who shared each item)
- `settle.html` — settle page (one-tap Mark as settled, WhatsApp reminders)
- `groups.html` — saved friend groups
- `history.html` — past bills on this device
- `summary.html` — monthly summary (totals, by category, by friend)
- `account.html` — My Account (photo/avatar, details, change name, sign out, delete data)
- `admin.html` — audit console (admin allow-list + server-side listing only)
- `404.html` — custom "This bill isn't on the menu" page
- `firebase-config.js` — original Firebase config + Auth/Firestore/Functions exports
- `app-core.js` — shared security helpers (escaping, validation, rate limits, guest store)
- `coin.js` — interactive 3D golden rupee coin (Three.js)
- `style.css` — dark-green premium theme, animations
- `firestore.rules` — Firestore security rules for the real data model
- `functions-index.js` — Cloud Functions source (deploy as `functions/index.js`)
- `netlify.toml` — security headers for Netlify

## How to run
Serve the folder and open it (Firebase Auth needs http/https, not `file://`):
`python3 -m http.server 8000` then open http://localhost:8000/

## Live
Live at https://resonant-meringue-a8c62c.netlify.app/ (new Netlify account
krishnajaiswal.dev@gmail.com, site is Public). Redeploy by dropping the
fresh `billbaato.zip` on the existing site — "Drop new files" → "Publish
new version". Note: the name `billbaato` is taken on Netlify, so the URL
stays resonant-meringue-a8c62c.netlify.app.

**Before testing login:** in the Firebase console (project `billbaato`),
Authentication → Settings → Authorized domains must include
`resonant-meringue-a8c62c.netlify.app`, and Google + Phone must be enabled
under Sign-in method. If Google sign-in still fails, the login page now
shows the real Firebase error code in plain words (e.g.
auth/unauthorized-domain) instead of a generic message — that code says
exactly what to fix.

## Google sign-in — redirect-first (20 Nov 2026)
- Google sign-in now uses `signInWithRedirect` as the primary method on
  `login.html` (pop-up only as a fallback if redirect cannot start).
  Reason: the Firebase console side was proven healthy (providers enabled,
  domains authorized, OAuth client correct, direct `createAuthUri` reaches
  Google's account chooser), but the live app's `signInWithPopup` never
  reached the handler — popup clicks gave `auth/internal-error` with zero
  `CreateAuthUri` calls. The redirect goes through the Firebase auth
  handler instead of a pop-up.
- **Not yet verified end-to-end:** a real Google sign-in can only be tested
  by a person signing in on the live site. Do not claim it works until then.

## Email + password, forgot password, card flip (20 Nov 2026)
- `login.html` front face: Google (redirect), email + password sign-in
  (validated: email format, password ≥ 6 chars), "Forgot password?" (uses
  the email field if filled, else asks to type it first; sends the reset
  email via `sendPasswordResetEmail`, confirms "Reset link sent — check
  your email"), guest mode.
- The login card FLIPS (3D `rotateY`, ~0.7s) when "Create new account" is
  tapped: the back face is the create-account form (name, email, password
  + show/hide, confirm password). "Already have an account? Sign in"
  flips it back. `prefers-reduced-motion` switches instantly, no flip.
  The flip never covers the reCAPTCHA badge (badge container stays at
  body level, outside the card). Faces use their own card styling, not
  `.dark-card`, because its `:hover` transform would break the flip.
- `signup.html` is a separate page with the same form and theme, linked
  from the back of the card and from the login page; it links back to
  `login.html`.
- **Unverified:** email sign-in, sign-up, and password reset can only be
  tested by a real person on the live site. No test account was created.
Krishna sent his Google Cloud Console OAuth client file
(`client_secret_1021315213258-....json`). Findings — the client SECRET is
not stored anywhere in this repo:
- Cloud Console client ID:
  `1021315213258-mea65c3drq3ph86pa5ha6dd1aep9apeg.apps.googleusercontent.com`
  — belongs to GCP project `bill-baato-515219` (a DIFFERENT project from
  the Firebase project `billbaato`). Its redirect URI
  `https://billbaato.firebaseapp.com/__/auth/handler` IS present.
- Firebase-managed Web client ID (the one Firebase Auth actually uses):
  `524728962411-prvhdv8q89cke0a0dqrt14uhmo2sftnr.apps.googleusercontent.com`
  — matches `messagingSenderId` 524728962411 in `firebase-config.js`.
- Both IDs are documented in `firebase-config.js` as `GOOGLE_WEB_CLIENT_ID`
  and `FIREBASE_GOOGLE_CLIENT_ID`. The Firebase JS SDK has no API to choose
  a client ID from code — Firebase picks its own client server-side — so
  the Cloud Console client cannot fix `auth/internal-error` unless it is
  linked to the Firebase project. The two-clients / two-projects mismatch
  is the most likely cause of `auth/internal-error` (providers are Enabled
  and the Netlify domain is in Authorized domains, both verified by
  screenshot 20 Nov 2026).
- Still to do in Google Cloud Console: open the Firebase project's own
  OAuth client (524728962411-...) and check its Authorized redirect URIs
  include `https://billbaato.firebaseapp.com/__/auth/handler`, and check
  the OAuth consent screen is published (or Krishna's email is a test
  user). Do NOT delete or recreate the Firebase-managed client.

## Nav: one Sign in / Sign out button, no menu gap, compact hero (20 Nov 2026)
- The hamburger menu and the header nav used to show "Sign in" AND "Sign
  out" at the same time. Now they show exactly one: new module
  `nav-auth.js` listens to Firebase `onAuthStateChanged` and calls
  `window.__bb_setNavAuth()` in `nav.js`; signed out shows only "Sign in",
  signed in shows only "Sign out" (header button `navSignOutLink` + menu
  button `navSignOut`, both hidden by default). Guests see "Sign in".
  The header Sign out uses the same working sign-out
  (`window.__bb_signOut`, account/host pages overwrite the fallback).
- The closed mobile menu used to occupy ~380px of invisible page space
  (`visibility: hidden` but still in flow) on phones, pushing the homepage
  hero and the login card far down so users had to scroll. It now
  collapses to zero height when closed (`max-height: 0`, no padding/border/
  margin/shadow) and expands to 640px when open.
- Homepage hero on mobile is compact: coin 128px (104px on very small
  phones), title 32px, tight spacing — hero fits mostly on one phone
  screen. Login/sign-up pages no longer vertically centre the card in a
  full screen (`min-h-screen` removed); the card starts near the top.
- Menu open/close animation is stronger: panel drops from -48px/0.90
  scale with overshoot + strong glow, links fly in from -48px with
  0.07s stagger; closing is a quick 0.35s. Sign-in/sign-up cards have a
  dedicated 0.9s entrance (`loginCardIn` / `signupCardIn`: slide up 64px
  + pop). All respect `prefers-reduced-motion`.

## Splitting modes, bill links, bill page, receipt scan (20 Nov 2026 evening)
- **Splitting modes now really work (`host.html`).** Root cause: the old
  `setMode()` only swapped the two buttons' colours — nothing else on the
  page changed, no per-item picker ever existed, and `claimedBy` was never
  set anywhere, so Pay What You Eat silently behaved exactly like Equal
  Split. Now switching a mode re-renders the bill: Equal shows one share
  each; Pay What You Eat shows a "Who ate this?" checkbox picker under
  every item, the hint shows each person's own share live, and the
  who-owes-whom preview updates. Picks are kept when switching back.
- **Bill links: cloud save has a fallback (`host.html`).** Root cause of
  "Generate Bill Link shows an error": the Firestore rules in
  `firestore.rules` were NEVER deployed — the live database still denies
  reads/writes (an unauthenticated probe of the bills collection returns
  403 PERMISSION_DENIED), so a signed-in host's `setDoc` is refused. The
  app now falls back to saving the bill on the device and still shows a
  working link, saying plainly it opens on this phone only. **To make
  cloud bills (and links that open on friends' phones) work, deploy the
  rules: `firebase deploy --only firestore:rules`, or paste
  `firestore.rules` into Firebase console > Firestore Database > Rules
  and Publish.** Until then, cloud sharing is off by configuration, not
  by app code.
- **Bill page (`bill.html`) opens from its local copy first.** A shared
  link used to fail with "Could not load the bill" and never render
  anything (same undeployed-rules cause), so the page looked blank
  (₹0.00, empty lists). Now it shows "Loading bill…", opens the copy
  saved on the same phone when there is one, and otherwise explains
  plainly that cloud sharing is not switched on yet.
- **Receipt scan: warm-up starts in `<head>` (`host.html`).** The reader
  download used to start only after the Firebase SDK had loaded, which is
  slow on a weak connection. A small plain script in `<head>` now fetches
  the self-hosted reader files at once, so the module's warm-up hits the
  cache. Verified in Node: the engine (same self-hosted files, byte-for-
  byte identical to the live copies) reads a receipt image and the app's
  line parser extracts items + prices. A full in-browser scan on
  Krishna's phone still cannot be verified from here (no headless browser
  in this environment) — the phone test after deploy remains the proof.
- Minor pre-existing quirk, not fixed here: the shared settlement engine
  can show a 1-paise drift (e.g. a ₹66.67 share paid back as ₹66.66),
  because the greedy matcher works on rounded balances.

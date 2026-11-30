# BillBaato - Split Bills, Settle Up

BillBaato is a bill-splitting app for friends and groups. Add people, add expenses, split them equally, by item, or unequally, and see who owes whom. Payments are settled directly over UPI.

**Live demo:** https://resonant-meringue-a8c62c.netlify.app/

## What it does

- **Make a bill in 3 steps:** add people, add items (by hand, from a bill photo, or by scanning a receipt), then pick a split mode.
- **Split modes:** Equal, By item (Pay What You Eat), and Unequal.
- **Receipt scan:** take a photo of a bill and Gemini (free tier) reads the items, tax and total. A serverless proxy (`api/scan-receipt.js`) keeps the API key off the client.
- **Guest flow:** pick your name, verify, log in and pay. No account is needed to settle a bill.
- **Pay the bill:** the host's UPI ID and a QR code, with a Download QR backup and an "I paid" confirmation. Payments go directly between people over UPI, there is no payment gateway in the app.
- **Groups:** save your usual groups (hostel, trip, office) and reuse them when you host.
- **History and monthly summary:** past bills on the device, and spending by category and by friend.
- **Account page:** profile, display name, sign out.
- **Admin dashboard:** a separate dark dashboard (Google sign-in, owner only) with bills, users, money, scan health, announcements, visitors, search, export and settings.

## Sign in

- Google sign-in, or email and password (minimum 6 characters).
- Guest mode works without an account.

## Tech stack

- HTML, CSS and JavaScript, no build step
- Firebase Authentication and Cloud Firestore
- Gemini API (free tier) for receipt scanning, through a Netlify serverless function
- Deployed on Netlify

## Run it locally

The Firebase config is kept out of the repo. The values live in a private `.env` file that is never committed.

1. Copy `.env.example` to `.env` and fill in your Firebase web config values.
2. Run `node generate-config.js` to create `firebase-config.js` from `.env`.
3. Open `index.html` in a browser, or deploy the folder to Netlify.
4. For receipt scanning, add a `GEMINI_API_KEY` environment variable in Netlify (a free key from Google AI Studio).

Firestore rules are in `firestore.rules`. See `SECURITY.md` for the security notes.

## Project structure

- `index.html` - homepage
- `login.html`, `signup.html` - sign in and sign up
- `host.html` - create a bill
- `bill.html` - view a bill from a share link
- `split.html` - unequal split
- `settle.html` - mark payments as settled
- `pay.html` - pay the bill with UPI / QR
- `groups.html`, `history.html`, `summary.html`, `account.html`
- `admin.html` - owner admin dashboard
- `api/scan-receipt.js` - receipt scan proxy
- `app-core.js` - shared app logic

## Author

Krishna Jaiswal - [GitHub](https://github.com/krishnajais466) · [LinkedIn](https://www.linkedin.com/in/krishna-jaiswal-it/) · [Portfolio](https://portfolio-vasai.netlify.app/)

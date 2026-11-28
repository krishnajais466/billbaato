// BillBaato - builds firebase-config.js from environment variables or .env
// Run:  node generate-config.js
// Where the values come from, in order:
//   1. Environment variables (process.env) - this is how Vercel works:
//      set them in the Vercel dashboard (Project > Settings > Environment
//      Variables), and Vercel runs this script at build time so
//      firebase-config.js is created during deploy. Nothing secret is
//      ever in the code or on GitHub.
//   2. A local .env file (same names) - for your own computer / Netlify Drop.
// .env is never pushed to GitHub, so the real key stays off GitHub.
// firebase-config.js is also never pushed (it is in .gitignore).
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, ".env");
const templatePath = path.join(__dirname, "firebase-config.template.js");
const outPath = path.join(__dirname, "firebase-config.js");

const needed = [
  "FIREBASE_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_STORAGE_BUCKET",
  "FIREBASE_MESSAGING_SENDER_ID",
  "FIREBASE_APP_ID",
  "FIREBASE_MEASUREMENT_ID",
];

// 1. Start with real environment variables (Vercel / Netlify / CI).
const env = {};
for (const key of needed) {
  if (process.env[key]) env[key] = process.env[key].trim();
}

// 2. Fall back to a local .env file for any value not already set.
//    A missing .env is fine when env vars are set (e.g. on Vercel).
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!env[key]) env[key] = trimmed.slice(eq + 1).trim();
  }
}

const missing = needed.filter((k) => !env[k] || env[k].startsWith("your-"));
if (missing.length) {
  console.error(
    "Missing Firebase values: " + missing.join(", ") + ". " +
    "Set them as environment variables (Vercel: Project > Settings > " +
    "Environment Variables) or in a local .env file, then run again."
  );
  process.exit(1);
}

let out = fs.readFileSync(templatePath, "utf8");
for (const key of needed) {
  out = out.replace("__" + key + "__", env[key]);
}
if (out.includes("__FIREBASE_")) {
  console.error("A placeholder was left unfilled in the template.");
  process.exit(1);
}

fs.writeFileSync(outPath, out);
console.log("Done - firebase-config.js created (not pushed to GitHub).");

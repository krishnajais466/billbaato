// BillBaato — builds firebase-config.js from .env (private) + firebase-config.template.js
// Run:  node generate-config.js
// .env is never pushed to GitHub, so the real key stays off GitHub.
// firebase-config.js is also never pushed (it is in .gitignore).
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, ".env");
const templatePath = path.join(__dirname, "firebase-config.template.js");
const outPath = path.join(__dirname, "firebase-config.js");

if (!fs.existsSync(envPath)) {
  console.error("Missing .env — copy .env.example to .env and fill in your values first.");
  process.exit(1);
}

const env = {};
for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eq = trimmed.indexOf("=");
  if (eq === -1) continue;
  env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
}

const needed = [
  "FIREBASE_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_STORAGE_BUCKET",
  "FIREBASE_MESSAGING_SENDER_ID",
  "FIREBASE_APP_ID",
  "FIREBASE_MEASUREMENT_ID",
];
const missing = needed.filter((k) => !env[k] || env[k].startsWith("your-"));
if (missing.length) {
  console.error("Missing values in .env: " + missing.join(", "));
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
console.log("Done — firebase-config.js created from .env (not pushed to GitHub).");

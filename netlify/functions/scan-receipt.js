// BillBaato - receipt scan with Gemini (free tier, Google AI Studio).
// The API key is NEVER in this file or in the frontend. It lives in the
// Netlify environment variable GEMINI_API_KEY (Site settings > Environment
// variables). Locally, put it in .env - .env is gitignored, never pushed.
// Model: gemini-3.5-flash-lite (live since 21 Jul 2026; Gemini 2.5 Flash
// routes to it from 1 Dec 2026). Override with GEMINI_MODEL if needed.
// If the key is not set, this returns 501 and the frontend falls back to
// the on-device Tesseract reader in host.html.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_BYTES = 4 * 1024 * 1024; // Gemini image input, keep receipts small

const PROMPT = [
  "Read this Indian restaurant / cafe receipt photo and return ONLY structured JSON.",
  "Extract every food/drink line item with its name, quantity (default 1) and price in rupees.",
  "IMPORTANT: price is the LINE TOTAL for that item (unit price x qty), not the unit price.",
  "Example: Mutton biriyani, qty 4, unit 400 - price must be 1600, not 400.",
  "Also extract: merchant name, bill date if printed, subtotal, CGST, SGST, service charge,",
  "discount, and grand total - use 0 when a field is not printed, never guess a number.",
  "Do not include tax or service charge as line items. Do not add items that are not on the receipt.",
  "Return JSON in exactly this shape:",
  '{"merchant":"","date":"","items":[{"name":"","qty":1,"price":0}],"subtotal":0,"cgst":0,"sgst":0,"service_charge":0,"discount":0,"total":0}',
].join(" ");

function json(statusCode, obj) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      // CORS: the Vercel site calls this live Netlify function directly
      // from the browser, so it must answer cross-origin requests.
      // (Until this file is redeployed on Netlify, the Vercel site
      // reaches it through the server-side proxy in api/scan-receipt.js,
      // which has no CORS problem.)
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
    body: JSON.stringify(obj),
  };
}

function parseGeminiText(text) {
  // Gemini with responseMimeType application/json should return pure JSON,
  // but strip markdown fences if they appear.
  const clean = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const parsed = JSON.parse(clean);
  const items = Array.isArray(parsed.items) ? parsed.items : [];
  const num = (v) => {
    // Strip currency symbols / commas, e.g. "₹400" or "Rs. 1,600" -> 1600.
    const cleaned = String(v == null ? "" : v).replace(/[₹\s,]/g, "").replace(/^rs\.?/i, "");
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  };
  return {
    merchant: typeof parsed.merchant === "string" ? parsed.merchant.slice(0, 80) : "",
    date: typeof parsed.date === "string" ? parsed.date.slice(0, 20) : "",
    items: items
      .filter((it) => it && typeof it.name === "string" && it.name.trim().length > 1)
      .slice(0, 100)
      .map((it) => ({
        name: it.name.trim().replace(/[^\w\s&.'-]/g, "").slice(0, 60),
        qty: Number.isFinite(Number(it.qty)) && Number(it.qty) > 0 ? Math.round(Number(it.qty)) : 1,
        price: num(it.price),
      }))
      .filter((it) => it.price > 0),
    subtotal: num(parsed.subtotal),
    cgst: num(parsed.cgst),
    sgst: num(parsed.sgst),
    service_charge: num(parsed.service_charge),
    discount: num(parsed.discount),
    total: num(parsed.total),
  };
}

exports.handler = async (event) => {
  // CORS preflight from the Vercel site (or any other origin).
  if (event.httpMethod === "OPTIONS") return json(204, {});
  if (event.httpMethod !== "POST") return json(405, { error: "method-not-allowed" });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json(501, { error: "gemini-not-configured" });

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "bad-request" });
  }
  const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "image/jpeg";
  if (!imageBase64 || !/^image\/(jpeg|png|webp)$/.test(mimeType)) {
    return json(400, { error: "need-image" });
  }
  // Rough base64 size check (4 base64 chars ~= 3 bytes).
  if (imageBase64.length * 0.75 > MAX_BYTES) return json(413, { error: "image-too-large" });

  // 26 Nov 2026 fix (audit S1): Gemini expects camelCase inlineData /
  // mimeType. The old snake_case inline_data / mime_type was dropped by
  // Google, so Gemini got a text-only prompt with NO photo and returned
  // no items - that was the real reason scanning never worked.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  let resp;
  try {
    resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: PROMPT },
            { inlineData: { mimeType, data: imageBase64 } },
          ],
        }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      }),
    });
  } catch (err) {
    return json(502, { error: "gemini-unreachable", detail: String(err && err.message || err) });
  }
  if (!resp.ok) {
    // 429 = free-tier daily limit hit, 400 = bad image/model, 403 = bad/restricted key.
    let detail = "";
    try { detail = String((await resp.json()).error?.message || "").slice(0, 200); } catch { /* ignore */ }
    return json(resp.status === 429 ? 429 : 502, { error: "gemini-error", status: resp.status, detail });
  }
  let data;
  try {
    data = await resp.json();
  } catch {
    return json(502, { error: "gemini-bad-reply" });
  }
  const text = data && data.candidates && data.candidates[0] && data.candidates[0].content
    && data.candidates[0].content.parts && data.candidates[0].content.parts[0]
    ? data.candidates[0].content.parts[0].text : "";
  if (!text) return json(502, { error: "gemini-empty-reply" });
  try {
    return json(200, parseGeminiText(text));
  } catch {
    return json(502, { error: "gemini-bad-json" });
  }
};

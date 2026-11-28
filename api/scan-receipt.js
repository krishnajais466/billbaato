// BillBaato - receipt scan with Gemini (free tier, Google AI Studio).
// VERCEL version of netlify/functions/scan-receipt.js - same logic,
// same prompt, same parsing, same 8s timeout. Vercel Serverless
// Functions live in api/ and are served at /api/scan-receipt.
// NO NEW KEY NEEDED: if GEMINI_API_KEY is set in Vercel, this calls
// Gemini directly. If it is NOT set (the normal case - Krishna will
// not make a new key), this PROXIES the request server-to-server to
// the live Netlify function at resonant-meringue-a8c62c.netlify.app,
// which already has the GEMINI_API_KEY Krishna added in Netlify.
// The proxy runs on the server, so there is no browser CORS problem
// and no key is ever in this file, in the frontend, in .env, or in
// GitHub. The Netlify function file is kept, so the Netlify live site
// keeps working; host.html tries the live Netlify endpoint first,
// then this Vercel endpoint, then Tesseract.
// Model: gemini-3.5-flash-lite. Override with GEMINI_MODEL if needed.
const NETLIFY_SCAN_URL = "https://resonant-meringue-a8c62c.netlify.app/.netlify/functions/scan-receipt";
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

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method-not-allowed" });
  const apiKey = process.env.GEMINI_API_KEY;

  // Vercel parses a JSON body for us; accept a raw string too.
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body || "{}");
    } catch {
      return res.status(400).json({ error: "bad-request" });
    }
  }
  if (!body || typeof body !== "object") return res.status(400).json({ error: "bad-request" });
  const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "image/jpeg";
  if (!imageBase64 || !/^image\/(jpeg|png|webp)$/.test(mimeType)) {
    return res.status(400).json({ error: "need-image" });
  }
  // Rough base64 size check (4 base64 chars ~= 3 bytes).
  if (imageBase64.length * 0.75 > MAX_BYTES) return res.status(413).json({ error: "image-too-large" });

  // No key in Vercel (normal case): proxy server-to-server to the live
  // Netlify function, which already has the key Krishna added there.
  // Server-to-server has no CORS problem, and the key never leaves
  // Netlify. The Netlify function returns the same parsed JSON shape.
  if (!apiKey) {
    try {
      const proxied = await fetch(NETLIFY_SCAN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ imageBase64, mimeType }),
      });
      const data = await proxied.json().catch(() => null);
      if (!proxied.ok || !data) {
        return res.status(proxied.ok ? 502 : proxied.status).json(data || { error: "gemini-error" });
      }
      return res.status(200).json(data);
    } catch (err) {
      return res.status(502).json({ error: "gemini-unreachable", detail: String(err && err.message || err) });
    }
  }

  // Gemini expects camelCase inlineData / mimeType. Snake_case
  // inline_data / mime_type is dropped by Google, so Gemini would get a
  // text-only prompt with NO photo and return no items.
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
    return res.status(502).json({ error: "gemini-unreachable", detail: String(err && err.message || err) });
  }
  if (!resp.ok) {
    // 429 = free-tier daily limit hit, 400 = bad image/model, 403 = bad/restricted key.
    let detail = "";
    try { detail = String((await resp.json()).error?.message || "").slice(0, 200); } catch { /* ignore */ }
    return res.status(resp.status === 429 ? 429 : 502).json({ error: "gemini-error", status: resp.status, detail });
  }
  let data;
  try {
    data = await resp.json();
  } catch {
    return res.status(502).json({ error: "gemini-bad-reply" });
  }
  const text = data && data.candidates && data.candidates[0] && data.candidates[0].content
    && data.candidates[0].content.parts && data.candidates[0].content.parts[0]
    ? data.candidates[0].content.parts[0].text : "";
  if (!text) return res.status(502).json({ error: "gemini-empty-reply" });
  try {
    return res.status(200).json(parseGeminiText(text));
  } catch {
    return res.status(502).json({ error: "gemini-bad-json" });
  }
};

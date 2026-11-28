/**
 * BillBaato Cloud Functions (deploy with: firebase deploy --only functions)
 *
 * SECURITY - read before deploying:
 * - Cashfree keys come ONLY from environment config (never hardcoded):
 *     firebase functions:config:set cashfree.app_id="..." cashfree.secret="..."
 * - NOTE: payment entry was removed from the BillBaato app (no UPI ID,
 *   no "I Have Paid" button anywhere). verifyUpiId below is therefore
 *   UNUSED by the app and kept only for reference - do not deploy it
 *   unless payment entry comes back.
 * - verifyUpiId REQUIRES a signed-in user (context.auth). Anonymous calls are rejected.
 * - There is NO mock fallback: if Cashfree cannot verify the VPA, the call
 *   returns an error instead of pretending the UPI ID is valid.
 *   The old code returned valid:true on any error - that was unsafe and is removed.
 * - listBills is the ONLY way the admin console can list bills: it checks the
 *   admins/{uid} allow-list with the Admin SDK (rules deny list queries).
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const axios = require("axios");

admin.initializeApp();

exports.verifyUpiId = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Sign in first.");
  }
  const vpa = String((data && data.vpa) || "").trim();
  if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(vpa)) {
    throw new functions.https.HttpsError("invalid-argument", "VPA is not valid.");
  }

  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secret) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "UPI verification is not configured on the server."
    );
  }

  try {
    const response = await axios.post(
      "https://api.cashfree.com/verification/vpa",
      { vpa },
      {
        headers: {
          "x-client-id": appId,
          "x-client-secret": secret,
          "Content-Type": "application/json",
        },
        timeout: 10000,
      }
    );
    return {
      success: true,
      valid: Boolean(response.data.valid),
      nameAtBank: response.data.name_at_bank || null,
      status: response.data.status || null,
    };
  } catch (error) {
    // Never claim a VPA is valid when verification failed.
    throw new functions.https.HttpsError(
      "unavailable",
      "UPI verification failed. Please try again later."
    );
  }
});

/** Admin-only bill listing for the audit console. */
exports.listBills = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Sign in first.");
  }
  const adminDoc = await admin.firestore().doc(`admins/${context.auth.uid}`).get();
  if (!adminDoc.exists) {
    throw new functions.https.HttpsError("permission-denied", "Not an admin.");
  }
  const snap = await admin.firestore().collection("bills").get();
  const bills = [];
  snap.forEach((d) => {
    const data = d.data();
    bills.push({
      id: d.id,
      hostName: data.hostName || "",
      upiId: data.upiId || "",
      mode: data.mode || "",
      totalAmount: Number(data.totalAmount || 0),
      participants: data.participants || {},
    });
  });
  return { bills };
});

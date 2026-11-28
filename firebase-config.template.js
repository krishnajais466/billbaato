// BillBaato - TEMPLATE. This file has placeholders, not the real key.
// Setup: copy .env.example to .env, fill in your values, then run:
//   node generate-config.js
// That creates firebase-config.js from this template. Never commit
// firebase-config.js or .env - both are in .gitignore.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-analytics.js";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  collection, 
  onSnapshot, 
  getDocs, 
  serverTimestamp,
  increment
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";

const firebaseConfig = {
  apiKey: "__FIREBASE_API_KEY__",
  authDomain: "__FIREBASE_AUTH_DOMAIN__",
  projectId: "__FIREBASE_PROJECT_ID__",
  storageBucket: "__FIREBASE_STORAGE_BUCKET__",
  messagingSenderId: "__FIREBASE_MESSAGING_SENDER_ID__",
  appId: "__FIREBASE_APP_ID__",
  measurementId: "__FIREBASE_MEASUREMENT_ID__"
};

const app = initializeApp(firebaseConfig);

// Google OAuth clients - public identifiers only. NEVER put a client SECRET here.
// - Firebase-managed Web client (the one Firebase Auth actually uses for Google sign-in):
//   524728962411-prvhdv8q89cke0a0dqrt14uhmo2sftnr.apps.googleusercontent.com
// - Krishna's Google Cloud Console client, created 20 Nov 2026 in GCP project
//   "bill-baato-515219" (file client_secret_1021315213258-....json):
//   1021315213258-mea65c3drq3ph86pa5ha6dd1aep9apeg.apps.googleusercontent.com
//   Its redirect URI https://billbaato.firebaseapp.com/__/auth/handler IS present.
//   IMPORTANT: Firebase Auth chooses the OAuth client server-side (the Firebase-managed
//   one above). The Firebase JS SDK has no API to pick a different client ID from code,
//   so GOOGLE_WEB_CLIENT_ID below is documentation only - EXCEPT for Google
//   Identity Services (GIS) on login.html, which talks to Google directly and
//   DOES take a client ID from code. GIS must use FIREBASE_GOOGLE_CLIENT_ID
//   (the Firebase-managed client), never GOOGLE_WEB_CLIENT_ID: the Cloud
//   Console client belongs to a different GCP project and Firebase cannot
//   verify an ID token minted for it.
export const GOOGLE_WEB_CLIENT_ID = "1021315213258-mea65c3drq3ph86pa5ha6dd1aep9apeg.apps.googleusercontent.com";
export const FIREBASE_GOOGLE_CLIENT_ID = "524728962411-prvhdv8q89cke0a0dqrt14uhmo2sftnr.apps.googleusercontent.com";

// Initialize Google Analytics if supported in the current environment
let analytics = null;
isSupported().then(yes => {
  if (yes) analytics = getAnalytics(app);
});

export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
export const googleProvider = new GoogleAuthProvider();
// Always show the Google account picker - avoids a stale/cached account
// silently failing the sign-in on phones.
googleProvider.setCustomParameters({ prompt: 'select_account' });

export {
  analytics,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  onSnapshot,
  getDocs,
  serverTimestamp,
  increment,
  httpsCallable
};
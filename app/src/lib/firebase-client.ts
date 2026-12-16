import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

// NEXT_PUBLIC_* values are inlined at build time, so they must be referenced statically.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export const devAuth = process.env.NEXT_PUBLIC_AUTH_MODE === "dev";
export const firebaseConfigured = Boolean(config.apiKey && config.projectId);
/** Visitor statistics exist only when a measurement id is configured, and never in local dev-login mode. */
export const analyticsConfigured = Boolean(firebaseConfigured && config.measurementId && !devAuth);

export function clientApp(): FirebaseApp {
  return getApps()[0] ?? initializeApp(config);
}

let auth: Auth | undefined;

export function clientAuth(): Auth {
  if (!auth) {
    auth = getAuth(clientApp());
    const emulatorHost = process.env.NEXT_PUBLIC_AUTH_EMULATOR_HOST;
    if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
  }
  return auth;
}

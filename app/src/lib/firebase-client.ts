import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

// NEXT_PUBLIC_* values are inlined at build time, so they must be referenced statically.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const devAuth = process.env.NEXT_PUBLIC_AUTH_MODE === "dev";
export const firebaseConfigured = Boolean(config.apiKey && config.projectId);

let auth: Auth | undefined;

export function clientAuth(): Auth {
  if (!auth) {
    const app = getApps()[0] ?? initializeApp(config);
    auth = getAuth(app);
    const emulatorHost = process.env.NEXT_PUBLIC_AUTH_EMULATOR_HOST;
    if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
  }
  return auth;
}

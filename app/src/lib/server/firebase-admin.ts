import "server-only";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function adminApp() {
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.GOOGLE_CLOUD_PROJECT;
  const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
  return initializeApp({
    projectId,
    // Emulators need no credentials; in Google Cloud the runtime service account is used.
    ...(usingEmulator ? {} : { credential: applicationDefault() }),
  });
}

export function adminFirestore() {
  const db = getFirestore(adminApp());
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // settings() can only be called once per instance.
  }
  return db;
}

export function adminAuth() {
  return getAuth(adminApp());
}

"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { clientAuth, devAuth, firebaseConfigured } from "@/lib/firebase-client";

export interface CurrentUser {
  uid: string;
  label: string;
}

interface AuthContextValue {
  user: CurrentUser | null;
  loading: boolean;
  /** Dev mode (local only) or Firebase is available. */
  canSignIn: boolean;
  devMode: boolean;
  getToken: () => Promise<string | null>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string, create: boolean) => Promise<void>;
  signInDev: (name: string) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_KEY = "giveittomeplz:dev-user";
const DEV_EVENT = "giveittomeplz:dev-user-changed";
const subscribeDev = (callback: () => void) => {
  window.addEventListener("storage", callback);
  window.addEventListener(DEV_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DEV_EVENT, callback);
  };
};
const getDevUser = () => (devAuth ? window.localStorage.getItem(DEV_KEY) : null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const devName = useSyncExternalStore(subscribeDev, getDevUser, () => null);
  const [firebaseUser, setFirebaseUser] = useState<CurrentUser | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(!firebaseConfigured || devAuth);

  useEffect(() => {
    if (!firebaseConfigured || devAuth) return;
    return onAuthStateChanged(clientAuth(), (fbUser) => {
      setFirebaseUser(fbUser ? { uid: fbUser.uid, label: fbUser.displayName ?? fbUser.email ?? "Bruger" } : null);
      setFirebaseReady(true);
    });
  }, []);

  const user = useMemo<CurrentUser | null>(() => {
    if (!devAuth) return firebaseUser;
    return devName ? { uid: `dev-${devName}`, label: devName } : null;
  }, [devName, firebaseUser]);

  const getToken = useCallback(async () => {
    if (devAuth) return devName ? `dev:${devName}` : null;
    return (await clientAuth().currentUser?.getIdToken()) ?? null;
  }, [devName]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: !firebaseReady,
      canSignIn: devAuth || firebaseConfigured,
      devMode: devAuth,
      getToken,
      signInWithGoogle: async () => {
        await signInWithPopup(clientAuth(), new GoogleAuthProvider());
      },
      signInWithEmail: async (email, password, create) => {
        if (create) await createUserWithEmailAndPassword(clientAuth(), email, password);
        else await signInWithEmailAndPassword(clientAuth(), email, password);
      },
      signInDev: (name) => {
        window.localStorage.setItem(DEV_KEY, name);
        window.dispatchEvent(new Event(DEV_EVENT));
      },
      signOut: async () => {
        if (devAuth) {
          window.localStorage.removeItem(DEV_KEY);
          window.dispatchEvent(new Event(DEV_EVENT));
        } else {
          await firebaseSignOut(clientAuth());
        }
      },
    }),
    [user, firebaseReady, getToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

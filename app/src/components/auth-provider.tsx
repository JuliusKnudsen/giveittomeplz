"use client";

import {
  createUserWithEmailAndPassword,
  getMultiFactorResolver,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  TotpMultiFactorGenerator,
  type AuthProvider as FirebaseAuthProvider,
  type MultiFactorError,
  type MultiFactorResolver,
  type User,
  type UserCredential,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { isMfaRequired } from "@/lib/auth-errors";
import { clientAuth, devAuth, firebaseConfigured } from "@/lib/firebase-client";

export interface CurrentUser {
  uid: string;
  label: string;
}

export type SocialProvider = "google" | "microsoft" | "github";

/** Shown while a sign-in is paused waiting for an authenticator-app code. */
export interface MfaChallenge {
  factors: { uid: string; label: string }[];
}

interface AuthContextValue {
  user: CurrentUser | null;
  /** The signed-in Firebase user (null in dev mode). Used by the account page. */
  firebaseUser: User | null;
  loading: boolean;
  /** Dev mode (local only) or Firebase is available. */
  canSignIn: boolean;
  devMode: boolean;
  mfaChallenge: MfaChallenge | null;
  getToken: () => Promise<string | null>;
  signInWithProvider: (provider: SocialProvider) => Promise<void>;
  signInWithEmail: (email: string, password: string, create: boolean) => Promise<void>;
  completeMfa: (code: string, factorUid?: string) => Promise<void>;
  cancelMfa: () => void;
  signInDev: (name: string) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function createProvider(provider: SocialProvider): FirebaseAuthProvider {
  switch (provider) {
    case "google":
      return new GoogleAuthProvider();
    case "github":
      return new GithubAuthProvider();
    case "microsoft": {
      const microsoft = new OAuthProvider("microsoft.com");
      // Let people pick between several signed-in Microsoft accounts.
      microsoft.setCustomParameters({ prompt: "select_account" });
      return microsoft;
    }
  }
}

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
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(!firebaseConfigured || devAuth);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const resolverRef = useRef<MultiFactorResolver | null>(null);

  useEffect(() => {
    if (!firebaseConfigured || devAuth) return;
    return onAuthStateChanged(clientAuth(), (fbUser) => {
      setFirebaseUser(fbUser);
      setFirebaseReady(true);
    });
  }, []);

  const user = useMemo<CurrentUser | null>(() => {
    if (devAuth) return devName ? { uid: `dev-${devName}`, label: devName } : null;
    return firebaseUser
      ? { uid: firebaseUser.uid, label: firebaseUser.displayName ?? firebaseUser.email ?? "Bruger" }
      : null;
  }, [devName, firebaseUser]);

  const getToken = useCallback(async () => {
    if (devAuth) return devName ? `dev:${devName}` : null;
    return (await clientAuth().currentUser?.getIdToken()) ?? null;
  }, [devName]);

  /** Runs a sign-in; if the account has MFA, pauses and exposes a challenge instead of failing. */
  const withMfa = useCallback(async (signIn: () => Promise<UserCredential>) => {
    try {
      await signIn();
    } catch (error) {
      if (!isMfaRequired(error)) throw error;
      const resolver = getMultiFactorResolver(clientAuth(), error as MultiFactorError);
      resolverRef.current = resolver;
      setMfaChallenge({
        factors: resolver.hints.map((hint) => ({ uid: hint.uid, label: hint.displayName ?? "Authenticator-app" })),
      });
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      firebaseUser,
      loading: !firebaseReady,
      canSignIn: devAuth || firebaseConfigured,
      devMode: devAuth,
      mfaChallenge,
      getToken,
      signInWithProvider: (provider) => withMfa(() => signInWithPopup(clientAuth(), createProvider(provider))),
      signInWithEmail: (email, password, create) =>
        withMfa(async () => {
          if (!create) return signInWithEmailAndPassword(clientAuth(), email, password);
          const credential = await createUserWithEmailAndPassword(clientAuth(), email, password);
          // Firebase only allows MFA enrolment for verified emails.
          await sendEmailVerification(credential.user).catch(() => undefined);
          return credential;
        }),
      completeMfa: async (code, factorUid) => {
        const resolver = resolverRef.current;
        if (!resolver) return;
        const hint = resolver.hints.find((h) => h.uid === factorUid) ?? resolver.hints[0];
        await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code));
        resolverRef.current = null;
        setMfaChallenge(null);
      },
      cancelMfa: () => {
        resolverRef.current = null;
        setMfaChallenge(null);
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
    [user, firebaseUser, firebaseReady, mfaChallenge, getToken, withMfa],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

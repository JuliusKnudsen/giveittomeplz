"use client";

import { useAuth } from "./auth-provider";
import { SignIn } from "./sign-in";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="py-12 text-center text-stone-500">Indlæser…</p>;
  if (!user) return <SignIn />;
  return <>{children}</>;
}

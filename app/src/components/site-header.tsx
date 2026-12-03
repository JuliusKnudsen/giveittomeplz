"use client";

import Link from "next/link";
import { useAuth } from "./auth-provider";

export function SiteHeader() {
  const { user, signOut } = useAuth();

  return (
    <header className="border-b border-stone-200/70 bg-white/60 backdrop-blur">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight text-stone-900">
          🎁 GiveItToMePlz
        </Link>
        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <Link href="/dashboard" className="btn-ghost">
                Mine lister
              </Link>
              <button type="button" className="btn-secondary" onClick={() => void signOut()}>
                Log ud
              </button>
            </>
          ) : (
            <Link href="/dashboard" className="btn-primary">
              Opret ønskeliste
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { useAuth } from "./auth-provider";

export function SiteHeader() {
  const { user, signOut } = useAuth();

  return (
    <header className="border-b border-stone-200/70 bg-white/60 backdrop-blur">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight whitespace-nowrap text-stone-900">
          🎁 GiveItToMePlz
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Link href="/search" className="btn-ghost px-3 whitespace-nowrap">
            Find en person
          </Link>
          {user ? (
            <>
              <Link href="/dashboard" className="btn-ghost px-3">
                Mine lister
              </Link>
              <Link href="/account" className="btn-ghost px-3">
                Konto
              </Link>
              <button type="button" className="btn-secondary px-3" onClick={() => void signOut()}>
                Log ud
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost px-3 whitespace-nowrap">
                Log ind
              </Link>
              <Link href="/login" className="btn-primary whitespace-nowrap">
                <span className="sm:hidden">Opret liste</span>
                <span className="hidden sm:inline">Opret ønskeliste</span>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

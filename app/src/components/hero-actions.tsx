"use client";

import Link from "next/link";
import { useAuth } from "./auth-provider";

export function HeroActions() {
  const { user } = useAuth();

  return (
    <>
      {user ? (
        <Link href="/dashboard" className="btn-primary px-6 py-3 text-base">
          Gå til mine ønskelister
        </Link>
      ) : (
        <Link href="/login" className="btn-primary px-6 py-3 text-base">
          Log ind / opret ønskeliste
        </Link>
      )}
      <Link href="/search" className="btn-secondary px-6 py-3 text-base">
        Find en person
      </Link>
    </>
  );
}

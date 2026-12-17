"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useT } from "@/lib/i18n/client";
import { useAuth } from "./auth-provider";

/** Sends signed-out visitors to the login page and brings them back afterwards. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) return <p className="py-12 text-center text-stone-500">{t("common.loading")}</p>;
  return <>{children}</>;
}

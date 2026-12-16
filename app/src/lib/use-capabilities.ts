"use client";

import { useEffect, useState } from "react";
import { api } from "./api-client";

interface Capabilities {
  cheapest: boolean;
}

let pending: Promise<Capabilities> | null = null;

/** Which optional features this deployment has switched on (fetched once per page load). */
export function useCapabilities(): Capabilities | null {
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);

  useEffect(() => {
    let cancelled = false;
    pending ??= api<Capabilities>("/api/lookup/capabilities").catch(() => ({ cheapest: false }));
    void pending.then((value) => {
      if (!cancelled) setCapabilities(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return capabilities;
}

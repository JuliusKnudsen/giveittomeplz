import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { ListOverview } from "@/components/shopping/list-overview";

export const metadata: Metadata = { title: "Indkøb", robots: { index: false, follow: false } };

export default function ShoppingPage() {
  return (
    <RequireAuth>
      <ListOverview kind="shopping" />
    </RequireAuth>
  );
}

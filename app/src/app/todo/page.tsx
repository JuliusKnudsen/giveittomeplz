import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { ListOverview } from "@/components/shopping/list-overview";

export const metadata: Metadata = { title: "Todo list", robots: { index: false, follow: false } };

export default function TodoPage() {
  return (
    <RequireAuth>
      <ListOverview kind="todo" />
    </RequireAuth>
  );
}

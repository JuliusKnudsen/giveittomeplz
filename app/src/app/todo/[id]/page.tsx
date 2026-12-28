import type { Metadata } from "next";
import { SharedList } from "@/components/shopping/shared-list";

// The address can be the key to the list, so it must not reach search engines or be passed on as a referrer.
export const metadata: Metadata = { title: "Todo list", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function TodoListPage({ params }: PageProps<"/todo/[id]">) {
  return <SharedList id={(await params).id} />;
}

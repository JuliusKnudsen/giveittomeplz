import type { Metadata } from "next";
import { SharedList } from "@/components/shopping/shared-list";

// The address is the key to the list, so it must not reach search engines or be passed on as a referrer.
export const metadata: Metadata = { title: "Indkøb", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function SharedListPage({ params }: PageProps<"/indkob/[id]">) {
  return <SharedList id={(await params).id} />;
}

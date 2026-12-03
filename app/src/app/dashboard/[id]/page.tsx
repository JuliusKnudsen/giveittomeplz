import type { Metadata } from "next";
import { ListEditor } from "@/components/list-editor";

export const metadata: Metadata = { title: "Redigér liste", robots: { index: false } };

export default async function EditListPage({ params }: PageProps<"/dashboard/[id]">) {
  const { id } = await params;
  return <ListEditor listId={id} />;
}

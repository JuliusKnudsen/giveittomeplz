import type { Metadata } from "next";
import { ListEditor } from "@/components/list-editor";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("lists.editor.title"), robots: { index: false } };
}

export default async function EditListPage({ params }: PageProps<"/dashboard/[id]">) {
  const { id } = await params;
  return <ListEditor listId={id} />;
}

import type { Metadata } from "next";
import { OtherHome } from "@/components/other/other-home";
import { OwnerGate } from "@/components/other/owner-gate";
import { getT } from "@/lib/i18n/server";
import { otherIsPublic } from "@/lib/server/other/access";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("other.title") };
}

export default function OtherPage() {
  return otherIsPublic() ? <OtherHome /> : <OwnerGate view="home" />;
}

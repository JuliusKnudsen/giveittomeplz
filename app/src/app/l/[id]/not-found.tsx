import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export default async function ListNotFound() {
  const { t } = await getT();
  return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="text-xl font-semibold">{t("visitor.notFound.title")}</h1>
      <p className="mt-2 text-stone-600">{t("visitor.notFound.body")}</p>
      <Link href="/" className="btn-secondary mt-4">
        {t("visitor.notFound.home")}
      </Link>
    </div>
  );
}

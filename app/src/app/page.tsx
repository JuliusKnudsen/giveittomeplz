import { HeroActions } from "@/components/hero-actions";
import { ParticleField } from "@/components/particle-field";
import { getT } from "@/lib/i18n/server";

export default async function Home() {
  const { t } = await getT();
  const features = [
    { icon: "🙋", title: t("home.feature.user.title"), text: t("home.feature.user.text") },
    { icon: "🎭", title: t("home.feature.reserve.title"), text: t("home.feature.reserve.text") },
    { icon: "🚫", title: t("home.feature.ads.title"), text: t("home.feature.ads.text") },
  ];

  return (
    <div className="space-y-16 py-8">
      <div className="relative">
        <ParticleField className="absolute inset-x-0 -top-10 -bottom-10 -z-10 h-[calc(100%+5rem)] w-full [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />
        <section className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl">
          {t("home.headline")}
        </h1>
        <p className="mt-4 text-lg text-stone-600">{t("home.intro")}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <HeroActions />
        </div>
        </section>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        {features.map((feature) => (
          <div key={feature.title} className="card">
            <div className="text-3xl">{feature.icon}</div>
            <h2 className="mt-3 font-semibold text-stone-900">{feature.title}</h2>
            <p className="mt-1 text-sm text-stone-600">{feature.text}</p>
          </div>
        ))}
      </section>

      <section className="card">
        <h2 className="text-xl font-semibold">{t("home.how.title")}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-stone-700">
          <li>{t("home.how.step1")}</li>
          <li>{t("home.how.step2")}</li>
          <li>{t("home.how.step3")}</li>
          <li>{t("home.how.step4")}</li>
        </ol>
      </section>
    </div>
  );
}

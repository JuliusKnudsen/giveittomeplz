import Link from "next/link";

const features = [
  {
    icon: "🙋",
    title: "Kun du skal have en bruger",
    text: "Dine gæster åbner linket og er med med det samme. Ingen oprettelse, ingen app, ingen nyhedsbreve.",
  },
  {
    icon: "🎭",
    title: "Reservér – gerne anonymt",
    text: "Gæster kan reservere en gave, så I undgår dobbeltgaver. Med navn eller helt anonymt – det bestemmer de selv.",
  },
  {
    icon: "🚫",
    title: "Ingen reklamer",
    text: "Ingen betalte placeringer, ingen sponsorerede produkter. Din liste viser kun det, du selv har lagt på den.",
  },
];

export default function Home() {
  return (
    <div className="space-y-16 py-8">
      <section className="mx-auto max-w-2xl text-center">
        <h1 className="text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl">
          Ønskelisten, der bare virker.
        </h1>
        <p className="mt-4 text-lg text-stone-600">
          Lav en ønskeliste til fødselsdag, jul eller bryllup, og del et link. Ingen reklamer, ingen tvungne profiler til
          dine gæster.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/dashboard" className="btn-primary px-6 py-3 text-base">
            Opret ønskeliste
          </Link>
        </div>
      </section>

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
        <h2 className="text-xl font-semibold">Sådan virker det</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-stone-700">
          <li>Log ind og opret en liste.</li>
          <li>Tilføj dine ønsker med link, billede og pris.</li>
          <li>Del linket eller QR-koden med familie og venner.</li>
          <li>De reserverer gaver – og du bevarer overraskelsen.</li>
        </ol>
      </section>
    </div>
  );
}

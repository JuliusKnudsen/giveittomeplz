import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privatlivspolitik",
  description: "Hvilke oplysninger GiveItToMePlz gemmer, hvorfor, og hvordan du kan få dem slettet.",
};

const EMAIL_PATTERN = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold text-stone-900">{title}</h2>
      <div className="space-y-2 text-stone-700">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  const operator = process.env.OPERATOR_NAME?.trim().slice(0, 100) || null;
  const rawEmail = process.env.CONTACT_EMAIL?.trim() ?? "";
  const email = EMAIL_PATTERN.test(rawEmail) ? rawEmail : null;
  const repo = process.env.REPO_URL?.trim() || null;
  // Statistics exist only when a measurement id is configured (and never with the local dev login).
  const analytics = Boolean(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID) && process.env.NEXT_PUBLIC_AUTH_MODE !== "dev";

  return (
    <article className="mx-auto max-w-2xl space-y-8 leading-relaxed">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Privatlivspolitik</h1>
        <p className="text-sm text-stone-500">Senest opdateret: 16. december 2026</p>
        <p className="text-stone-700">
          GiveItToMePlz er en gratis og reklamefri ønskelisteside. <strong>Dine oplysninger, lister og ønsker bliver aldrig solgt
          eller givet videre til andre</strong> til deres egne formål, og vi viser ingen reklamer. Vi bruger kun de tjenester, der
          skal til for at drive siden (se nedenfor)
          {analytics ? ", og kun hvis du siger ja, anonyme besøgstal fra Google Analytics." : "."}
        </p>
      </header>

      <Section title="Hvem er ansvarlig?">
        <p>
          {operator ? <strong>{operator}</strong> : "Den, der driver siden,"} er dataansvarlig for de oplysninger, der beskrives her.
        </p>
        <p>
          {email ? (
            <>
              Skriv til <a className="underline" href={`mailto:${email}`}>{email}</a> om alt, der handler om dine oplysninger.
            </>
          ) : repo ? (
            <>
              Kontakt os via projektets{" "}
              <a className="underline" href={repo} target="_blank" rel="noreferrer noopener">
                GitHub-side
              </a>
              .
            </>
          ) : (
            "Kontaktoplysninger oplyses af den, der driver siden."
          )}
        </p>
      </Section>

      <Section title="Hvis du bare besøger en ønskeliste">
        <p>Du behøver ingen bruger for at se en liste eller reservere en gave.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Når du reserverer, gemmer vi, at gaven er reserveret, og det navn du selv har skrevet (valgfrit, du kan være
            anonym). Navnet kan ses af andre besøgende, men aldrig af den, der ejer listen.
          </li>
          <li>
            Du får en hemmelig nøgle i din browsers lokale lagring, så du kan fortryde reservationen. På vores server gemmer vi kun
            en kryptografisk kode af nøglen, ikke selve nøglen.
          </li>
          <li>Vi gemmer ikke din IP-adresse. Den bruges kun et øjeblik i hukommelsen til at begrænse misbrug (fx for mange søgninger).</li>
        </ul>
      </Section>

      <Section title="Hvis du opretter en bruger og laver lister">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Login:</strong> du logger ind med Google, Microsoft, GitHub eller e-mail og adgangskode. Vi modtager dit
            bruger-id, din e-mailadresse og dit navn fra login-udbyderen. Login håndteres af Google Firebase Authentication. Vi
            ser aldrig din adgangskode.
          </li>
          <li>
            <strong>Tofaktor-login:</strong> hvis du slår det til, gemmer Firebase en kode, der gør din authenticator-app
            kendt af din bruger.
          </li>
          <li>
            <strong>Lister og ønsker:</strong> titel, beskrivelse, dato, links, billeder, priser og noter, som du selv skriver.
            Undgå at skrive følsomme oplysninger i dine ønsker.
          </li>
          <li>
            <strong>Søgbar profil (kun hvis du selv slår den til):</strong> dit viste navn kan søges frem af andre, og dine
            offentlige lister vises på din profil. Din e-mail vises aldrig. Du kan slå det fra igen under Konto.
          </li>
        </ul>
      </Section>

      <Section title="Link, priser og AI">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Når du beder os hente oplysninger fra et produktlink, henter vores server den side, du har peget på, for at læse titel,
            billede og pris. Vi sender ingen oplysninger om dig til butikken ud over en almindelig sideanmodning fra vores server.
          </li>
          <li>
            Hvis du selv trykker på AI-prissøgning, sendes produktets navn og dit link til Googles Gemini-tjeneste med Google
            Søgning. Der sendes ingen oplysninger om dig. Resultatet vises kun for dig og gemmes ikke.
          </li>
        </ul>
      </Section>

      <Section title="Støtte til siden">
        <p>
          Betalinger sker hos MobilePay (eller en anden betalingsudbyder, du vælger) og behandles af dem efter deres vilkår. Vi
          modtager ikke oplysninger om, hvem der har givet. Vi registrerer kun et samlet beløb pr. måned for at vise, om driften er
          dækket.
        </p>
      </Section>

      <Section title="Hvor opbevares oplysningerne, og hvem ser dem?">
        <p>
          Dine data <strong>sælges aldrig</strong> og bruges ikke til reklamer. Vi giver dem ikke videre til andre til deres egne
          formål. De eneste, der er involveret, er de tjenester, der skal til for at drive siden:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Google Cloud / Firebase</strong> driver siden. Dine lister, profil og reservationer ligger i Google Cloud
            Firestore, og login ligger hos Firebase Authentication. Google er databehandler for os og må kun bruge oplysningerne
            til at levere tjenesten. Driften kan af tekniske grunde have logs (fx fejl og anmodninger), som slettes efter
            Googles normale frister.
          </li>
          <li>
            <strong>Login-udbyderen</strong> (Google, Microsoft eller GitHub), hvis du vælger at logge ind med en af dem.
          </li>
          {analytics && (
            <li>
              <strong>Google Analytics</strong>, kun hvis du accepterer statistik (se nedenfor).
            </li>
          )}
          <li>
            <strong>MobilePay</strong>, hvis du selv vælger at støtte siden.
          </li>
        </ul>
      </Section>

      <Section title={analytics ? "Cookies, lokal lagring og statistik" : "Cookies og lokal lagring"}>
        <p>
          <strong>Nødvendigt:</strong> din browsers lokale lagring bruges til at huske dit login og de reservationer, du selv har
          lavet{analytics ? ", og dit valg om cookies" : ""}. Det kræver ikke samtykke, fordi siden ikke virker uden.
        </p>
        {analytics ? (
          <>
            <p>
              <strong>Statistik (kun hvis du siger ja):</strong> hvis du trykker &quot;Tillad statistik&quot;, bruger vi Google
              Analytics til anonyme besøgstal, fx hvor mange der besøger siden, og hvilke sider der bruges. Google Analytics sætter
              cookies i din browser og modtager oplysninger om dit besøg (bl.a. side, enhedstype, omtrentligt område og et tilfældigt
              besøgs-id). Vi bruger ikke Googles reklamefunktioner og kobler ikke statistikken til din bruger eller dine lister.
            </p>
            <p>
              Siger du nej, indlæses Google Analytics slet ikke. Du kan til enhver tid skifte mening via
              &quot;Cookie-indstillinger&quot; nederst på siden. Trækker du samtykket tilbage, slukker vi for målingen og fjerner
              analysecookies fra din browser. Vi spørger igen efter højst et år.
            </p>
          </>
        ) : (
          <p>Vi bruger ingen statistik-, sporings- eller markedsføringscookies.</p>
        )}
      </Section>

      <Section title="Hvor længe gemmer vi oplysningerne?">
        <p>
          Så længe du har en bruger, eller til du selv sletter en liste. Sletter du en liste, slettes dens ønsker og reservationer
          med det samme. Du kan også fjerne din søgbare profil under Konto. Ønsker du, at hele din bruger og alle dine oplysninger
          slettes, så skriv til os, og vi gør det hurtigst muligt.
        </p>
      </Section>

      <Section title="Dine rettigheder">
        <p>
          Du har ret til at se, rette og få slettet dine oplysninger, til at få dem udleveret, til at begrænse eller gøre indsigelse
          mod behandlingen, og til at trække et samtykke tilbage. Kontakt os, så hjælper vi. Mener du, at vi behandler dine
          oplysninger forkert, kan du klage til{" "}
          <a className="underline" href="https://www.datatilsynet.dk" target="_blank" rel="noreferrer noopener">
            Datatilsynet
          </a>
          .
        </p>
      </Section>

      <Section title="Retsgrundlag">
        <p>
          Vi behandler dine oplysninger for at kunne levere siden til dig (GDPR art. 6, stk. 1, litra b). For den søgbare profil
          og for statistik med Google Analytics er grundlaget dit samtykke (litra a), som du kan trække tilbage når som helst.
        </p>
      </Section>

      <p className="text-sm text-stone-500">
        Siden er open source. Du kan selv læse, præcis hvad den gør, i kildekoden
        {repo ? (
          <>
            {" "}
            på{" "}
            <a className="underline" href={repo} target="_blank" rel="noreferrer noopener">
              GitHub
            </a>
          </>
        ) : null}
        .
      </p>
    </article>
  );
}

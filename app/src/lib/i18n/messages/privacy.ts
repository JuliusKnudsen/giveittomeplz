import { defineArea } from "./define";

export const privacy = defineArea({
  da: {
    "meta.title": "Privatlivspolitik",
    "meta.description": "Hvilke oplysninger GiveItToMePlz gemmer, hvorfor, og hvordan du kan få dem slettet.",
    "title": "Privatlivspolitik",
    "updated": "Senest opdateret: 30. december 2026",
    "intro.strong": "Dine oplysninger, lister og ønsker bliver aldrig solgt eller givet videre til andre",
    "intro.body":
      "GiveItToMePlz er en gratis og reklamefri ønskelisteside. {strong} til deres egne formål, og vi viser ingen reklamer. Vi bruger kun de tjenester, der skal til for at drive siden (se nedenfor){end}",
    "intro.endAnalytics": ", og kun hvis du siger ja, anonyme besøgstal fra Google Analytics.",
    "intro.endPlain": ".",

    "controller.title": "Hvem er ansvarlig?",
    "controller.fallback": "Den, der driver siden,",
    "controller.rest": "er dataansvarlig for de oplysninger, der beskrives her.",
    "controller.email": "Skriv til {email} om alt, der handler om dine oplysninger.",
    "controller.repo": "Kontakt os via projektets {link}.",
    "controller.repoLink": "GitHub-side",
    "controller.none": "Kontaktoplysninger oplyses af den, der driver siden.",

    "visitor.title": "Hvis du bare besøger en ønskeliste",
    "visitor.intro": "Du behøver ingen bruger for at se en liste eller reservere en gave.",
    "visitor.reserve":
      "Når du reserverer, gemmer vi, at gaven er reserveret, og det navn du selv har skrevet (valgfrit, du kan være anonym). Navnet kan ses af andre besøgende, men aldrig af den, der ejer listen.",
    "visitor.key":
      "Du får en hemmelig nøgle i din browsers lokale lagring, så du kan fortryde reservationen. På vores server gemmer vi kun en kryptografisk kode af nøglen, ikke selve nøglen.",
    "visitor.ip":
      "Vi gemmer ikke din IP-adresse. Den bruges kun et øjeblik i hukommelsen til at begrænse misbrug (fx for mange søgninger).",

    "owner.title": "Hvis du opretter en bruger og laver lister",
    "owner.login.label": "Login:",
    "owner.login.body":
      "du logger ind med Google, Microsoft, GitHub eller e-mail og adgangskode. Vi modtager dit bruger-id, din e-mailadresse og dit navn fra login-udbyderen. Login håndteres af Google Firebase Authentication. Vi ser aldrig din adgangskode.",
    "owner.mfa.label": "Tofaktor-login:",
    "owner.mfa.body": "hvis du slår det til, gemmer Firebase en kode, der gør din authenticator-app kendt af din bruger.",
    "owner.lists.label": "Lister og ønsker:",
    "owner.lists.body":
      "titel, beskrivelse, dato, links, billeder, priser og noter, som du selv skriver. Undgå at skrive følsomme oplysninger i dine ønsker.",
    "owner.shared.label": "Fælles lister:",
    "owner.shared.body":
      "hvis du laver eller bliver tilføjet til en fælles liste, gemmer vi dens indhold, og hvem der har adgang. Listens ejer kan se det navn eller den e-mail, de tilføjede dig med. Ejeren kan give et program, fx et smart home, en nøgle til en indkøbsliste. Så kan programmet læse og ændre listen, og vi husker, hvilke varer der ofte kommer på den, indtil den sidste nøgle eller listen slettes.",
    "owner.profile.label": "Søgbar profil (kun hvis du selv slår den til):",
    "owner.profile.body":
      "dit viste navn kan søges frem af andre, og dine offentlige lister vises på din profil. Din e-mail vises aldrig. Du kan slå det fra igen under Konto.",

    "links.title": "Link, priser og AI",
    "links.fetch":
      "Når du beder os hente oplysninger fra et produktlink, henter vores server den side, du har peget på, for at læse titel, billede og pris. Vi sender ingen oplysninger om dig til butikken ud over en almindelig sideanmodning fra vores server.",
    "links.ai":
      "Hvis du selv trykker på AI-prissøgning, sendes produktets navn og dit link til Googles Gemini-tjeneste med Google Søgning. Der sendes ingen oplysninger om dig. Resultatet vises kun for dig og gemmes ikke, bortset fra det tilbud, du selv vælger.",
    "links.pagePrice":
      "Hvis en produktside ikke selv oplyser en pris, og AI er slået til på siden, sendes sidens synlige tekst til Googles Gemini-tjeneste for at aflæse prisen (uden Google Søgning og uden oplysninger om dig). En pris, du selv skriver, går altid forud; automatiske priser er mærket som fra linket eller aflæst af AI.",
    "links.site":
      "Når du gemmer et ønske med et link, tjekker vores server automatisk butikken bag linket: den læser produktsiden for fx kontaktoplysninger og handelsbetingelser og slår domænets registreringsdato op hos den offentlige RDAP-tjeneste (rdap.org), eller for .dk-domæner hos Punktum dk's offentlige whois. Kun butikkens domænenavn sendes dertil, ingen oplysninger om dig. Automatiske priser opdateres højst én gang i døgnet, når nogen åbner listen: vores server læser da prisen igen fra butikkens side. Den besøgende kontakter ikke butikken, og der sendes ingen oplysninger om besøgende.",
    "links.siteAi":
      "Hvis AI er slået til på siden, sendes listen over fund om butikken (fx domænets alder og om der er kontaktoplysninger, men ingen personoplysninger) til Googles Gemini-tjeneste, som formulerer en kort vurdering. Det sker uden Google Søgning.",
    "links.siteResult":
      "Resultatet gemmes sammen med ønsket og vises til alle, der ser listen, som et trafiklys (grøn, gul eller rød). Det er en automatisk, vejledende vurdering ud fra offentlige oplysninger og ikke en garanti.",

    "support.title": "Støtte til siden",
    "support.body":
      "Betalinger sker hos MobilePay (eller en anden betalingsudbyder, du vælger) og behandles af dem efter deres vilkår. Vi modtager ikke oplysninger om, hvem der har givet. Vi registrerer kun et samlet beløb pr. måned for at vise, om driften er dækket.",

    "storage.title": "Hvor opbevares oplysningerne, og hvem ser dem?",
    "storage.intro":
      "Dine data {strong} og bruges ikke til reklamer. Vi giver dem ikke videre til andre til deres egne formål. De eneste, der er involveret, er de tjenester, der skal til for at drive siden:",
    "storage.neverSold": "sælges aldrig",
    "storage.google.label": "Google Cloud / Firebase",
    "storage.google.body":
      "driver siden. Dine lister, profil og reservationer ligger i Google Cloud Firestore, og login ligger hos Firebase Authentication. Google er databehandler for os og må kun bruge oplysningerne til at levere tjenesten. Driften kan af tekniske grunde have logs (fx fejl og anmodninger), som slettes efter Googles normale frister.",
    "storage.provider.label": "Login-udbyderen",
    "storage.provider.body": "(Google, Microsoft eller GitHub), hvis du vælger at logge ind med en af dem.",
    "storage.analytics.label": "Google Analytics",
    "storage.analytics.body": ", kun hvis du accepterer statistik (se nedenfor).",
    "storage.mobilepay.label": "MobilePay",
    "storage.mobilepay.body": ", hvis du selv vælger at støtte siden.",

    "cookies.titleAnalytics": "Cookies, lokal lagring og statistik",
    "cookies.title": "Cookies og lokal lagring",
    "cookies.necessary.label": "Nødvendigt:",
    "cookies.necessary.body":
      "din browsers lokale lagring bruges til at huske dit login og de reservationer, du selv har lavet{consent}. Det kræver ikke samtykke, fordi siden ikke virker uden.",
    "cookies.necessary.consent": ", og dit valg om cookies",
    "cookies.language.label": "Sprog:",
    "cookies.language.body":
      "vi sætter én cookie ved navn \"locale\" (\"da\" eller \"en\"), som varer et år og kun bruges til at huske det sprog, du har valgt. Den bruges ikke til sporing.",
    "cookies.stats.label": "Statistik (kun hvis du siger ja):",
    "cookies.stats.body":
      "hvis du trykker \"{allow}\", bruger vi Google Analytics til anonyme besøgstal, fx hvor mange der besøger siden, og hvilke sider der bruges. Google Analytics sætter cookies i din browser og modtager oplysninger om dit besøg (bl.a. side, enhedstype, omtrentligt område og et tilfældigt besøgs-id). Vi bruger ikke Googles reklamefunktioner og kobler ikke statistikken til din bruger eller dine lister.",
    "cookies.stats.no":
      "Siger du nej, indlæses Google Analytics slet ikke. Du kan til enhver tid skifte mening via \"{settings}\" nederst på siden. Trækker du samtykket tilbage, slukker vi for målingen og fjerner analysecookies fra din browser. Vi spørger igen efter højst et år.",
    "cookies.none": "Vi bruger ingen statistik-, sporings- eller markedsføringscookies.",

    "retention.title": "Hvor længe gemmer vi oplysningerne?",
    "retention.body":
      "Så længe du har en bruger, eller til du selv sletter en liste. Sletter du en liste, slettes dens ønsker og reservationer med det samme. Du kan også fjerne din søgbare profil under Konto. Ønsker du, at hele din bruger og alle dine oplysninger slettes, så skriv til os, og vi gør det hurtigst muligt.",

    "rights.title": "Dine rettigheder",
    "rights.body":
      "Du har ret til at se, rette og få slettet dine oplysninger, til at få dem udleveret, til at begrænse eller gøre indsigelse mod behandlingen, og til at trække et samtykke tilbage. Kontakt os, så hjælper vi. Mener du, at vi behandler dine oplysninger forkert, kan du klage til {link}.",
    "rights.authority": "Datatilsynet",

    "legal.title": "Retsgrundlag",
    "legal.body":
      "Vi behandler dine oplysninger for at kunne levere siden til dig (GDPR art. 6, stk. 1, litra b). For den søgbare profil og for statistik med Google Analytics er grundlaget dit samtykke (litra a), som du kan trække tilbage når som helst.",

    "openSource": "Siden er open source. Du kan selv læse, præcis hvad den gør, i kildekoden",
    "openSource.on": "på",
  },
  en: {
    "meta.title": "Privacy policy",
    "meta.description": "What information GiveItToMePlz stores, why, and how you can have it deleted.",
    "title": "Privacy policy",
    "updated": "Last updated: 30 December 2026",
    "intro.strong": "Your information, lists and wishes are never sold or passed on to others",
    "intro.body":
      "GiveItToMePlz is a free, ad-free wishlist site. {strong} for their own purposes, and we show no ads. We only use the services needed to run the site (see below){end}",
    "intro.endAnalytics": ", and only if you say yes, anonymous visitor statistics from Google Analytics.",
    "intro.endPlain": ".",

    "controller.title": "Who is responsible?",
    "controller.fallback": "The operator of the site",
    "controller.rest": "is the data controller for the information described here.",
    "controller.email": "Write to {email} about anything concerning your information.",
    "controller.repo": "Contact us via the project's {link}.",
    "controller.repoLink": "GitHub page",
    "controller.none": "Contact details are provided by the operator of the site.",

    "visitor.title": "If you just visit a wishlist",
    "visitor.intro": "You don't need an account to view a list or reserve a gift.",
    "visitor.reserve":
      "When you reserve a gift, we store that the gift is reserved and the name you typed yourself (optional, you can stay anonymous). The name can be seen by other visitors, but never by the person who owns the list.",
    "visitor.key":
      "You get a secret key in your browser's local storage so you can undo the reservation. On our server we only store a cryptographic hash of the key, not the key itself.",
    "visitor.ip":
      "We do not store your IP address. It is only held briefly in memory to limit abuse (for example too many searches).",

    "owner.title": "If you create an account and make lists",
    "owner.login.label": "Login:",
    "owner.login.body":
      "you sign in with Google, Microsoft, GitHub, or email and password. We receive your user ID, your email address and your name from the sign-in provider. Sign-in is handled by Google Firebase Authentication. We never see your password.",
    "owner.mfa.label": "Two-factor login:",
    "owner.mfa.body": "if you turn it on, Firebase stores a code that links your authenticator app to your account.",
    "owner.lists.label": "Lists and wishes:",
    "owner.lists.body":
      "title, description, date, links, images, prices and notes that you write yourself. Avoid entering sensitive information in your wishes.",
    "owner.shared.label": "Shared lists:",
    "owner.shared.body":
      "if you make or are added to a shared list, we store its contents and who has access. The list's owner can see the name or email they added you with. The owner can give a program, such as a smart home, a key to a shopping list. The program can then read and change the list, and we remember which items are often added to it, until the last key or the list is deleted.",
    "owner.profile.label": "Searchable profile (only if you turn it on yourself):",
    "owner.profile.body":
      "your display name can be found by others, and your public lists are shown on your profile. Your email is never shown. You can turn this off again under Account.",

    "links.title": "Links, prices and AI",
    "links.fetch":
      "When you ask us to fetch information from a product link, our server retrieves the page you pointed to in order to read the title, image and price. We send no information about you to the shop beyond an ordinary page request from our server.",
    "links.ai":
      "If you yourself press the AI price search, the product's name and your link are sent to Google's Gemini service with Google Search. No information about you is sent. The result is shown only to you and is not stored, except for the offer you choose yourself.",
    "links.pagePrice":
      "If a product page does not state a price itself and AI is switched on for the site, the page's visible text is sent to Google's Gemini service to read the price (without Google Search and without any information about you). A price you type yourself always takes precedence; automatic prices are labelled as coming from the link or read by AI.",
    "links.site":
      "When you save a wish with a link, our server automatically checks the shop behind the link: it reads the product page for things like contact details and terms of sale, and looks up the domain's registration date at the public RDAP service (rdap.org), or for .dk domains at Punktum dk's public whois. Only the shop's domain name is sent there, no information about you. Automatic prices are refreshed at most once a day, when someone opens the list: our server then reads the price again from the shop's page. The visitor does not contact the shop, and no information about visitors is sent.",
    "links.siteAi":
      "If AI is switched on for the site, the list of findings about the shop (for example the domain's age and whether contact details exist, but no personal data) is sent to Google's Gemini service, which words a short assessment. This is done without Google Search.",
    "links.siteResult":
      "The result is stored with the wish and shown to everyone who views the list as a traffic light (green, yellow or red). It is an automatic, non-binding assessment based on public information and not a guarantee.",

    "support.title": "Supporting the site",
    "support.body":
      "Payments are made through MobilePay (or another payment provider you choose) and are processed by them under their terms. We receive no information about who has given. We only record a total amount per month to show whether the running costs are covered.",

    "storage.title": "Where is the information stored, and who sees it?",
    "storage.intro":
      "Your data is {strong} and is not used for advertising. We do not pass it on to others for their own purposes. The only parties involved are the services needed to run the site:",
    "storage.neverSold": "never sold",
    "storage.google.label": "Google Cloud / Firebase",
    "storage.google.body":
      "runs the site. Your lists, profile and reservations are stored in Google Cloud Firestore, and sign-in is handled by Firebase Authentication. Google is our data processor and may only use the information to provide the service. For technical reasons, the hosting may keep logs (for example errors and requests), which are deleted according to Google's normal retention periods.",
    "storage.provider.label": "The sign-in provider",
    "storage.provider.body": "(Google, Microsoft or GitHub), if you choose to sign in with one of them.",
    "storage.analytics.label": "Google Analytics",
    "storage.analytics.body": ", only if you accept statistics (see below).",
    "storage.mobilepay.label": "MobilePay",
    "storage.mobilepay.body": ", if you choose to support the site.",

    "cookies.titleAnalytics": "Cookies, local storage and statistics",
    "cookies.title": "Cookies and local storage",
    "cookies.necessary.label": "Necessary:",
    "cookies.necessary.body":
      "your browser's local storage is used to remember your login and the reservations you have made{consent}. This does not require consent, because the site does not work without it.",
    "cookies.necessary.consent": ", and your choice about cookies",
    "cookies.language.label": "Language:",
    "cookies.language.body":
      "we set one cookie named \"locale\" (\"da\" or \"en\"), which lasts one year and is only used to remember the language you have chosen. It is not used for tracking.",
    "cookies.stats.label": "Statistics (only if you say yes):",
    "cookies.stats.body":
      "if you click \"{allow}\", we use Google Analytics for anonymous visitor statistics, for example how many people visit the site and which pages are used. Google Analytics sets cookies in your browser and receives information about your visit (including the page, device type, approximate region and a random visit ID). We do not use Google's advertising features and do not link the statistics to your account or your lists.",
    "cookies.stats.no":
      "If you say no, Google Analytics is not loaded at all. You can change your mind at any time via \"{settings}\" at the bottom of the page. If you withdraw consent, we switch off measurement and remove analytics cookies from your browser. We ask again after one year at most.",
    "cookies.none": "We use no statistics, tracking or marketing cookies.",

    "retention.title": "How long do we keep the information?",
    "retention.body":
      "For as long as you have an account, or until you delete a list yourself. If you delete a list, its wishes and reservations are deleted immediately. You can also remove your searchable profile under Account. If you want your whole account and all your information deleted, write to us and we will do it as soon as possible.",

    "rights.title": "Your rights",
    "rights.body":
      "You have the right to access, correct and delete your information, to receive a copy of it, to restrict or object to the processing, and to withdraw consent. Contact us and we will help. If you believe we are processing your information incorrectly, you can complain to {link}.",
    "rights.authority": "Datatilsynet (the Danish Data Protection Agency)",

    "legal.title": "Legal basis",
    "legal.body":
      "We process your information in order to provide the site to you (GDPR Art. 6(1)(b)). For the searchable profile and for statistics with Google Analytics, the basis is your consent (point (a)), which you can withdraw at any time.",

    "openSource": "The site is open source. You can read exactly what it does in the source code",
    "openSource.on": "on",
  },
});


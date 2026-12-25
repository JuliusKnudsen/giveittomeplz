import "server-only";
import type { Song } from "@/lib/songs";

/**
 * Danish songs for children, sorted by title. Full lyrics are included only when everyone who wrote the words and the
 * tune died at least 70 years ago, or for documented old folk rhymes. Checked 2026-12-25 against Danish Wikisource
 * (texts, years) and Wikipedia (authors); spelling is lightly modernised. When in doubt: no `lyrics`, only the link.
 * Links must go to pages without advertising. Nothing personal belongs in this file: the repository is public.
 */
export const SONGS: Song[] = [
  {
    id: "bro-bro-brille",
    title: "Bro, bro, brille",
    words: null,
    music: "folkemelodi",
    themes: ["play"],
    link: "https://da.wikisource.org/wiki/Bro_bro_brille",
    free: "traditional",
    lyrics: `Bro, bro, brille!
Klokken ringer el’ve,
kejseren står på sit høje hvide slot.
Så hvidt som et kridt.
Så sort som et kul.

Fare, fare, krigsmand,
døden skal du lide,
den, som kommer allersidst,
skal i den sorte gryde.

Første gang så la’r vi ham gå,
anden gang så ligeså,
tredje gang så ta’r vi ham
og putter ham i gryden!`,
  },
  {
    id: "dejlig-er-den-himmel-blaa",
    title: "Dejlig er den himmel blå",
    words: "N.F.S. Grundtvig, 1810/1853",
    music: "J.G. Meidell",
    themes: ["christmas"],
    link: "https://da.wikisource.org/wiki/Dejlig_er_den_himmel_bl%C3%A5",
    free: 1872,
    lyrics: `Dejlig er den himmel blå,
lyst det er at se derpå,
hvor de gyldne stjerner blinke,
hvor de smile, hvor de vinke
(: os fra jorden op til sig :)

Det var midt i julenat,
hver en stjerne glimted mat,
men med ét der blev at skue
én så klar på himlens bue
(: som en lille stjernesol :)

Når den stjerne lys og blid
sig lod se ved midnatstid,
var det sagn fra gamle dage,
at en konge uden mage
(: skulle fødes på vor jord :)

Vise mænd fra østerland
drog i verden ud på stand
for den konge at oplede,
for den konge at tilbede,
(: som var født i samme stund :)

De ham fandt i Davids hjem,
de ham fandt i Betlehem,
uden spir og kongetrone,
der kun sad en fattig kone,
(: vugged barnet i sit skød :)

Stjernen ledte vise mænd
til vor Herre Kristus hen;
vi har og en ledestjerne,
og når vi den følger gerne,
(: kommer vi til Jesus Krist :)

Denne stjerne lys og mild,
som kan aldrig lede vild,
er hans guddoms-ord det klare,
som han os lod åbenbare
(: til at lyse for vor fod :)`,
  },
  {
    id: "den-blaa-anemone",
    title: "Den blå anemone",
    words: "Kaj Munk",
    music: "Egil Harder",
    themes: ["nature"],
    link: "https://da.wikipedia.org/wiki/Den_bl%C3%A5_anemone",
  },
  {
    id: "den-lille-ole-med-paraplyen",
    title: "Den lille Ole med paraplyen",
    words: "Peter Lemche",
    music: "Ole Jacobsen",
    themes: ["lullaby", "evening"],
    link: "https://da.wikipedia.org/wiki/Den_lille_Ole_med_Paraplyen",
  },
  {
    id: "der-bor-en-bager",
    title: "Der bor en bager på Nørregade",
    words: null,
    music: null,
    themes: ["play"],
    link: "https://da.wikipedia.org/wiki/Der_bor_en_bager_p%C3%A5_N%C3%B8rregade",
  },
  {
    id: "du-som-har-taendt-millioner-af-stjerner",
    title: "Du, som har tændt millioner af stjerner",
    words: "Johannes Johansen",
    music: "Erik Sommer",
    themes: ["evening"],
    link: "https://da.wikipedia.org/wiki/Du,_som_har_t%C3%A6ndt_millioner_af_stjerner",
  },
  {
    id: "elefantens-vuggevise",
    title: "Elefantens vuggevise",
    words: "Harald H. Lund",
    music: "Mogens Jermiin Nissen",
    themes: ["lullaby", "animals"],
    link: "https://da.wikipedia.org/wiki/Elefantens_vuggevise",
  },
  {
    id: "et-barn-er-foedt-i-betlehem",
    title: "Et barn er født i Betlehem",
    words: "N.F.S. Grundtvig",
    music: null,
    themes: ["christmas"],
    link: "https://da.wikipedia.org/wiki/Et_barn_er_f%C3%B8dt_i_Betlehem",
  },
  {
    id: "fred-hviler-over-land-og-by",
    title: "Fred hviler over land og by",
    words: "B.S. Ingemann, 1823",
    music: "Rudolph Bay",
    themes: ["evening", "lullaby"],
    link: "https://da.wikisource.org/wiki/Fred_hviler_over_land_og_by",
    free: 1862,
    lyrics: `Fred hviler over land og by
ej verden larmer mer
fro smiler månen til sin sky
til stjerne stjerne ser.

Og søen blank og rolig står
med himlen i sin favn
på dammen fjerne vogter går
og lover Herrens navn.

Der er så stille og så tyst
i himmel og på jord
vær også stille i mit bryst
du flygtning, som dér bor.

Slut fred, o hjerte, med hver sjæl
som her dig ej forstår!
Se, over by og dal i kvæld
nu fredens engel går.

Som du han er en fremmed her
til Himlen står hans hu
dog i det stille stjerneskær
han våger her som du.

O, lær af ham din aftensang
Fred med hver sjæl på jord
Til samme himmel går vor gang,
adskilles end vort spor.

Fred med hvert hjerte fjern og nær
som uden ro må slå.
Fred med de få, som har mig kær
og dem, jeg aldrig så!`,
  },
  {
    id: "glade-jul-dejlige-jul",
    title: "Glade jul, dejlige jul",
    words: "B.S. Ingemann",
    music: "Franz Xaver Gruber",
    themes: ["christmas"],
    link: "https://da.wikipedia.org/wiki/Glade_jul,_dejlige_jul",
  },
  {
    id: "hist-hvor-vejen-slaar-en-bugt",
    title: "Hist, hvor vejen slår en bugt",
    words: "H.C. Andersen, 1829",
    music: "J.C. Gebauer",
    themes: ["evening", "animals"],
    link: "https://da.wikisource.org/wiki/Hist,_hvor_vejen_sl%C3%A5r_en_bugt",
    free: 1884,
    lyrics: `Hist, hvor vejen slår en bugt,
ligger der et hus så smukt -
hist, hvor vejen slår en bugt,
ligger der et hus så smukt,
væggene lidt skæve stå,
ruderne er ganske små,
døren synker halvt i knæ,
hunden gøer, det lille kræ,
under taget svaler kvid’re,
solen synker og så vid’re.

I den røde aftensol
sidder moder i sin stol -
i den røde aftensol
sidder moder i sin stol,
kinden luer dobbelt rød,
barnet har hun på sit skød,
drengen er så frisk og sund,
æblekinden rød og rund,
se, hvor hun i spøg ham banker
på de søde pusselanker!

Katten står og krummer ryg,
men forstyrres af en myg -
katten står og krummer ryg,
men forstyrres af en myg,
barsk han den med poten slår
og igen som hofmand står,
moder klapper barnets kind,
se, hvor sødt det sover ind,
drømmer om de engle smukke
i sin lille, pæne vugge.`,
  },
  {
    id: "hjulene-paa-bussen",
    title: "Hjulene på bussen",
    words: null,
    music: null,
    themes: ["play"],
    link: "https://da.wikipedia.org/wiki/The_Wheels_on_the_Bus",
  },
  {
    id: "hoejt-fra-traeets-groenne-top",
    title: "Højt fra træets grønne top",
    words: "Peter Faber, 1847",
    music: "Emil Horneman",
    themes: ["christmas"],
    link: "https://da.wikisource.org/wiki/H%C3%B8jt_fra_tr%C3%A6ets_gr%C3%B8nne_top",
    free: 1877,
    lyrics: `Højt fra træets grønne top
stråler juleglansen,
spillemand, spil lystigt op,
nu begynder dansen.
Læg nu smukt din hånd i min,
ikke rør ved den rosin!
Først skal træet vises,
siden skal det spises.

Se, børnlil’, nu går det godt,
I forstår at trave,
lad den lille Sine blot
få sin julegave.
Løs kun selv det røde bånd!
Hvor du ryster på din hånd!
Når du strammer garnet,
kvæler du jo barnet.

Peter har den gren så kær,
hvorpå trommen hænger,
hver gang han den kommer nær,
vil han ikke længer.
Hvad du ønsker, skal du få,
når jeg blot kan stole på,
at du ej vil tromme,
før min sang er omme.

Anna hun har ingen ro,
før hun får sin pakke:
fire alen merino
til en vinterfrakke.
Barn, du bli’r mig alt for dyr,
men da du så propert syr,
sparer vi det atter
ikke sandt, min datter?

Denne fane, ny og god,
giver jeg til Henrik,
du er stærk, og du har mod,
du skal være fænrik.
Hvor han svinger fanen kækt!
Børn, I skylder ham respekt;
Vid, det er en ære
dannebrog at bære.

Træets allerbedste sir
skal min William have,
på det blanke guldpapir
må du gerne gnave.
Vær forsigtig og giv agt,
indenfor er noget lagt,
som du ej må kramme,
det er til din amme.

O, hvor den er blød og rar,
sikken dejlig hue!
den skal sikre bedstefar
imod frost og snue.
Lotte hun kan være stolt,
tænk jer, hun har garnet holdt!
det kan Hanne ikke,
hun kan bare strikke!

Børn, nu er jeg blevet træt,
og I får ej mere,
moder er i køkkenet,
nu skal hun traktere.
Derfor får hun denne pung,
løft engang, hvor den er tung!
Julen varer længe,
koster mange penge.`,
  },
  {
    id: "hoer-den-lille-staer",
    title: "Hør, den lille stær",
    words: "Harald Bergstedt",
    music: "Poul Schierbeck",
    themes: ["animals", "nature"],
    link: "https://da.wikipedia.org/wiki/H%C3%B8r,_den_lille_st%C3%A6r",
  },
  {
    id: "i-oesten-stiger-solen-op",
    title: "I østen stiger solen op",
    words: "B.S. Ingemann, 1837",
    music: "C.E.F. Weyse",
    themes: ["morning"],
    link: "https://da.wikisource.org/wiki/I_%C3%B8sten_stiger_solen_op",
    free: 1862,
    lyrics: `I østen stiger solen op
den spreder guld på sky
går over hav og bjergetop
går over land og by

Den kommer fra den favre kyst
hvor Paradiset lå;
den bringer lys og liv og lyst
til store og til små.

Den hilser os endnu så smukt
fra Edens morgenrød -
hvor træet stod med evig frugt,
hvor livets væld udflød.

Den hilser os fra livets hjem
hvor størst Guds lys oprandt
med stjernen over Betlehem
som Østens vise fandt.

Og med Guds sol udgår fra øst
en himmelsk glans på jord
et glimt fra Paradisets kyst
hvor livets abild gror.

Og alle stjerner neje sig
hvor østens sol går frem
den synes dem hin stjerne lig
der stod ved Betlehem.

Du soles sol fra Betlehem!
hav tak og lov og pris
for hvert et glimt fra lysets hjem
og fra dit paradis.`,
  },
  {
    id: "jeg-er-havren",
    title: "Jeg er havren",
    words: "Jeppe Aakjær",
    music: "Aksel Agerby",
    themes: ["nature"],
    link: "https://da.wikipedia.org/wiki/Jeg_er_havren",
  },
  {
    id: "jeg-gik-mig-over-soe-og-land",
    title: "Jeg gik mig over sø og land",
    words: null,
    music: "folkemelodi",
    themes: ["play"],
    link: "https://da.wikisource.org/wiki/Jeg_gik_mig_over_s%C3%B8_og_land",
    free: "traditional",
    lyrics: `Jeg gik mig over sø og land,
da mødte jeg en gammel mand.
Han sagde så og spurgte så:
Og hvor har du vel hjemme?
Jeg har hjemme i Trampeland,
Trampeland, Trampeland,
og alle dem, som trampe kan,
de har hjemme i Trampeland.

(Fortsæt med Pegeland, Hinkeland, Klappeland, Hoppeland, Nikkeland og Kysseland.)`,
  },
  {
    id: "jeg-ved-en-laerkerede",
    title: "Jeg ved en lærkerede",
    words: "Harald Bergstedt",
    music: "Carl Nielsen",
    themes: ["animals", "nature"],
    link: "https://da.wikipedia.org/wiki/Jeg_ved_en_l%C3%A6rkerede",
  },
  {
    id: "lille-peter-edderkop",
    title: "Lille Peter Edderkop",
    words: null,
    music: null,
    themes: ["animals", "play"],
    link: "https://da.wikipedia.org/wiki/Lille_Peter_Edderkop",
  },
  {
    id: "marken-er-mejet",
    title: "Marken er mejet",
    words: "Mads Hansen",
    music: "folkemelodi",
    themes: ["nature"],
    link: "https://da.wikipedia.org/wiki/Marken_er_mejet",
  },
  {
    id: "mester-jakob",
    title: "Mester Jakob",
    words: null,
    music: "fransk folkemelodi",
    themes: ["morning"],
    link: "https://da.wikipedia.org/wiki/Mester_Jakob",
  },
  {
    id: "nu-er-det-jul-igen",
    title: "Nu er det jul igen",
    words: null,
    music: "folkemelodi",
    themes: ["christmas", "play"],
    link: "https://da.wikisource.org/wiki/Nu_er_det_jul_igen",
    free: "traditional",
    lyrics: `(: Nu’ det jul igen, og nu’ det jul igen,
og julen varer li’ til påske. :)

(: Nej, det’ ikke sandt, nej, det’ ikke sandt,
for ind imellem kommer fasten. :)`,
  },
  {
    id: "nu-lukker-sig-mit-oeje",
    title: "Nu lukker sig mit øje",
    words: "Peter Foersom, 1813",
    music: "tysk folkemelodi",
    themes: ["evening", "lullaby"],
    link: "https://da.wikipedia.org/wiki/Nu_lukker_sig_mit_%C3%B8je",
    free: 1817,
    lyrics: `Nu lukker sig mit øje,
Gud Fader i det høje,
i varetægt mig tag!
Fra synd og sorg og fare
din engel mig bevare,
som ledet har min fod i dag!`,
  },
  {
    id: "nu-titte-til-hinanden",
    title: "Nu titte til hinanden",
    words: "B.S. Ingemann, 1837",
    music: "C.E.F. Weyse",
    themes: ["morning", "animals", "nature"],
    link: "https://da.wikisource.org/wiki/Nu_titte_til_hinanden",
    free: 1862,
    lyrics: `Nu titte til hinanden de favre blomster små
de muntre fugle kalde på hverandre
nu alle jordens børn deres øjne opslå
nu sneglen med hus på ryg vil vandre.

Den kære Gud og skaber, den mindste orm er nær
han føder fugl og markens lilje klæder.
Dog menneskenes børn har han allermest kær
Gud ånder på øjet, når det græder.

Guds søn var selv et barn, og på krybbestrå han lå
hans vugge stod på jord foruden gænge
Guds himmeriges fryd har han lovet de små
og blomster fra Paradisets enge.

Guds søn har os så kær, han er børnevennen stor,
han bærer barnet op til Gud på armen
han storm og hav betvang, da han vandred på jord
men børnene leged’ ham ved barmen.

O du, som os velsigned’ og tog i favn de små,
en morgen se vi dig i Paradiset
du lærte os til Gud vore øjne opslå,
evindelig være du lovpriset.`,
  },
  {
    id: "paa-loftet-sidder-nissen",
    title: "På loftet sidder nissen med sin julegrød",
    words: null,
    music: null,
    themes: ["christmas"],
    link: "https://da.wikipedia.org/wiki/P%C3%A5_loftet_sidder_nissen_med_sin_julegr%C3%B8d",
  },
  {
    id: "regnvejrsdag-i-november",
    title: "Regnvejrsdag i november",
    words: "Ebba Munk Pedersen",
    music: "Pia Raug",
    themes: ["nature"],
    link: "https://da.wikipedia.org/wiki/Regnvejrsdag_i_november",
  },
  {
    id: "se-min-kjole",
    title: "Se min kjole",
    words: "Gunnar Nyborg-Jensen",
    music: "Gunnar Nyborg-Jensen",
    themes: ["play", "nature"],
    link: "https://da.wikipedia.org/wiki/Se_min_kjole_(sang)",
  },
  {
    id: "sneflokke-kommer-vrimlende",
    title: "Sneflokke kommer vrimlende",
    words: "Jeppe Aakjær, 1916",
    music: "Thorvald Aagaard",
    themes: ["winter", "nature"],
    link: "https://da.wikisource.org/wiki/Sneflokke_kommer_vrimlende",
    free: 1937,
    lyrics: `Sneflokke kommer vrimlende
hen over diger trimlende,
det knyger ud af himlene,
det sluger hegn og gård,
det ryger ind ad sprækkerne
til pølserne på rækkerne,
og fårene ved hækkerne
får blink i pelsens hår.

Og poplerne bag mønningen,
de duver dybt i dønningen,
og over stakkegrønningen
omtrimler kærv og neg,
det klaprer én om ørerne
fra portene og dørene,
bag hvilke de små Sørene
har rustet sig til leg.

Og gammelmor i klokkerne
med huen og grålokkerne,
hun haler op i sokkerne
og ser forsagt derud,
for nu er kålen liggende,
og nu står tjørnen stikkende
og spidder sne på piggene,
og nu kom Kjørmes-Knud!`,
  },
  {
    id: "solen-er-saa-roed-mor",
    title: "Solen er så rød, mor",
    words: "Harald Bergstedt",
    music: "Carl Nielsen",
    themes: ["lullaby", "evening"],
    link: "https://da.wikipedia.org/wiki/Solen_er_saa_r%C3%B8d,_Mor",
  },
  {
    id: "spurven-sidder-stum-bag-kvist",
    title: "Spurven sidder stum bag kvist",
    words: "Jeppe Aakjær",
    music: "Thorvald Aagaard",
    themes: ["winter", "evening"],
    link: "https://da.wikipedia.org/wiki/Spurven_sidder_stum_bag_kvist",
  },
  {
    id: "stille-hjerte-sol-gaar-ned",
    title: "Stille, hjerte, sol går ned",
    words: "Jeppe Aakjær, 1912",
    music: "Thomas Laub",
    themes: ["evening", "lullaby", "nature"],
    link: "https://da.wikisource.org/wiki/Stille,_hjerte,_sol_g%C3%A5r_ned",
    free: 1930,
    lyrics: `Stille, hjerte, sol går ned,
sol går ned på heden,
dyr går hjem fra dagens béd,
storken står i reden.
Stille, hjerte, sol går ned.

Tavshed over hedesti
og langs veje krumme.
En forsinket humlebi
ene høres brumme.
Stille, hjerte, sol går ned.

Viben slår et enligt slag
over mosedammen,
før den under frytlens tag
folder vingen sammen.
Stille, hjerte, sol går ned.

Fjerne ruder østerpå
blusser op i gløden,
hededamme bittesmå
spejler aftenrøden.
Stille, hjerte, sol går ned.`,
  },
];

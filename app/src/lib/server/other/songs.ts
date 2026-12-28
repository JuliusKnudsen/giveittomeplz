import "server-only";
import type { Song } from "@/lib/songs";

/**
 * Danish songs for children, sorted by title. Full lyrics are included only when everyone who wrote the words and the
 * tune died at least 70 years ago, or for documented old folk rhymes. Compared word by word 2026-12-27: hymns with Den
 * Danske Salmebog, poems with Kalliope and the first printings, the rest with Wikisource/Wikipedia. Do not copy from Wikisource
 * alone, its texts had errors. Spelling is lightly modernised. When in doubt: no `lyrics`, only the link;
 * special users can save their own private copy of those texts, which lives in the database and never here.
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
    words: "Kaj Munk, 1943 (kilde: Kaj Munk Forskningscentret, Aalborg Universitet)",
    music: "Egil Harder",
    themes: ["nature"],
    link: "https://da.wikipedia.org/wiki/Den_bl%C3%A5_anemone",
    // Harder set the finished poem to music after Munk's death, so the words follow Munk's own term.
    free: 1944,
    lyrics: `Hvad var det dog, der skete?
Mit vinterfrosne hjertes kvarts
må smelte ved at se det
den første dag i marts.
Hvad gennembrød den sorte jord
og gav den med sit søblå flor
et stænk af himlens tone?
Den lille anemone,
jeg planted der i fjor.

På Lolland jeg den hented,
et kærtegn fra min fødeø.
Så gik jeg her og vented
og tænkte, den må dø;
den savner jo sit skovkvarter,
sin lune luft, sit fede ler;
i denne fjendske zone
forgår min anemone;
jeg ser den aldrig mer.

Nu står den der og nikker
så sejersæl i Jyllands grus,
ukuelig og sikker
trods ensomhed og gus,
som om alverdens modgang her
har givet den et større værd,
en lille amazone
og dog min anemone
som søens bølge skær.

Hvad var det dog, der skete?
Mit hjerte koldt og hårdt som kvarts
det smelter ved at se det
den første dag i marts.
Jeg tænkte: “Evigt skiltes ad
min sjæl og glæden”, da jeg sad
i vintrens grumme done.
Nu gør min anemone
mig atter fri og glad.

For denne rene farve
den er mig som en vårens dåb,
den la’r mig nyfødt arve
en evighed af håb.
Så bøjer jeg mig da mod jord
og stryger ømt dit silkeflor,
en flig af nådens trone.
Du lille anemone,
hvor er vor skaber stor!`,
  },
  {
    id: "den-lille-ole-med-paraplyen",
    title: "Den lille Ole med paraplyen",
    words: "Peter Lemche, 1873",
    music: "Ole Jacobsen",
    themes: ["lullaby", "evening"],
    link: "https://da.wikipedia.org/wiki/Den_lille_Ole_med_Paraplyen",
    free: 1921,
    lyrics: `Den lille Ole med paraplyen,
ham kender alle småfolk i byen,
hver lille pige, hver lille dreng
han genner skælmsk i sin lille seng.

Dog vil han først paraplyen brede
og uskylds hygge om lejet sprede,
så vil i drømme den lille fyr
fortælle dejlige eventyr.

Han kan fortælle om stjerner klare,
om himlens hellige engleskare
og om den yndige, milde fe,
som alle børn vil så gerne se.

Og har om dagen de artig været
og kærlig fader og moder æret,
da kan så glade til sengs de gå
og drømme sødt om Guds engle små.`,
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
    words: "N.F.S. Grundtvig, 1820",
    music: "gammel tysk melodi",
    themes: ["christmas"],
    link: "https://da.wikisource.org/wiki/Et_barn_er_f%C3%B8dt_i_Betlehem",
    free: 1872,
    lyrics: `Et barn er født i Betlehem,
Betlehem,
thi glæde sig Jerusalem!
Halleluja, halleluja!

En fattig jomfru sad i løn,
sad i løn,
og fødte Himlens kongesøn.
Halleluja, halleluja!

Han lagdes i et krybberum,
krybberum,
Guds engle sang med fryd derom.
Halleluja, halleluja!

Og østens vise ofred der,
ofred der,
guld, røgelse og myrra skær.
Halleluja, halleluja!

Forvunden er nu al vor nød,
al vor nød,
os er i dag en frelser fød.
Halleluja, halleluja!

Guds kære børn vi blev på ny,
blev på ny,
skal holde jul i himmelby.
Halleluja, halleluja!

På stjernetæpper lyseblå,
lyseblå,
skal glade vi til kirke gå.
Halleluja, halleluja!

Guds engle der os lære brat,
lære brat,
at synge, som de sang i nat.
Halleluja, halleluja!

Da vorde engle vi som de,
vi som de,
Guds milde ansigt skal vi se.
Halleluja, halleluja!

Ham være pris til evig tid,
evig tid,
for frelser bold og broder blid!
Halleluja, halleluja!`,
  },
  {
    id: "fred-hviler-over-land-og-by",
    title: "Fred hviler over land og by",
    words: "B.S. Ingemann, 1823",
    music: "Rudolph Bay",
    themes: ["evening", "lullaby"],
    link: "https://da.wikisource.org/wiki/Fred_hviler_over_land_og_by",
    free: 1862,
    lyrics: `Fred hviler over land og by,
ej verden larmer mer;
fro smiler månen til sin sky,
til stjerne stjerne ser.

Og søen blank og rolig står
med himlen i sin favn;
på dammen fjerne vogter går
og lover Herrens navn.

Det er så fredeligt, så tyst
i himmel og på jord;
vær også stille i mit bryst,
du flygtning, som der bor!

Slut fred, o hjerte, med hver sjæl,
som her dig ej forstår!
Se, over by og dal i kvæld
nu fredens engel går.

Som du han er en fremmed her,
til Himlen står hans hu;
dog i det stille stjerneskær
han dvæler her som du.

O, lær af ham din aftensang:
Fred med hver sjæl på jord!
Til samme himmel går vor gang,
adskilles end vort spor.

Fred med hvert hjerte, fjern og nær,
som uden ro mon slå!
Fred med de få, som mig har kær,
og dem, jeg aldrig så!

Fred med hver ånd, som hader mig!
Den skal mig elske vist,
når samlet i Guds Himmerig
vi ham lovprise hist.`,
  },
  {
    id: "glade-jul-dejlige-jul",
    title: "Glade jul, dejlige jul",
    words: "B.S. Ingemann, 1850",
    music: "Franz Xaver Gruber",
    themes: ["christmas"],
    link: "https://da.wikisource.org/wiki/Glade_jul,_dejlige_jul",
    free: 1863,
    lyrics: `Glade jul, dejlige jul,
engle dale ned i skjul!
Hid de flyve med paradisgrønt,
hvor de se, hvad for Gud er kønt,
lønlig iblandt os de gå,
lønlig iblandt os de gå.

Julefryd, evige fryd,
hellig sang med himmelsk lyd!
Det er englene, hyrderne så,
dengang Herren i krybben lå,
evig er englenes sang,
evig er englenes sang.

Fred på jord, fryd på jord,
Jesusbarnet blandt os bor!
Engle sjunge om barnet så smukt,
han har Himmerigs dør oplukt,
salig er englenes sang,
salig er englenes sang.

Salig fred, himmelsk fred
toner julenat herned!
Engle bringe til store og små
bud om ham, som i krybben lå,
fryd dig, hver sjæl, han har frelst,
fryd dig, hver sjæl, han har frelst!`,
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
    id: "i-oesten-stiger-solen-op",
    title: "I østen stiger solen op",
    words: "B.S. Ingemann, 1837",
    music: "C.E.F. Weyse",
    themes: ["morning"],
    link: "https://da.wikisource.org/wiki/I_%C3%B8sten_stiger_solen_op",
    free: 1862,
    lyrics: `I østen stiger solen op:
Den spreder guld på sky,
går over hav og bjergetop,
går over land og by.

Den kommer fra den favre kyst,
hvor Paradiset lå;
den bringer lys og liv og lyst
til store og til små.

Den hilser os endnu så smukt
fra Edens morgenrød,
hvor træet stod med evig frugt,
hvor livets væld udflød.

Den hilser os fra livets hjem,
hvor størst Guds lys oprandt
med stjernen over Betlehem,
som østens vise fandt.

Og med Guds sol udgår fra øst
en himmelsk glans på jord,
et glimt fra Paradisets kyst,
hvor livets abild gror.

Og alle stjerner neje sig,
hvor østens sol går frem:
den synes dem hin stjerne lig,
der stod ved Betlehem.

Du soles sol fra Betlehem!
Hav tak og lov og pris
for hvert et glimt fra lysets hjem
og fra dit Paradis!`,
  },
  {
    id: "jeg-er-havren",
    title: "Jeg er havren",
    words: "Jeppe Aakjær, 1916",
    music: "Aksel Agerby",
    themes: ["nature"],
    link: "https://da.wikisource.org/wiki/Jeg_er_havren",
    free: 1942,
    lyrics: `Jeg er havren, jeg har bjælder på,
mer end tyve, tror jeg, på hvert strå.
Bonden kalder dem for mine fold.
Gud velsigne ham, den bondeknold!

Jeg blev sået, mens glade lærker sang
over grønne banker dagen lang.
Humlen brumled dybt sin melodi,
og et rylefløjt gled ind deri.

Mens i dug jeg groede fod for fod,
groede sangen sammen med min rod;
den, som ydmyg lægger øret til,
hører lærkens triller i mit spil.

Det kan kolde hjerner ej forstå:
Jeg er lærkesangen på et strå,
livets rytme døbt i sommerdræ,
mer end gumlekost for øg og fæ.

Jeg er ven med dug og grødevejr,
ven med landets lyse bøgetræer,
ven med al den danske sæd, der gror
øst for hav og vest for sund og fjord.

Jeg får solens sidste lange blink,
før den dukker ned bag gullig brink,
og når aftenklokken ringer fred,
står jeg på min tå og ringler med.

Jeg skal ringle barnet til dets seng,
ringle tågen op af sump og eng,
ringle freden over hjemmet ind,
ringle bønnen frem i fromme sind.

Jeg er havren. Mine bjælder går
over lyse vange år for år,
ringler om, hvor sang og kærve gror
herligt sammen på den danske jord.`,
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
    id: "jeg-har-fanget-mig-en-myg",
    title: "Jeg har fanget mig en myg",
    words: "Astrid Kjærgaard",
    music: "ungarsk folkemelodi",
    themes: ["animals"],
    link: "https://desmaa.dk/sange/jeg-har-fanget-mig-en-myg/",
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
    free: "traditional",
    lyrics: `Lille Peter Edderkop
kravlede op ad muren.
Så kom regnen
og skyllede Peter ned.
Så kom solen
og tørrede Peters krop.
Lille Peter Edderkop
kravled’ atter op.`,
  },
  {
    id: "mariehoenen-evigglad",
    title: "Mariehønen Evigglad",
    words: "Halfdan Rasmussen",
    music: "Vagn Henning Hansen",
    themes: ["animals", "nature"],
    link: "https://da.wikipedia.org/wiki/Halfdan_Rasmussen",
  },
  {
    id: "marken-er-mejet",
    title: "Marken er mejet",
    words: "Mads Hansen, 1868, efter Adolph von der Recke",
    music: "folkemelodi",
    themes: ["nature"],
    link: "https://da.wikisource.org/wiki/Marken_er_mejet",
    free: 1880,
    lyrics: `Marken er mejet, og høet er høstet,
kornet er i laderne, og høet står i hæs.
Frugten er plukket, og træet er rystet,
og nu går det hjemad med det allersidste læs.
(: Rev vi marken let,
det er gammel ret,
fuglen og den fattige skal også være mæt. :)

Loen vi pynter med blomster og blade,
vi har georginer og bonderoser nok.
Børnene danser allerede så glade,
alle vore piger står ventende i flok.
(: Bind så korn i krans,
hurra, her til lands
sluttes altid høsten med et gilde og en dans. :)`,
  },
  {
    id: "mester-jakob",
    title: "Mester Jakob",
    words: null,
    music: "fransk folkemelodi",
    themes: ["morning"],
    link: "https://da.wikipedia.org/wiki/Mester_Jakob",
    free: "traditional",
    lyrics: `Mester Jakob, Mester Jakob,
sover du, sover du?
Hører du ej klokken, hører du ej klokken?
Bim, bam, bum, bim, bam, bum!`,
  },
  {
    // A later verse to the tune of Mester Jakob. Nobody knows who wrote it, so the text is not shown here.
    id: "mester-jakob-myggen-svaermer",
    title: "Mester Jakob: Myggen sværmer",
    words: null,
    music: "fransk folkemelodi",
    themes: ["animals", "play"],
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
    lyrics: `Nu titte til hinanden de favre blomster små,
de muntre fugle kalde på hverandre;
nu alle jordens børn deres øjne opslå,
nu sneglen med hus på ryg vil vandre.

Den kære Gud og Skaber den mindste orm er nær:
han føder fugl og markens lilje klæder;
dog menneskenes børn har han allermest kær,
Gud ånder på øjet, når det græder.

Guds Søn var selv et barn, og på krybbestrå han lå,
hans vugge stod på jord foruden gænge.
Guds Himmeriges fryd har han lovet de små
og blomster fra Paradisets enge.

Guds Søn har os så kær, han er børnevennen stor,
han bærer barnet op til Gud på armen;
han storm og hav betvang, da han vandred på jord,
men børnene leged ham ved barmen.

O du, som os velsigned og tog i favn de små,
en morgen se vi dig i Paradiset;
du lærte os til Gud vore øjne opslå,
evindelig være du lovpriset!`,
  },
  {
    id: "puff-den-magiske-drage",
    title: "Puff, den magiske drage",
    words: "Lenny Lipton og Peter Yarrow (original)",
    music: "Peter Yarrow",
    themes: ["animals", "play"],
    link: "https://da.wikipedia.org/wiki/Lenny_Lipton",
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
    words: "Jeppe Aakjær, 1910",
    music: "Thorvald Aagaard",
    themes: ["winter", "evening"],
    link: "https://da.wikisource.org/wiki/Spurven_sidder_stum_bag_kvist",
    free: 1937,
    lyrics: `Spurven sidder stum bag kvist;
såmænd, om ej det fyger!
Kålgårdspilen piber trist
for nordenblæstens byger.
Lul – lul! Rokken går
støt i moders stue,
og jo mere vinden slår,
des mer får arnen lue.

Skarpe smæld af branket malt,
og karters kåde skratten,
fjerne grynt af husets galt
og barneleg med katten –
Lul – lul! Rokken går,
flittig foden træder,
kun sålænge hjulet står,
som lille søster græder.

Far har røgtet kvæget ind,
med halmen tættet karmen,
gnedet grisens blanke skind,
at den må holde varmen.
Lul – lul! Rokken går!
Far mod stuen stiler,
mor en bugt på tråden slår,
ser op på far og smiler.

Barnet i sin mørkningskrog
ta'r søvnig til at gabe,
snart det vil sin billedbog
af de småhænder tabe.
Lul – lul! Rokken går!
Ild om gryden slikker,
vejrets svøb om gavlen slår,
og hagl mod ruden klikker.

Mor kan næppe se sit spind
og næppe tråden mage;
hej, da bæres lyset ind
og stilles i sin stage.
Lul – lul! Rokken går!
Tenens rappe vinge
over fyrrebjælken sår
en skok af skyggeringe.

Pigen nys fra gruens glød
svang bort den sorte gryde,
sænked den i sengens skød
for grødens trods at bryde.
Lul – lul! Rokken går!
Nadverbordet samler;
store sidder, mindre står
på bænk og bitte skamler.

Far ta'r ned så tung en bog,
med Gud han hvisker sammen,
famler lidt ved spændets krog
og lukker med et: Amen!
Lul – lul! Rokken går,
ensomheden synger,
mulmet tæt om taget står,
og sneen går i dynger.

Her ved moders gamle rok
hun lærte mig at stave,
synge om „den hvide flok“
og „al hans nådegave“
Lul – lul! Rokken står!
Men dens nyn og sange
vemodsfuldt mod hjertet går,
når kvældene bli'r lange.`,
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

/* eslint-disable no-console */
import { db } from "./db.ts";

// Minta szerzők (az email egyedi, @unique);
const AUTHORS = [
  { email: "kiss.anna@pelda.hu", username: "kanna", name: "Kiss Anna" }, // id: 1
  { email: "nagy.peter@pelda.hu", username: "npeter", name: "Nagy Péter" }, // id: 2
  { email: "szabo.eszter@pelda.hu", username: "szeszter", name: "Szabó Eszter" }, // id: 3
  { email: "toth.gabor@pelda.hu", username: "tgabor", name: "Tóth Gábor" }, // id: 4
  { email: "horvath.lilla@pelda.hu", username: "hlilla", name: "Horváth Lilla" }, // id: 5
  { email: "varga.bence@pelda.hu", username: "vbence", name: "Varga Bence" }, // id: 6
  { email: "kovacs.reka@pelda.hu", username: "kreka", name: "Kovács Réka" }, // id: 7
  { email: "molnar.adam@pelda.hu", username: "madam", name: "Molnár Ádám" }, // id: 8
  { email: "farkas.zsofia@pelda.hu", username: "fzsofia", name: "Farkas Zsófia" }, // id: 9
  { email: "balogh.mate@pelda.hu", username: "bmate", name: "Balogh Máté" }, // id: 10
  { email: "papp.noemi@pelda.hu", username: "pnoemi", name: "Papp Noémi" }, // id: 11
  { email: "lakatos.daniel@pelda.hu", username: "ldaniel", name: "Lakatos Dániel" }, // id: 12
  { email: "simon.petra@pelda.hu", username: null, name: "Simon Petra" }, // id: 13
  { email: "fekete.levente@pelda.hu", username: null, name: "Fekete Levente" }, // id: 14
  { email: "vendeg@pelda.hu", username: "vendeg", name: null }, // id: 15
];

// Minta cikkek: a szerző id-jét (authorId, idegen kulcs) mi adjuk meg.
// Opcionális mezők: published (közzétéve-e), rating (értékelés 1-5), publishedAt (közzététel ideje).
// A CHECK szabály miatt a rating csak 1-5 vagy null lehet.
// A Date típusú mező (publishedAt) naptári dátum: "ÉÉÉÉ-HH-NN" szövegként írjuk és olvassuk.
const ARTICLES = [
  {
    // id: 1,
    authorId: 1,
    title: "Kedvenc magyar filmem",
    content: "A Körhinta minden alkalommal megríkat.",
    published: true,
    rating: 5,
    publishedAt: "2026-01-10",
  },
  {
    // id: 2,
    authorId: 1,
    title: "Filmklub csütörtökön",
    content: "A tanú lesz a következő film.",
    published: true,
    rating: 4,
    publishedAt: "2026-01-12",
  },
  {
    // id: 3,
    authorId: 1,
    title: "Klasszikusok hétvégére",
    content: null,
    published: false,
    rating: null,
    publishedAt: null,
  },
  {
    // id: 4,
    authorId: 2,
    title: "Macskafogó újranézve",
    content: "Felnőttként is ugyanolyan jó.",
    published: true,
    rating: 5,
    publishedAt: "2026-02-01",
  },
  {
    // id: 5,
    authorId: 2,
    title: "Animációs filmek listája",
    content: "Vuk, Macskafogó, Fehérlófia.",
    published: true,
    rating: 3,
    publishedAt: "2026-02-03",
  },
  {
    // id: 6,
    authorId: 3,
    title: "Saul fia élmény",
    content: "Nehéz, de fontos film.",
    published: true,
    rating: 5,
    publishedAt: "2026-02-14",
  },
  {
    // id: 7,
    authorId: 4,
    title: "Üvegtigris idézetek",
    content: "Melyik a kedvencetek?",
    published: true,
    rating: 4,
    publishedAt: "2026-03-01",
  },
  {
    // id: 8,
    authorId: 4,
    title: "Vígjátékok estére",
    content: null,
    published: false,
    rating: null,
    publishedAt: null,
  },
  {
    // id: 9,
    authorId: 5,
    title: "Kontroll forgatási helyszínek",
    content: "A budapesti metróban forgott.",
    published: true,
    rating: 4,
    publishedAt: "2026-03-20",
  },
  {
    // id: 10,
    authorId: 6,
    title: "Egri csillagok: könyv vagy film?",
    content: "Szerintem a könyv jobb.",
    published: true,
    rating: 2,
    publishedAt: "2026-04-02",
  },
  {
    // id: 11,
    authorId: 7,
    title: "Testről és lélekről",
    content: "Különleges hangulatú film.",
    published: true,
    rating: 5,
    publishedAt: "2026-04-18",
  },
  {
    // id: 12,
    authorId: 7,
    title: "Romantikus filmek",
    content: null,
    published: null,
    rating: null,
    publishedAt: null,
  },
  {
    // id: 13,
    authorId: 8,
    title: "Háborús drámák",
    content: "Az ötödik pecsét és a Valahol Európában.",
    published: true,
    rating: 4,
    publishedAt: "2026-05-05",
  },
  {
    // id: 14,
    authorId: 9,
    title: "Régi magyar vígjátékok",
    content: "Hyppolit, a lakáj - örök klasszikus.",
    published: true,
    rating: 3,
    publishedAt: "2026-05-21",
  },
  {
    // id: 15,
    authorId: 10,
    title: "Csinibaba zenéi",
    content: "A dalokat ma is dúdolom.",
    published: true,
    rating: null,
    publishedAt: "2026-06-10",
  },
  {
    // id: 16,
    authorId: 11,
    title: "Szindbád és a gasztronómia",
    content: "A húsleves-jelenet legendás.",
    published: true,
    rating: 4,
    publishedAt: "2026-07-01",
  },
  {
    // id: 17,
    authorId: 12,
    title: "Mephisto - Oscar-díj",
    content: "1982-ben nyert Oscart.",
    published: true,
    rating: 5,
    publishedAt: "2026-08-20",
  },
  {
    // id: 18,
    authorId: 13,
    title: "Első bejegyzésem",
    content: "Sziasztok!",
    published: false,
    rating: null,
    publishedAt: null,
  },
  {
    // id: 19,
    authorId: 14,
    title: "Ajánlás hétvégére",
    content: "Indul a bakterház!",
    published: null,
    rating: 1,
    publishedAt: null,
  },
  {
    // id: 20,
    authorId: 14,
    title: "Jókai-feldolgozások",
    content: "A kőszívű ember fiai is nagyon jó.",
    published: true,
    rating: 4,
    publishedAt: "2026-10-05",
  },
];

async function main() {
  // Minden tábla kiürítése, és az id sorozatok (sequence) visszaállítása 1-re, hogy újrafuttatás
  // után is 1-től kezdődjenek az id-k. (A deleteAll() csak a sorokat törli, a sorozatot nem.)
  // Nyers SQL, ezért az adatbázisbeli táblaneveket használja (article, author).
  await db.query(
    db.raw.sql`TRUNCATE TABLE article, author RESTART IDENTITY`.affectedCount().build(),
  );

  await db.orm.public.Author.createAll(AUTHORS);
  await db.orm.public.Article.createAll(ARTICLES);

  console.log(`Feltöltve: ${AUTHORS.length} szerző, ${ARTICLES.length} cikk`);
  await db.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

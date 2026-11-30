/**
 * Things people already know how long they take. The hours card uses them to say
 * "that's like watching The Odyssey 74 times."
 *
 * Every length here was read from the source listed next to it on Nov 30, 2026.
 * `approx` marks a source that gives a rounded total, so the card says "about".
 * To add one, give it a length from a page you read and a short phrase that
 * finishes the sentence "That's like ... N times."
 */
export type ComparisonKind = "movie" | "marathon" | "binge" | "album" | "space";

export interface ComparisonItem {
  id: string;
  /** Short name for Dig deeper. */
  label: string;
  /** Finishes "That's like ___ 3 times." */
  phrase: string;
  /** Length in minutes. */
  minutes: number;
  kind: ComparisonKind;
  /** 3 = almost everyone knows it, 1 = some people will. Used to break ties. */
  fame: 1 | 2 | 3;
  /** Release year, for items that came out in the tab's year. */
  year?: number;
  approx?: boolean;
  source: { name: string; url: string };
}

export const comparisonItems: ComparisonItem[] = [
  {
    id: "odyssey",
    label: "The Odyssey (2026)",
    phrase: "watching The Odyssey",
    minutes: 172,
    kind: "movie",
    fame: 3,
    year: 2026,
    source: { name: "SIFF listing", url: "https://siff.net/cinema/in-theaters/the-odyssey" },
  },
  {
    id: "oppenheimer",
    label: "Oppenheimer",
    phrase: "watching Oppenheimer",
    minutes: 180,
    kind: "movie",
    fame: 3,
    source: { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/Oppenheimer_(film)" },
  },
  {
    id: "titanic",
    label: "Titanic (1997)",
    phrase: "watching Titanic",
    minutes: 195,
    kind: "movie",
    fame: 3,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Titanic_(1997_film)" },
  },
  {
    id: "toy-story",
    label: "Toy Story",
    phrase: "watching Toy Story",
    minutes: 81,
    kind: "movie",
    fame: 3,
    source: { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/Toy_Story" },
  },
  {
    id: "lion-king",
    label: "The Lion King (1994)",
    phrase: "watching The Lion King",
    minutes: 88,
    kind: "movie",
    fame: 3,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Lion_King" },
  },
  {
    id: "shrek",
    label: "Shrek",
    phrase: "watching Shrek",
    minutes: 90,
    kind: "movie",
    fame: 3,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Shrek" },
  },
  {
    id: "frozen",
    label: "Frozen",
    phrase: "watching Frozen",
    minutes: 102,
    kind: "movie",
    fame: 3,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Frozen_(2013_film)" },
  },
  {
    id: "barbie",
    label: "Barbie",
    phrase: "watching Barbie",
    minutes: 114,
    kind: "movie",
    fame: 3,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Barbie_(film)" },
  },
  {
    id: "inception",
    label: "Inception",
    phrase: "watching Inception",
    minutes: 148,
    kind: "movie",
    fame: 2,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Inception" },
  },
  {
    id: "hamilton",
    label: "Hamilton (2020 film)",
    phrase: "watching Hamilton",
    minutes: 160,
    kind: "movie",
    fame: 2,
    source: {
      name: "Wikipedia, via Wikiwand",
      url: "https://wikiwand.com/en/Hamilton_(2020_film)",
    },
  },
  {
    id: "interstellar",
    label: "Interstellar",
    phrase: "watching Interstellar",
    minutes: 169,
    kind: "movie",
    fame: 2,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Interstellar_(film)" },
  },
  {
    id: "eras-tour",
    label: "Taylor Swift: The Eras Tour (film)",
    phrase: "watching the Eras Tour film",
    minutes: 169,
    kind: "movie",
    fame: 2,
    source: {
      name: "Wikipedia, via Wikiwand",
      url: "https://wikiwand.com/en/Taylor_Swift:_The_Eras_Tour",
    },
  },
  {
    id: "endgame",
    label: "Avengers: Endgame",
    phrase: "watching Avengers: Endgame",
    minutes: 181,
    kind: "movie",
    fame: 3,
    source: {
      name: "Guinness World Records",
      url: "https://www.guinnessworldrecords.com/world-records/454622-longest-running-time-for-a-superhero-movie",
    },
  },
  {
    id: "lotr-extended",
    label: "The Lord of the Rings, all three extended editions",
    phrase: "watching all three extended Lord of the Rings films",
    minutes: 726,
    kind: "marathon",
    fame: 3,
    source: {
      name: "/Film",
      url: "https://www.slashfilm.com/1758709/lord-of-the-rings-trilogy-runtimes-theatrical-extended-editions",
    },
  },
  {
    id: "harry-potter-films",
    label: "All eight Harry Potter films",
    phrase: "watching all eight Harry Potter films",
    minutes: 1179,
    kind: "marathon",
    fame: 3,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Harry_Potter_films" },
  },
  {
    id: "breaking-bad",
    label: "Breaking Bad, every episode",
    phrase: "watching every episode of Breaking Bad",
    minutes: 3600,
    kind: "binge",
    fame: 2,
    approx: true,
    source: {
      name: "NME",
      url: "https://www.nme.com/news/tv/how-long-would-it-take-to-watch-all-of-breaking-bad-3352052",
    },
  },
  {
    id: "friends",
    label: "Friends, all 236 episodes",
    phrase: "watching every episode of Friends",
    minutes: 4720,
    kind: "binge",
    fame: 3,
    approx: true,
    source: {
      name: "Sportskeeda",
      url: "https://www.sportskeeda.com/pop-culture/how-to-watch-the-friends-tv-show-on-netflix-in-a-week",
    },
  },
  {
    id: "abbey-road",
    label: "Abbey Road (album)",
    phrase: "listening to Abbey Road",
    minutes: 47 + 3 / 60,
    kind: "album",
    fame: 2,
    source: { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/Abbey_Road" },
  },
  {
    id: "thriller",
    label: "Thriller (album)",
    phrase: "listening to Thriller",
    minutes: 42 + 16 / 60,
    kind: "album",
    fame: 3,
    source: { name: "Wikipedia, via Wikiwand", url: "https://wikiwand.com/en/Thriller_(album)" },
  },
  {
    id: "iss-orbit",
    label: "One trip around Earth on the ISS",
    phrase: "riding the space station around Earth",
    minutes: 90,
    kind: "space",
    fame: 2,
    approx: true,
    source: {
      name: "NASA",
      url: "https://www.nasa.gov/international-space-station/space-station-facts-and-figures/",
    },
  },
  {
    id: "apollo-11",
    label: "Apollo 11, launch to splashdown",
    phrase: "flying Apollo 11 to the Moon and back",
    minutes: (8 * 24 + 3) * 60 + 18,
    kind: "space",
    fame: 3,
    source: {
      name: "NASA",
      url: "https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11ov.html",
    },
  },
];

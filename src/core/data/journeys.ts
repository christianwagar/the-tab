/**
 * Famous walks the hours card can measure your year against, plus one flight.
 * The card turns hours into miles at `walkingMph` (see assumptions.ts), then
 * draws the journey your hours fill best.
 *
 * Every distance here was read from the source listed next to it on Nov 30, 2026.
 * City pairs are straight lines ("as the crow flies"), so the card says so.
 * To add one, give it a length from a page you read, short map labels, and the
 * phrases that finish "That's like ___." and "Or ___ 3 times."
 *
 * Map points: big cities use Natural Earth's populated places (public domain).
 * Small trail towns are approximate positions, good enough for a phone-sized map.
 * The drawn line joins towns along the route. It is not the exact footpath.
 * After adding a journey, add its frame to scripts/build-geo.py and run it.
 */
export type JourneyKind = "trail" | "straight" | "road";

export interface JourneyStop {
  miles: number;
  place: string;
}

export interface Journey {
  id: string;
  /** Name for Dig deeper, e.g. "Pennine Way". */
  label: string;
  /** Short map labels for the two ends. */
  from: string;
  to: string;
  /** Finishes "That's like ___." when the walk is done. */
  done: string;
  /** Finishes "That's like ___." when the walk is part way. */
  toward: string;
  /** Finishes "Or ___ 3 times." for the extra comparison line. */
  again: string;
  miles: number;
  kind: JourneyKind;
  /** Places along the way, for "You would be around ___." */
  stops?: JourneyStop[];
  /** The route as [latitude, longitude] points through towns along it, start to end. */
  path: [number, number][];
  /** Places to name on the map, so the route has context. */
  near?: { name: string; lat: number; lon: number }[];
  approx?: boolean;
  /** Missing only for the original New York to Miami walk, which is our own road estimate. */
  source?: { name: string; url: string };
}

export const journeys: Journey[] = [
  {
    id: "ebc",
    label: "Everest Base Camp trek",
    from: "Lukla",
    to: "Back to Lukla",
    done: "trekking to Everest Base Camp and back",
    toward: "setting out from Lukla for Everest Base Camp",
    again: "the Everest Base Camp trek",
    miles: 80,
    kind: "trail",
    path: [
      [27.687, 86.731],
      [27.74, 86.713],
      [27.805, 86.713],
      [27.836, 86.764],
      [27.893, 86.831],
      [27.948, 86.81],
      [27.98, 86.829],
      [28.007, 86.859],
      [27.98, 86.829],
      [27.948, 86.81],
      [27.893, 86.831],
      [27.836, 86.764],
      [27.805, 86.713],
      [27.74, 86.713],
      [27.687, 86.731],
    ],
    near: [
      { name: "Everest", lat: 27.988, lon: 86.925 },
      { name: "Namche Bazaar", lat: 27.805, lon: 86.713 },
    ],
    approx: true,
    source: {
      name: "Excellent Trek",
      url: "https://excellenttrek.com/lukla-to-everest-base-camp-trek-distance/",
    },
  },
  {
    id: "west-highland-way",
    label: "West Highland Way",
    from: "Milngavie",
    to: "Fort William",
    done: "walking the West Highland Way",
    toward: "walking the West Highland Way",
    again: "the West Highland Way",
    miles: 96,
    kind: "trail",
    path: [
      [55.942, -4.314],
      [56.065, -4.453],
      [56.153, -4.643],
      [56.33, -4.722],
      [56.435, -4.712],
      [56.646, -4.843],
      [56.713, -4.966],
      [56.816, -5.112],
    ],
    near: [
      { name: "Glasgow", lat: 55.876, lon: -4.253 },
      { name: "Edinburgh", lat: 55.948, lon: -3.219 },
    ],
    source: { name: "westhighlandway.org", url: "https://www.westhighlandway.org/the-route/" },
  },
  {
    id: "london-manchester",
    label: "London to Manchester",
    from: "London",
    to: "Manchester",
    done: "walking from London to Manchester in a straight line",
    toward: "walking from London toward Manchester",
    again: "London to Manchester",
    miles: 163,
    kind: "straight",
    path: [
      [51.502, -0.119],
      [53.502, -2.25],
    ],
    near: [{ name: "Birmingham", lat: 52.477, lon: -1.922 }],
    source: {
      name: "Distance Calculator",
      url: "https://distancecalculator.himmera.com/distance-london-manchester-3966.html",
    },
  },
  {
    id: "pennine-way",
    label: "Pennine Way",
    from: "Edale",
    to: "Kirk Yetholm",
    done: "walking the whole Pennine Way",
    toward: "walking the Pennine Way",
    again: "the Pennine Way",
    miles: 268,
    kind: "trail",
    path: [
      [53.367, -1.816],
      [53.742, -2.012],
      [54.061, -2.152],
      [54.149, -2.293],
      [54.304, -2.197],
      [54.625, -2.081],
      [54.626, -2.487],
      [54.811, -2.439],
      [55.144, -2.255],
      [55.316, -2.335],
      [55.547, -2.272],
    ],
    near: [
      { name: "Leeds", lat: 53.832, lon: -1.582 },
      { name: "Newcastle", lat: 55.002, lon: -1.602 },
    ],
    source: {
      name: "GOV.UK",
      url: "https://www.gov.uk/government/publications/visit-a-national-trail-in-england/pennine-way-national-trail",
    },
  },
  {
    id: "kyoto-nagasaki",
    label: "Kyoto to Nagasaki",
    from: "Kyoto",
    to: "Nagasaki",
    done: "walking from Kyoto to Nagasaki in a straight line",
    toward: "walking from Kyoto toward Nagasaki",
    again: "Kyoto to Nagasaki",
    miles: 372,
    kind: "straight",
    path: [
      [35.032, 135.748],
      [32.765, 129.885],
    ],
    near: [
      { name: "Hiroshima", lat: 34.39, lon: 132.441 },
      { name: "Fukuoka", lat: 33.597, lon: 130.408 },
    ],
    source: { name: "distancebetween2", url: "https://distancebetween2.com/kyoto/nagasaki" },
  },
  {
    id: "camino-frances",
    label: "Camino Francés",
    from: "Saint-Jean",
    to: "Santiago",
    done: "walking the Camino de Santiago",
    toward: "walking the Camino de Santiago",
    again: "the Camino de Santiago",
    miles: 480,
    kind: "trail",
    path: [
      [43.163, -1.236],
      [43.009, -1.32],
      [42.82, -1.65],
      [42.47, -2.43],
      [42.35, -3.68],
      [42.58, -5.57],
      [42.459, -6.056],
      [42.546, -6.598],
      [42.781, -7.414],
      [42.883, -8.541],
    ],
    near: [
      { name: "Burgos", lat: 42.35, lon: -3.68 },
      { name: "León", lat: 42.58, lon: -5.57 },
    ],
    approx: true,
    source: {
      name: "CaminoWays",
      url: "https://caminoways.com/how-far-is-the-camino-from-st-jean-to-santiago",
    },
  },
  {
    id: "new-york-miami",
    label: "New York to Miami",
    from: "New York",
    to: "Miami",
    done: "walking from New York to Miami",
    toward: "walking from New York toward Miami",
    again: "New York to Miami",
    miles: 1280,
    kind: "road",
    path: [
      [40.752, -73.982],
      [40.002, -75.172],
      [39.302, -76.622],
      [38.901, -77.011],
      [37.552, -77.452],
      [35.819, -78.645],
      [35.063, -78.884],
      [34.04, -80.9],
      [32.021, -81.11],
      [30.332, -81.672],
      [26.745, -80.124],
      [25.79, -80.226],
    ],
    near: [
      { name: "Washington", lat: 38.901, lon: -77.011 },
      { name: "Savannah", lat: 32.021, lon: -81.11 },
    ],
    approx: true,
    stops: [
      { miles: 0, place: "New York" },
      { miles: 95, place: "Philadelphia" },
      { miles: 190, place: "Baltimore" },
      { miles: 225, place: "Washington, D.C." },
      { miles: 340, place: "Richmond, Virginia" },
      { miles: 450, place: "Raleigh, North Carolina" },
      { miles: 530, place: "Fayetteville, North Carolina" },
      { miles: 640, place: "Columbia, South Carolina" },
      { miles: 790, place: "Savannah, Georgia" },
      { miles: 980, place: "Jacksonville, Florida" },
      { miles: 1150, place: "West Palm Beach, Florida" },
      { miles: 1280, place: "Miami" },
    ],
  },
  {
    id: "appalachian-trail",
    label: "Appalachian Trail",
    from: "Springer Mtn",
    to: "Katahdin",
    done: "hiking the whole Appalachian Trail",
    toward: "hiking the Appalachian Trail",
    again: "the Appalachian Trail",
    miles: 2197.9,
    kind: "trail",
    path: [
      [34.627, -84.194],
      [35.611, -83.425],
      [36.634, -81.788],
      [37.41, -79.91],
      [39.325, -77.73],
      [40.977, -75.142],
      [41.725, -73.477],
      [43.702, -72.29],
      [44.27, -71.303],
      [45.904, -68.921],
    ],
    near: [
      { name: "Atlanta", lat: 33.832, lon: -84.402 },
      { name: "New York", lat: 40.752, lon: -73.982 },
      { name: "Boston", lat: 42.332, lon: -71.072 },
    ],
    source: {
      name: "Appalachian Trail Conservancy",
      url: "https://appalachiantrail.org/news-stories/2026-official-mileage/",
    },
  },
];

/** One flight for scale. The source models a nonstop great-circle flight, so it is "about". */
export const flight = {
  label: "New York to LA flight",
  again: "flights from New York to LA",
  hours: 6 + 10 / 60,
  source: { name: "AeroCorner", url: "https://aerocorner.com/airports/flight-time/jfk&lax/" },
};

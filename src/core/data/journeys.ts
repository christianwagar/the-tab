/**
 * Famous walks the hours card can measure your year against, plus one flight.
 * The card turns hours into miles at `walkingMph` (see assumptions.ts), then
 * draws the journey your hours fill best.
 *
 * Every distance here was read from the source listed next to it on Nov 30, 2026.
 * City pairs are straight lines ("as the crow flies"), so the card says so.
 * To add one, give it a length from a page you read, short map labels, and the
 * phrases that finish "That's like ___." and "Or ___ 3 times."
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

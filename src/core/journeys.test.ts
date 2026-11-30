import { describe, expect, it } from "vitest";
import { assumptions } from "./assumptions";
import { flight, journeys, type Journey } from "./data/journeys";
import { pickJourney, walkFromHours } from "./metrics/activity";

const short: Journey = {
  id: "short",
  label: "Short Path",
  from: "Start",
  to: "End",
  done: "walking the Short Path",
  toward: "walking the Short Path",
  again: "the Short Path",
  miles: 30,
  kind: "trail",
  path: [
    [0, 0],
    [1, 1],
  ],
  source: { name: "Made-up source", url: "https://example.com/short" },
};
const long: Journey = {
  ...short,
  id: "long",
  label: "Long Path",
  again: "the Long Path",
  miles: 300,
};
const line: Journey = {
  ...short,
  id: "line",
  label: "A to B",
  from: "A",
  to: "B",
  done: "walking from A to B in a straight line",
  toward: "walking from A toward B",
  again: "A to B",
  miles: 120,
  kind: "straight",
};
const list = [short, line, long];

describe("journeys", () => {
  it("lists every journey with a length, and a source unless it is our own estimate", () => {
    for (const journey of journeys) {
      expect(journey.miles).toBeGreaterThan(0);
      if (journey.id !== "new-york-miami") expect(journey.source?.url).toMatch(/^https:\/\//);
    }
    expect(flight.hours).toBeGreaterThan(5);
  });

  it("picks the journey closest to the miles walked", () => {
    expect(pickJourney(110, list).id).toBe("line");
    expect(pickJourney(290, list).id).toBe("long");
    expect(pickJourney(5, list).id).toBe("short");
  });

  it("names the route and a percentage when part way along a route without stops", () => {
    const walk = walkFromHours(30, assumptions, list); // 90 miles, 75% of A to B
    expect(walk.from).toBe("A");
    expect(walk.straight).toBe(true);
    expect(walk.sentence).toBe("That's like walking from A toward B.");
    expect(walk.pin).toBe("You would be 75% of the way, 90 of 120 miles.");
  });

  it("says finished, with miles to spare, when the walk overshoots", () => {
    const walk = walkFromHours(110, assumptions, list); // 330 miles on the Long Path
    expect(walk.journey).toBe("Long Path");
    expect(walk.beyond).toBe(true);
    expect(walk.pin).toBe("You would have finished, with about 30 miles to spare.");
    expect(walk.also).toBe("Or A to B twice, or 17 flights from New York to LA.");
  });

  it("leaves the extra line out when nothing fits twice", () => {
    expect(walkFromHours(3, assumptions, list).also).toBeNull();
  });

  it("uses the real list for the example year", () => {
    const walk = walkFromHours(212, assumptions);
    expect(walk.journey).toBe("Camino Francés");
    expect(walk.also).toContain("flights from New York to LA");
  });
});

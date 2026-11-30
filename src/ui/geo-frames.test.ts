import { describe, expect, it } from "vitest";
import { journeys } from "../core/data/journeys";
import { geoFrames } from "./geo-frames";

describe("map frames", () => {
  it("gives every journey a map frame that holds its whole route", () => {
    for (const journey of journeys) {
      const frame = geoFrames[journey.id];
      expect(frame, journey.id).toBeDefined();
      if (!frame) continue;
      const [west, south, east, north] = frame.box;
      for (const [lat, lon] of journey.path) {
        expect(lon).toBeGreaterThan(west);
        expect(lon).toBeLessThan(east);
        expect(lat).toBeGreaterThan(south);
        expect(lat).toBeLessThan(north);
      }
      expect(frame.land.length).toBeGreaterThan(0);
    }
  });
});

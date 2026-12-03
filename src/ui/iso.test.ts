import { describe, expect, it } from "vitest";
import { exampleReport } from "../core/example";
import { isoMonths } from "./iso";

describe("isoMonths", () => {
  it("keeps every face inside the box", () => {
    const faces = isoMonths(exampleReport().monthlyHours, 300, 140);
    expect(faces).toHaveLength(36);
    for (const face of faces) {
      for (const [x, y] of face.points) {
        expect(x).toBeGreaterThanOrEqual(-0.01);
        expect(x).toBeLessThanOrEqual(300.01);
        expect(y).toBeGreaterThanOrEqual(-0.01);
        expect(y).toBeLessThanOrEqual(140.01);
      }
    }
  });
});

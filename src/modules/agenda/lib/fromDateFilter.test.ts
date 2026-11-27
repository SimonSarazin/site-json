import { describe, it, expect } from "vitest";
import { resolveUpcomingFrom } from "./fromDateFilter";

describe("resolveUpcomingFrom", () => {
  const now = new Date("2026-12-10T12:00:00");

  it("retombe sur now si fromDate est vide", () => {
    expect(resolveUpcomingFrom(now, "")).toEqual(now);
  });

  it("retombe sur now si fromDate est invalide", () => {
    expect(resolveUpcomingFrom(now, "pas-une-date")).toEqual(now);
  });

  it("retombe sur now si fromDate est dans le passé (ne ressuscite pas des événements clos)", () => {
    expect(resolveUpcomingFrom(now, "2026-01-01")).toEqual(now);
  });

  it("retombe sur now si fromDate EST aujourd'hui (égal, pas strictement après)", () => {
    expect(resolveUpcomingFrom(now, "2026-12-10")).toEqual(now);
  });

  it("utilise fromDate quand elle est dans le futur", () => {
    const result = resolveUpcomingFrom(now, "2026-12-25");
    expect(result.toISOString()).toBe(new Date("2026-12-25T00:00:00").toISOString());
  });
});

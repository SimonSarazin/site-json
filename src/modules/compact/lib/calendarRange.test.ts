import { describe, expect, it } from "vitest";
import { dayIndexOf, moveToDay, periodBounds, periodDays, shiftPeriod, startOfWeek } from "./calendarRange";

const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);
const s = (date: Date) => Math.floor(date.getTime() / 1000);

describe("startOfWeek / periodDays", () => {
  it("commence la semaine le lundi", () => {
    expect(startOfWeek(d(2026, 10, 28, 15))).toEqual(d(2026, 10, 26)); // mercredi → lundi
    expect(startOfWeek(d(2026, 11, 1))).toEqual(d(2026, 10, 26)); // dimanche → lundi précédent
  });

  it("donne un jour, sept jours, ou des semaines entières pour un mois", () => {
    expect(periodDays("day", d(2026, 10, 27, 9))).toEqual([d(2026, 10, 27)]);
    const week = periodDays("week", d(2026, 10, 27));
    expect(week).toHaveLength(7);
    expect(week[6]).toEqual(d(2026, 11, 1));
    const month = periodDays("month", d(2026, 10, 15));
    expect(month[0]).toEqual(d(2026, 9, 28)); // octobre 2026 commence un jeudi
    expect(month.length % 7).toBe(0);
    expect(month[month.length - 1]).toEqual(d(2026, 11, 1));
  });
});

describe("periodBounds", () => {
  it("couvre la période jusqu'à la dernière seconde du dernier jour", () => {
    expect(periodBounds("week", d(2026, 10, 27))).toEqual({ from: s(d(2026, 10, 26)), to: s(d(2026, 11, 2)) - 1 });
  });
});

describe("shiftPeriod", () => {
  it("avance d'un jour, d'une semaine, ou d'un mois en gardant le jour possible", () => {
    expect(shiftPeriod("day", d(2026, 10, 31), 1)).toEqual(d(2026, 11, 1));
    expect(shiftPeriod("week", d(2026, 10, 27), -1)).toEqual(d(2026, 10, 20));
    expect(shiftPeriod("month", d(2026, 1, 31), 1)).toEqual(d(2026, 2, 28));
  });
});

describe("dayIndexOf / moveToDay", () => {
  const week = periodDays("week", d(2026, 10, 27));
  it("trouve le jour d'un créneau, -1 hors période", () => {
    expect(dayIndexOf(s(d(2026, 10, 28, 9)), week)).toBe(2);
    expect(dayIndexOf(s(d(2026, 11, 2, 9)), week)).toBe(-1);
  });
  it("ignore l'heure du jour passé (« Ma journée » passe la date avec l'heure courante)", () => {
    expect(dayIndexOf(s(d(2026, 10, 27, 9)), [d(2026, 10, 27, 15, 42)])).toBe(0);
  });
  it("garde l'heure et la durée en changeant de jour", () => {
    const slot = { startAt: s(d(2026, 10, 27, 9, 30)), endAt: s(d(2026, 10, 27, 11)) };
    expect(moveToDay(slot, d(2026, 10, 30))).toEqual({ startAt: s(d(2026, 10, 30, 9, 30)), endAt: s(d(2026, 10, 30, 11)) });
  });
});

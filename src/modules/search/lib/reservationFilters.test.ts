import { describe, it, expect } from "vitest";
import type { Reservation, ReservationSlot } from "./reservations";
import { ReservationFiltersSchema } from "../schema";
import {
  countedReservations,
  effectiveValues,
  reservationFilterClause,
  reservationFilterOptions,
  reservationOptionLabel,
  requestedValues,
  resourceLabel,
  valuesFromParam,
} from "./reservationFilters";
import { EXCLUDE_TYPE, INCLUDE_TYPE } from "./searchByFieldsToQuery";

const TODAY = "2026-11-23";
const slot = (day: ReservationSlot["day"], start = 18, end = 20): ReservationSlot => ({
  day,
  start: `${start}:00`,
  end: `${end}:00`,
  startMinutes: start * 60,
  endMinutes: end * 60,
});
const resa = (
  id: string,
  userId: string | undefined,
  resources: Array<[string, string]>,
  activity: string,
  slots: ReservationSlot[],
  period: [string, string] = ["2026-08-17", "2027-07-02"],
): Reservation => ({
  id,
  resources: resources.map(([rid, name]) => ({ id: rid, name })),
  resourceIds: resources.map(([rid]) => rid),
  user: "",
  userId,
  activity,
  periodStart: period[0],
  periodEnd: period[1],
  slots,
});

// Trois clubs : A (danse le lundi au gymnase, karaté le jeudi à la salle), B (karaté | judo le mercredi au
// gymnase), C (une saison terminée seulement). Plus une réservation sans organisation et une de durée nulle.
const reservations = [
  resa("r1", "A", [["gym", "Gymnase"]], "DANSE", [slot("monday")]),
  resa("r2", "A", [["salle", "Salle de danse"]], "KARATE", [slot("thursday")]),
  resa("r3", "B", [["gym", "Gymnase"]], " KARATE | JUDO ", [slot("wednesday")]),
  resa("r4", "C", [["gym", "Gymnase"]], "FOOTBALL", [slot("friday")], ["2025-08-18", "2026-07-03"]),
  resa("r5", undefined, [["gym", "Gymnase"]], "BOXE", [slot("tuesday")]),
  resa("r6", "D", [["gym", "Gymnase"]], "TENNIS", [slot("saturday", 9, 9)]),
];

describe("countedReservations — les réservations qui comptent", () => {
  it("rattachées à une organisation, avec un créneau en cours ou à venir de durée positive", () => {
    expect(countedReservations(reservations, TODAY, null).map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
  });

  it("réduites aux équipements du périmètre ; sans équipement restant, la réservation disparaît", () => {
    const counted = countedReservations(reservations, TODAY, ["gym"]);
    expect(counted.map((r) => r.id)).toEqual(["r1", "r3"]);
    expect(counted.every((r) => r.resourceIds.every((id) => id === "gym"))).toBe(true);
  });
});

describe("reservationFilterOptions — options lues dans les données", () => {
  const counted = countedReservations(reservations, TODAY, null);

  it("activités : valeurs accumulées séparées, sans doublon, par ordre alphabétique ; la valeur est la clé", () => {
    expect(reservationFilterOptions(counted, "activity", () => undefined)).toEqual([
      { value: "danse", label: "DANSE" },
      { value: "judo", label: "JUDO" },
      { value: "karate", label: "KARATE" },
    ]);
  });

  it("activités : casse et accents ignorés — une option, la graphie la plus fréquente, un filtre qui les retient toutes", () => {
    const variantes = countedReservations(
      [
        resa("v1", "E", [["gym", "Gymnase"]], "Football", [slot("monday")]),
        resa("v2", "F", [["gym", "Gymnase"]], "Football", [slot("tuesday")]),
        resa("v3", "G", [["gym", "Gymnase"]], "football | Pétanque", [slot("friday")]),
        resa("v4", "H", [["gym", "Gymnase"]], "PETANQUE", [slot("friday")]),
      ],
      TODAY,
      null,
    );
    // « Football » ×2 l'emporte sur « football » ×1 ; à égalité, « PETANQUE » passe avant « Pétanque ».
    expect(reservationFilterOptions(variantes, "activity", () => undefined)).toEqual([
      { value: "football", label: "Football" },
      { value: "petanque", label: "PETANQUE" },
    ]);
    expect(reservationFilterClause(variantes, "activity", ["football"])).toEqual({ type: INCLUDE_TYPE, ids: ["E", "F", "G"] });
    expect(reservationFilterClause(variantes, "activity", ["Pétanque"])).toEqual({ type: INCLUDE_TYPE, ids: ["G", "H"] });
  });

  it("équipements : libellé fourni, sinon le nom du finder", () => {
    const labels = new Map([["gym", "Gymnase · Lycée Vue Belle"]]);
    expect(reservationFilterOptions(counted, "resource", (id) => labels.get(id))).toEqual([
      { value: "gym", label: "Gymnase · Lycée Vue Belle" },
      { value: "salle", label: "Salle de danse" },
    ]);
  });

  it("jours : ceux des créneaux comptés, dans l'ordre de la semaine", () => {
    const options = reservationFilterOptions(counted, "day", (d) => d.toUpperCase());
    expect(options.map((o) => o.value)).toEqual(["monday", "wednesday", "thursday"]);
    expect(options[0].label).toBe("MONDAY");
  });
});

describe("reservationFilterClause — organisations retenues", () => {
  const counted = countedReservations(reservations, TODAY, null);

  it("activité, équipement, jour : une valeur ou une autre (OU)", () => {
    expect(reservationFilterClause(counted, "activity", ["KARATE"])).toEqual({ type: INCLUDE_TYPE, ids: ["A", "B"] });
    expect(reservationFilterClause(counted, "activity", ["DANSE", "JUDO"])).toEqual({ type: INCLUDE_TYPE, ids: ["A", "B"] });
    expect(reservationFilterClause(counted, "resource", ["salle"])).toEqual({ type: INCLUDE_TYPE, ids: ["A"] });
    expect(reservationFilterClause(counted, "day", ["wednesday"])).toEqual({ type: INCLUDE_TYPE, ids: ["B"] });
  });

  it("une saison terminée ne compte pas : aucune organisation, pas « toutes »", () => {
    expect(reservationFilterClause(counted, "activity", ["FOOTBALL"])).toEqual({ type: INCLUDE_TYPE, ids: [] });
  });

  it("créneaux : « avec » garde, « sans » exclut ; les deux, ou rien, ne filtrent pas", () => {
    expect(reservationFilterClause(counted, "planned", ["avec"])).toEqual({ type: INCLUDE_TYPE, ids: ["A", "B"] });
    expect(reservationFilterClause(counted, "planned", ["sans"])).toEqual({ type: EXCLUDE_TYPE, ids: ["A", "B"] });
    expect(reservationFilterClause(counted, "planned", ["avec", "sans"])).toBeNull();
    expect(reservationFilterClause(counted, "activity", [])).toBeNull();
  });
});

describe("reservationOptionLabel / resourceLabel — libellés affichés", () => {
  const t = (key: string) => `«${key}»`;

  it("jours et créneaux traduits, le reste tel que dans les données", () => {
    expect(reservationOptionLabel("day", { value: "monday", label: "monday" }, t)).toBe("«days.monday»");
    expect(reservationOptionLabel("planned", { value: "sans", label: "sans" }, t)).toBe("«ReservationFilters.sans»");
    expect(reservationOptionLabel("activity", { value: "DANSE", label: "DANSE" }, t)).toBe("DANSE");
  });

  it("équipement : nom puis établissement, sauf s'il le répète ou manque", () => {
    expect(resourceLabel("Gymnase", "Lycée Vue Belle")).toBe("Gymnase · Lycée Vue Belle");
    expect(resourceLabel("GYMNASE", " gymnase ")).toBe("GYMNASE");
    expect(resourceLabel("Plateau", undefined)).toBe("Plateau");
    expect(resourceLabel(undefined, "Collège X")).toBe("Collège X");
    expect(resourceLabel(" ", "")).toBeUndefined();
  });
});

describe("effectiveValues / séparateurs / ids — valeurs qui filtrent", () => {
  it("« Créneaux » : les seules valeurs connues, aucune quand « avec » et « sans » sont cochés ensemble", () => {
    expect(effectiveValues("planned", ["avec"])).toEqual(["avec"]);
    expect(effectiveValues("planned", ["avec", "sans"])).toEqual([]);
    expect(effectiveValues("planned", ["foo"])).toEqual([]);
    expect(effectiveValues("activity", ["DANSE", "KARATE"])).toEqual(["DANSE", "KARATE"]);
  });

  it("une activité saisie avec une virgule donne deux options : aucune valeur ne contient le séparateur de l'URL", () => {
    const counted = countedReservations([resa("r9", "E", [["gym", "Gymnase"]], "GYM, STEP", [slot("monday")])], TODAY, null);
    expect(reservationFilterOptions(counted, "activity", () => undefined).map((o) => o.label)).toEqual(["GYM", "STEP"]);
  });

  it("schéma : deux filtres au même id sont refusés", () => {
    const base = { reservations: { form: "f", step: "e", fields: { finder: "F", user: "U", activity: "A", slots: "S" } } };
    const filtre = { id: "jour", label: { fr: "Jour" }, by: "day" as const };
    expect(ReservationFiltersSchema.safeParse({ ...base, filters: [filtre] }).success).toBe(true);
    expect(ReservationFiltersSchema.safeParse({ ...base, filters: [filtre, { ...filtre, by: "planned" }] }).success).toBe(false);
  });
});

describe("valuesFromParam — lecture de l'URL", () => {
  it("valeurs sans doublon ni vide, triées : la même écriture pour le choix et l'entrée publiée", () => {
    expect(valuesFromParam("KARATE, DANSE,,KARATE")).toEqual(["DANSE", "KARATE"]);
    expect(valuesFromParam(null)).toEqual([]);
  });

  it("valeurs demandées : une activité ramenée à sa clé, les autres telles quelles", () => {
    expect(requestedValues("activity", "FOOTBALL,Football, Pétanque")).toEqual(["football", "petanque"]);
    expect(requestedValues("day", "monday,friday")).toEqual(["friday", "monday"]);
    expect(requestedValues("planned", "sans,avec")).toEqual(["avec", "sans"]);
  });
});

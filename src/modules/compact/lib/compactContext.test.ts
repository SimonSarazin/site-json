import { describe, expect, it } from "vitest";
import { compactContextType, isCompactContextType, writeContext } from "./compactContext";

describe("compactContext", () => {
  it("n'accepte que les organisations et les projets", () => {
    expect(isCompactContextType("organizations")).toBe(true);
    expect(isCompactContextType("projects")).toBe(true);
    expect(isCompactContextType("citoyens")).toBe(false);
    expect(isCompactContextType(undefined)).toBe(false);
  });

  it("compactContextType rend le type, ou lève hors des types acceptés", () => {
    expect(compactContextType("projects")).toBe("projects");
    expect(() => compactContextType("events")).toThrow("events");
    expect(() => compactContextType(undefined)).toThrow("aucun");
  });
});

describe("writeContext", () => {
  const site = { contextId: "o1", contextType: "organizations" };

  it("une action de projet ou d'organisation s'écrit dans le contexte du site", () => {
    expect(writeContext("projects", site, "u1")).toEqual({ contextId: "o1", contextType: "organizations" });
    expect(writeContext(undefined, site, "u1")).toEqual({ contextId: "o1", contextType: "organizations" });
  });

  it("une action personnelle s'écrit dans le contexte personnel, quel que soit le site", () => {
    expect(writeContext("citoyens", site, "u1")).toEqual({ contextId: "u1", contextType: "citoyens" });
  });

  it("refuse sans utilisateur (personnelle) ou sans contexte (site)", () => {
    expect(() => writeContext("citoyens", site, undefined)).toThrow();
    expect(() => writeContext("projects", {}, "u1")).toThrow();
  });
});

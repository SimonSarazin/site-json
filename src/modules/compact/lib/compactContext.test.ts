import { describe, expect, it } from "vitest";
import { compactContextType, isCompactContextType } from "./compactContext";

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

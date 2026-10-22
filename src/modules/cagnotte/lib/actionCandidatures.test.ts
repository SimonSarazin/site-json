import { describe, expect, it } from "vitest";
import { candidatureState } from "./actionCandidatures";

describe("candidatureState", () => {
  it("fermé dès que l'action est terminée, maximum ou pas", () => {
    expect(candidatureState("done", 0, null)).toBe("closed");
    expect(candidatureState("done", 3, 3)).toBe("closed");
  });

  it("complet quand le maximum est atteint, ouvert sinon ou sans maximum", () => {
    expect(candidatureState("todo", 3, 3)).toBe("full");
    expect(candidatureState("todo", 2, 3)).toBe("open");
    expect(candidatureState("todo", 9, null)).toBe("open");
  });
});

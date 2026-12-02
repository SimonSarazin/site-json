import { describe, expect, it } from "vitest";
import { contributorsFromPerson } from "./actionEditor";

describe("contributorsFromPerson", () => {
  it("la personne filtrée est proposée en contributeur, par son username", () => {
    expect(contributorsFromPerson({ id: "u2", name: "Mona", image: null, username: "mona" })).toEqual([
      { id: "u2", type: "citoyens", name: "Mona", username: "mona" },
    ]);
  });

  it("sans username (pas de mention possible) ou sans personne : personne n'est proposé", () => {
    expect(contributorsFromPerson({ id: "u2", name: "Mona", image: null, username: null })).toEqual([]);
    expect(contributorsFromPerson(null)).toEqual([]);
  });
});

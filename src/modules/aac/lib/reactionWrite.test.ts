import { describe, it, expect } from "vitest";
import { planReactionWrite } from "./reactionWrite";

const ID = "55f053fbe41d75cd64558518";
const entry = { type: "citoyens" };

describe("planReactionWrite", () => {
  it("écrit la clé du réacteur quand la map existe", () => {
    const data = { links: { contributors: { autre: { type: "citoyens" } } } };
    expect(planReactionWrite(data, "links.contributors", ID, entry)).toEqual({
      path: `links.contributors.${ID}`,
      value: entry,
      prefix: "",
    });
  });

  it("écrit la map entière quand links.contributors est un tableau vide", () => {
    const data = { links: { contributors: [], tls: { org: {} } } };
    expect(planReactionWrite(data, "links.contributors", ID, entry)).toEqual({
      path: "links.contributors",
      value: { [ID]: entry },
      prefix: `${ID}.`,
    });
  });

  it("écrit à links quand links est un tableau vide", () => {
    expect(planReactionWrite({ links: [] }, "links.contributors", ID, entry)).toEqual({
      path: "links",
      value: { contributors: { [ID]: entry } },
      prefix: `contributors.${ID}.`,
    });
  });

  it("donne le préfixe setType de la date quand vote est un tableau vide", () => {
    const love = { status: "love", date: "now" };
    const write = planReactionWrite({ vote: [] }, "vote", ID, love);
    expect(write).toEqual({ path: "vote", value: { [ID]: love }, prefix: `${ID}.` });
    expect(`${write.prefix}date`).toBe(`${ID}.date`);
  });

  it("garde l'écriture pointée quand le chemin est absent", () => {
    expect(planReactionWrite({ links: {} }, "links.contributors", ID, entry)).toEqual({
      path: `links.contributors.${ID}`,
      value: entry,
      prefix: "",
    });
  });

  it("ne remplace pas un tableau non vide", () => {
    const data = { links: { contributors: ["x"] } };
    expect(planReactionWrite(data, "links.contributors", ID, entry)).toEqual({
      path: `links.contributors.${ID}`,
      value: entry,
      prefix: "",
    });
  });
});

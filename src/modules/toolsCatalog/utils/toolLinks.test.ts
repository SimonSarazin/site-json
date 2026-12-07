import { describe, it, expect } from "vitest";

import { toolLinks } from "./toolLinks";

const A = "658071a663f1f114cd75c397";
const B = "6865055dd4b0841b621b014e";
const ANCRE = (id: string) => `https://communs.les-cae.coop/#detail-un-commun.communId.${id}`;
const GABARIT = "/aac/commun/{communId}";

describe("toolLinks", () => {
  it("site ET commun : les deux liens (Loot)", () => {
    expect(toolLinks({ url: "https://loot.org/", urlTool: ANCRE(A), communId: A }, GABARIT)).toEqual({
      site: "https://loot.org/",
      commun: `/aac/commun/${A}`,
    });
  });

  it("commun seul, remonté par le serveur dans `url` : pas de site (Opaga)", () => {
    expect(toolLinks({ url: ANCRE(A), urlTool: ANCRE(A), communId: A }, GABARIT)).toEqual({
      site: "",
      commun: `/aac/commun/${A}`,
    });
  });

  it("deux communs différents : le commun lié fait foi (Peertube)", () => {
    expect(toolLinks({ url: ANCRE(B), urlTool: ANCRE(A), communId: A }, GABARIT)).toEqual({
      site: "",
      commun: `/aac/commun/${A}`,
    });
  });

  it("site seul, même rangé dans `urlTool` : pas de commun (Rustine Libre)", () => {
    expect(toolLinks({ url: "https://rustinelibre.fr", urlTool: "https://rustinelibre.fr", communId: "" }, GABARIT)).toEqual({
      site: "https://rustinelibre.fr",
      commun: "",
    });
  });

  it("sans gabarit : le lien enregistré, avec son schéma", () => {
    const nu = `lescommuns.tiers-lieux.org#detail-un-commun.communId.${A}`;
    expect(toolLinks({ url: "https://loot.org", urlTool: nu, communId: A }).commun).toBe(`https://${nu}`);
    expect(toolLinks({ url: ANCRE(A), urlTool: "", communId: A }).commun).toBe(ANCRE(A));
  });

  it("ni l'un ni l'autre", () => {
    expect(toolLinks({ url: "  ", urlTool: "", communId: "" }, GABARIT)).toEqual({ site: "", commun: "" });
    expect(toolLinks({ communId: "" })).toEqual({ site: "", commun: "" });
  });
});

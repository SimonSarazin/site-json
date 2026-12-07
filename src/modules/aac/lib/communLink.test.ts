import { describe, it, expect } from "vitest";

import { readCommunLink } from "./communLink";

const PATH = "answers.etape.lien";
const lire = (value: unknown, path: string | null = PATH) =>
  readCommunLink({ answers: { etape: { lien: value } } }, path);

describe("readCommunLink", () => {
  it.each([
    ["https://opaga.fr", "https://opaga.fr", "opaga.fr"],
    ["https://www.dokos.io/", "https://www.dokos.io/", "dokos.io"],
    ["  http://movilab.org/wiki  ", "http://movilab.org/wiki", "movilab.org/wiki"],
    ["lescommuns.tiers-lieux.org/#coevent", "https://lescommuns.tiers-lieux.org/#coevent", "lescommuns.tiers-lieux.org/#coevent"],
    ["//exemple.org", "//exemple.org", null],
    ["HTTPS://Exemple.org", "HTTPS://Exemple.org", "Exemple.org"],
  ])("%s", (value, href, label) => {
    expect(lire(value)).toEqual(label === null ? null : { href, label });
  });

  it("décode l'esperluette encodée par le serveur", () => {
    expect(lire("https://play.google.com/store?id=oceco&amp;hl=fr")).toEqual({
      href: "https://play.google.com/store?id=oceco&hl=fr",
      label: "play.google.com/store?id=oceco&hl=fr",
    });
  });

  it.each(["javascript:alert(1)", "mailto:a@b.fr", "data:text/html,x", "aucun", "à venir", "/aac", "#ancre", "https://", "https://localhost", "", "   "])(
    "n'est pas un lien : « %s »",
    (value) => {
      expect(lire(value)).toBeNull();
    }
  );

  it("ignore une valeur qui n'est pas du texte", () => {
    expect(lire(undefined)).toBeNull();
    expect(lire(["https://opaga.fr"])).toBeNull();
  });

  it("sans chemin, ou avec un chemin illisible, ne rend rien", () => {
    expect(lire("https://opaga.fr", null)).toBeNull();
    expect(lire("https://opaga.fr", "answers.lien")).toBeNull();
    expect(readCommunLink(undefined, PATH)).toBeNull();
  });
});

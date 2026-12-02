import { describe, expect, it } from "vitest";
import { isActionVisibleStatus, mergeStatusTags, readVisibleStatus, withoutStatusTags } from "./actionStatus";

describe("readVisibleStatus — lecture legacy getActionStatus", () => {
  it("done prime sur les tags et le suivi", () => {
    expect(readVisibleStatus({ status: "done", tags: ["totest"], tracking: true })).toBe("done");
  });

  it("tag totest avant le suivi", () => {
    expect(readVisibleStatus({ status: "todo", tags: ["ToTest"], tracking: true })).toBe("totest");
  });

  it("tracking avant les tags next / discuter", () => {
    expect(readVisibleStatus({ status: "todo", tags: ["next"], tracking: true })).toBe("tracking");
  });

  it("tags next puis discuter", () => {
    expect(readVisibleStatus({ status: "todo", tags: ["next", "discuter"] })).toBe("next");
    expect(readVisibleStatus({ status: "todo", tags: ["discuter"] })).toBe("discuter");
  });

  it("todo par défaut, y compris sans document", () => {
    expect(readVisibleStatus({ status: "todo", tags: ["front"] })).toBe("todo");
    expect(readVisibleStatus(undefined)).toBe("todo");
  });
});

describe("isActionVisibleStatus", () => {
  it("reconnaît les six statuts de la modale, pas les autres", () => {
    expect(isActionVisibleStatus("tracking")).toBe(true);
    expect(isActionVisibleStatus("closed")).toBe(false);
    expect(isActionVisibleStatus(undefined)).toBe(false);
  });
});

describe("withoutStatusTags", () => {
  it("retire totest, next et discuter quelle que soit la casse, garde les tags libres", () => {
    expect(withoutStatusTags(["front", "ToTest", " next ", "discuter", "api"])).toEqual(["front", "api"]);
  });
});

describe("mergeStatusTags — statut et tags dans la même fiche", () => {
  it("rien de changé : les tags d'origine tels quels, ordre et casse compris", () => {
    expect(mergeStatusTags(["api", "ToTest", "front"], "totest", ["front", "api"], "totest")).toEqual([
      "api",
      "ToTest",
      "front",
    ]);
  });

  it("nouveau statut porté par un tag : les tags libres, puis ce tag", () => {
    expect(mergeStatusTags(["front", "next"], "next", ["front"], "discuter")).toEqual(["front", "discuter"]);
  });

  it("statut sans tag (à faire, suivi, terminé) : le tag de l'ancien statut disparaît", () => {
    expect(mergeStatusTags(["front", "totest"], "totest", ["front"], "done")).toEqual(["front"]);
    expect(mergeStatusTags(["next"], "next", [], "tracking")).toEqual([]);
  });

  it("un tag d'état tapé parmi les tags libres est écarté : seul le statut choisi le pose", () => {
    expect(mergeStatusTags(["front"], "todo", ["front", "totest"], "todo")).toEqual(["front"]);
    expect(mergeStatusTags(["front"], "todo", ["Next"], "discuter")).toEqual(["discuter"]);
  });

  it("tags libres modifiés : le tag du statut reste", () => {
    expect(mergeStatusTags(["front", "totest"], "totest", ["front", "ux"], "totest")).toEqual(["front", "ux", "totest"]);
  });
});

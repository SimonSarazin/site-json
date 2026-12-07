import { describe, it, expect } from "vitest";
import type { ToolCatalogItem, ToolUser } from "@communecter/cocolight-api-client";

import { distinctPlaces, findUsageCatalog, toolsOfCommun } from "./usageCatalog";

const section = (props: Record<string, unknown>, type = "toolsCatalog") => ({ type, props });
const PROPS = { formId: "usage1", step: "etape", finderPath: "answers.etape.finder" };

describe("findUsageCatalog", () => {
  it("rend le périmètre de la section qui porte le formulaire d'usage", () => {
    const pages = [
      { sections: [{ type: "hero", props: {} }, section({ ...PROPS, formId: "autre" })] },
      { sections: [section(PROPS)] },
    ];
    expect(findUsageCatalog(pages, "usage1")).toEqual(PROPS);
  });

  it("rend null sans formulaire, sans section correspondante ou sur une section incomplète", () => {
    expect(findUsageCatalog([{ sections: [section(PROPS)] }], null)).toBeNull();
    expect(findUsageCatalog([{ sections: [section(PROPS, "text")] }], "usage1")).toBeNull();
    expect(findUsageCatalog([{ sections: [section({ ...PROPS, step: "" })] }], "usage1")).toBeNull();
    expect(findUsageCatalog([{}, null], "usage1")).toBeNull();
    expect(findUsageCatalog(undefined, "usage1")).toBeNull();
  });
});

describe("toolsOfCommun", () => {
  const tool = (id: string, communId: string) => ({ id, communId }) as ToolCatalogItem;

  it("ne garde que les outils rattachés au commun, sans égard à la casse", () => {
    const tools = [tool("opaga", "67d00cc8f0ce2514cc1b3ec7"), tool("loot", "658071a663f1f114cd75c397"), tool("zoom", "")];
    expect(toolsOfCommun(tools, "67D00CC8F0CE2514CC1B3EC7").map((t) => t.id)).toEqual(["opaga"]);
  });

  it("un identifiant vide ne ramène pas les outils sans commun", () => {
    expect(toolsOfCommun([tool("zoom", "")], "")).toEqual([]);
  });
});

describe("distinctPlaces", () => {
  const user = (placeId: string, placeName: string) => ({ placeId, placeName }) as ToolUser;

  it("compte un lieu une fois et ignore les saisies sans lieu résolu", () => {
    expect(
      distinctPlaces([user("a", "OPTEOS"), user("a", "OPTEOS"), user("b", " Coopaname "), user("", "")])
    ).toEqual([
      { id: "a", name: "OPTEOS" },
      { id: "b", name: "Coopaname" },
    ]);
  });
});

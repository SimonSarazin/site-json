import { describe, expect, it } from "vitest";
import { BATCH_MAX_ACTIONS, batchToText, parseBatch, stageTags } from "./batchActions";

describe("parseBatch", () => {
  it("lit les actions au ras de la marge et leurs sous-tâches indentées, puces facultatives", () => {
    const text = "- préparer le dossier\n    - relire le budget\n\t* demander les devis\n\nenvoyer aux partenaires\n";
    expect(parseBatch(text)).toEqual({
      items: [
        { name: "préparer le dossier", tasks: ["relire le budget", "demander les devis"] },
        { name: "envoyer aux partenaires", tasks: [] },
      ],
      errors: [],
    });
  });

  it("signale une sous-tâche sans action, une puce vide et le dépassement du plafond", () => {
    expect(parseBatch("  - orpheline\n- \n- ok").errors).toEqual([
      { line: 1, kind: "orphan" },
      { line: 2, kind: "empty" },
    ]);
    const many = Array.from({ length: BATCH_MAX_ACTIONS + 1 }, (_, i) => `a${i}`).join("\n");
    const parsed = parseBatch(many);
    expect(parsed.items).toHaveLength(BATCH_MAX_ACTIONS);
    expect(parsed.errors).toEqual([{ line: BATCH_MAX_ACTIONS + 1, kind: "tooMany" }]);
  });

  it("tronque un intitulé trop long", () => {
    expect(parseBatch("x".repeat(300)).items[0].name).toHaveLength(200);
  });
});

describe("batchToText / stageTags", () => {
  it("réécrit une liste que parseBatch relit à l'identique", () => {
    const items = [{ name: "a", tasks: ["b", "c"] }, { name: "d", tasks: [] }];
    expect(parseBatch(batchToText(items)).items).toEqual(items);
  });
  it("porte next et à discuter en tags, rien pour à faire", () => {
    expect(stageTags("todo")).toEqual([]);
    expect(stageTags("next")).toEqual(["next"]);
  });
});

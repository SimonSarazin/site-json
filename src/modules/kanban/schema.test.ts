import { describe, expect, test } from "vitest";
import { KanbanConfigSchema, KanbanSiteConfigSchema, resolveKanbanConfig } from "./schema";

describe("KanbanConfigSchema", () => {
  test("un bloc vide active les deux kanbans", () => {
    expect(KanbanConfigSchema.parse({})).toEqual({});
  });

  test("`boards` restreint et ordonne", () => {
    expect(KanbanConfigSchema.parse({ boards: ["roles"] })).toEqual({ boards: ["roles"] });
    expect(KanbanConfigSchema.parse({ boards: ["roles", "actions"] })).toEqual({ boards: ["roles", "actions"] });
  });

  test("refuse un type inconnu, une liste vide ou un doublon", () => {
    expect(KanbanConfigSchema.safeParse({ boards: ["projets"] }).success).toBe(false);
    expect(KanbanConfigSchema.safeParse({ boards: [] }).success).toBe(false);
    expect(KanbanConfigSchema.safeParse({ boards: ["actions", "actions"] }).success).toBe(false);
  });
});

describe("config.kanban : opt-in, site par site", () => {
  test("`true`, `{}` ou des réglages : actif ; absent, `null` ou `false` : coupé", () => {
    expect(resolveKanbanConfig(true)).toEqual({});
    expect(resolveKanbanConfig({})).toEqual({});
    expect(resolveKanbanConfig({ boards: ["actions"] })).toEqual({ boards: ["actions"] });
    expect(resolveKanbanConfig(undefined)).toBeNull();
    expect(resolveKanbanConfig(null)).toBeNull();
    expect(resolveKanbanConfig(false)).toBeNull();
  });

  test("le schéma du site accepte un booléen ou des réglages, et valide toujours les réglages", () => {
    expect(KanbanSiteConfigSchema.parse(false)).toBe(false);
    expect(KanbanSiteConfigSchema.parse(true)).toBe(true);
    expect(KanbanSiteConfigSchema.parse({})).toEqual({});
    expect(KanbanSiteConfigSchema.safeParse({ boards: [] }).success).toBe(false);
    expect(KanbanSiteConfigSchema.safeParse("oui").success).toBe(false);
  });
});

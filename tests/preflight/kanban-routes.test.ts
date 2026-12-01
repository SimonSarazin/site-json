import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { KANBAN_HOME_PATH } from "@/modules/kanban/lib/kanbanPaths";

/**
 * Préflight — aucune page de config n'occupe les adresses du module kanban.
 *
 * `buildRoutes.tsx` monte les routes de config AVANT celles des modules : une page `/kanban` (ou
 * `/kanban/actions`…) écrite dans une config masquerait le module sans erreur, et l'entrée « Kanban »
 * du menu du compte y atterrirait. L'invariant ne tenait que par un commentaire daté dans
 * `src/modules/kanban/routes.tsx` ; ce test le vérifie sur les configs déployées (`sites.json`) et la
 * config par défaut, module activé ou non — le jour où un site active `kanban`, l'adresse doit être
 * libre.
 */
const ROOT = path.resolve(__dirname, "../..");
const sites: Array<{ slug: string; config: string }> = JSON.parse(fs.readFileSync(path.join(ROOT, "sites.json"), "utf-8"));
const configs = [...new Set(["config.prod.json", ...sites.map((s) => s.config)])].filter((f) => fs.existsSync(path.join(ROOT, f))).sort();

const sousKanban = (p: string): boolean => {
  const norme = `/${p.replace(/^\/+|\/+$/g, "")}`;
  return norme === KANBAN_HOME_PATH || norme.startsWith(`${KANBAN_HOME_PATH}/`);
};

describe("Preflight — adresses du module kanban libres dans les configs", () => {
  it("le test porte bien sur le préfixe du module", () => {
    expect(sousKanban("/kanban")).toBe(true);
    expect(sousKanban("kanban/actions")).toBe(true);
    expect(sousKanban("/kanbans")).toBe(false);
    expect(sousKanban("/")).toBe(false);
  });

  for (const cf of configs) {
    it(`${cf} : aucune page sous ${KANBAN_HOME_PATH}`, () => {
      const config = JSON.parse(fs.readFileSync(path.join(ROOT, cf), "utf-8")) as { pages?: Array<{ path?: string }> };
      const occupees = (config.pages ?? []).map((p) => p.path ?? "").filter(sousKanban);
      expect(occupees, `page(s) de config qui masqueraient le module kanban : ${occupees.join(", ")}`).toEqual([]);
    });
  }
});

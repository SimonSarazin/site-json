import { z } from "zod";

/** Types de kanban qu'un site peut proposer sur `/kanban` (registre : `components/home/boardTypes.ts`). */
export const KANBAN_BOARD_TYPE_IDS = ["actions", "roles"] as const;
export type KanbanBoardTypeId = (typeof KANBAN_BOARD_TYPE_IDS)[number];

/**
 * Réglages du module kanban AU NIVEAU DU SITE (`config.kanban` quand c'est un objet).
 *
 * `boards` restreint la liste des kanbans proposés sur `/kanban` et fixe leur ordre à l'écran.
 * Zod ne relit pas la config à l'exécution : le code reste défensif (`visibleBoardTypes`).
 */
export const KanbanConfigSchema = z.object({
  boards: z
    .array(z.enum(KANBAN_BOARD_TYPE_IDS))
    .min(1)
    .refine((boards) => new Set(boards).size === boards.length, "un kanban ne figure qu'une fois dans `boards`")
    .optional(),
});
export type KanbanConfig = z.infer<typeof KanbanConfigSchema>;

/**
 * `config.kanban` : le module est OPT-IN, site par site. `true` ou un objet de réglages : actif ;
 * absent ou `false` : coupé (ni routes `/kanban`, ni entrée « Kanban » vers le module — un site sans
 * module peut garder le lien vers la vue actions de la plateforme, cf. `resolveKanbanEntry`).
 */
export const KanbanSiteConfigSchema = z.union([z.boolean(), KanbanConfigSchema]);
export type KanbanSiteConfig = z.infer<typeof KanbanSiteConfigSchema>;

/**
 * Réglages effectifs du module, ou `null` s'il n'est pas activé (clé absente ou `"kanban": false`).
 * L'UNIQUE lecture de `config.kanban` : routes, écran de liste et menu du compte doivent dire la
 * même chose. Pure et testée. Zod ne relit pas la config à l'exécution (gotcha #13 de CLAUDE.md) :
 * c'est ici, pas dans un `.default()`, que l'absence de clé vaut « coupé ».
 */
export function resolveKanbanConfig(value: KanbanSiteConfig | null | undefined): KanbanConfig | null {
  if (value === true) return {};
  return value && typeof value === "object" ? value : null;
}

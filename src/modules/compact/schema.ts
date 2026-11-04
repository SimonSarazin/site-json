import { z } from "zod";
import type { ActionEditorField } from "@/modules/cagnotte/types";

/** Champs de la modale d'action (cf. `ACTION_EDITOR_FIELDS`, cagnotte). */
export const ACTION_EDITOR_FIELD_VALUES = [
  "milestone",
  "dates",
  "status",
  "importance",
  "tags",
  "contributors",
  "max",
  "timeSpent",
  "subtasks",
  "candidatures",
  "captures",
  "comments",
] as const satisfies readonly ActionEditorField[];

/**
 * Section `compactDashboard` : tableau de bord de pilotage de l'entité du site
 * (portage du bloc CMS costum `compactDashboard`). Communauté, projets actifs
 * et actions — en lecture seule, sauf si `actionEditor` active les modales d'action et de
 * jalon. Données servies par `/costum/compact/*`,
 * réservées aux membres de l'entité : un visiteur non connecté voit une
 * invitation à se connecter.
 */
export const CompactDashboardSectionSchema = z.object({
  type: z.literal("compactDashboard"),
  id: z.string().optional(),
  props: z
    .object({
      /** Filtre d'actions actif à l'ouverture (défaut `todo`). */
      defaultActionFilter: z.enum(["all", "todo", "done"]).optional(),
      /** Création et édition d'actions et de jalons ; absent = lecture seule. */
      actionEditor: z
        .object({
          /** Active les modales (clic sur une action, « Nouvelle action »). */
          enabled: z.boolean().optional(),
          /** Création et édition des jalons dans le panneau Jalons. */
          milestones: z.boolean().optional(),
          /** Champs de la fiche d'action ; défaut `["milestone", "dates", "contributors"]`. */
          fields: z.array(z.enum(ACTION_EDITOR_FIELD_VALUES)).optional(),
          /** « À tester » et « Terminé » exigent échéance et temps déclaré (fiche legacy) ; défaut non. */
          closingGuard: z.boolean().optional(),
        })
        .optional(),
      className: z.string().optional(),
    })
    .default({}),
});

export type CompactDashboardSection = z.infer<typeof CompactDashboardSectionSchema>;
export type CompactDashboardSectionProps = CompactDashboardSection["props"];

import { z } from "zod";

/**
 * Section `compactDashboard` : tableau de bord de pilotage de l'entité du site
 * (portage du bloc CMS costum `compactDashboard`). Communauté, projets actifs
 * et actions, en lecture seule. Données servies par `/costum/compact/*`,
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
      className: z.string().optional(),
    })
    .default({}),
});

export type CompactDashboardSection = z.infer<typeof CompactDashboardSectionSchema>;
export type CompactDashboardSectionProps = CompactDashboardSection["props"];

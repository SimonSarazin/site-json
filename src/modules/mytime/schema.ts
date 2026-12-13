import { z } from "zod";

/**
 * Section `myTime` : vue mobile « My Time » de l'utilisateur connecté —
 * son temps du jour, ses actions ouvertes, ses projets, ses stats, son scrum,
 * par organisation dont il est membre. Données servies par les endpoints de
 * compact ; un visiteur non connecté voit une invitation à se connecter.
 */
export const MyTimeSectionSchema = z.object({
  type: z.literal("myTime"),
  id: z.string().optional(),
  props: z
    .object({
      className: z.string().optional(),
    })
    .default({}),
});

export type MyTimeSection = z.infer<typeof MyTimeSectionSchema>;
export type MyTimeSectionProps = MyTimeSection["props"];

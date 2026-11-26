import { z } from "zod";
import { LocalizedString } from "@/types/locale-schema";

export const DiscourseGroupsSectionSchema = z.object({
  type: z.literal("discourse-groups"),
  id: z.string().optional(),
  props: z.object({
    title: LocalizedString,
    description: LocalizedString.optional(),
  }),
});

export type DiscourseGroupsSectionProps = z.infer<typeof DiscourseGroupsSectionSchema>["props"];

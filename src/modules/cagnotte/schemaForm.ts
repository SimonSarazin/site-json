import { z } from "zod";
import { ACTION_MAX_TAGS, ACTION_VISIBLE_STATUSES } from "@/modules/cagnotte/types";
import { parseActionDate } from "@/modules/cagnotte/utils/actionDateHelpers";

/**
 * Schémas Zod pour les formulaires du module cagnotte (dialogs de création/édition
 * de milestones et d'actions, contributions). Suit le pattern de `src/modules/profil/schemaForm.ts`.
 *
 * À utiliser avec `react-hook-form` + `zodResolver` dans les dialogs.
 * Les clés d'erreur (`validation.<scope>.<field>.<rule>`) doivent être présentes dans
 * les fichiers i18n `src/modules/cagnotte/i18n/{fr,en}.json` sous une section `validation`.
 *
 * Distinct de `schema.ts` (sections JSON site-config) — ce fichier est dédié aux saisies
 * utilisateur, pas à la configuration déclarative du site.
 */

// ============================================================================
// SCHÉMAS PARTAGÉS
// ============================================================================

/**
 * Montant numérique positif ou nul. Côté UI, l'input HTML utilise `type="number"` +
 * `register(..., { valueAsNumber: true })` qui assure la coercion string → number avant
 * la validation Zod. Si tu as besoin d'accepter la virgule décimale (locale FR), parse
 * manuellement dans le `onValid` handler avant de mutate.
 */
const nonNegativeAmountSchema = z
  .number({ error: "validation.amount.invalid" })
  .min(0, "validation.amount.nonNegative")
  .finite("validation.amount.invalid");

/** Identifiant Mongo 24 chars hexa (projectId, financerId, etc. — jamais un `uniqid()` backend). */
const mongoIdSchema = z.string().regex(/^[a-f0-9]{24}$/, "validation.id.format");

/**
 * Identifiant d'un milestone (`project.oceco.milestones[].milestoneId`). **Aucun
 * format garanti** en pratique :
 *  - client `generateMilestoneId()` → 24 chars hexa ;
 *  - backend `Answer::generateMilestonneFromDepense()` → `uniqid()` PHP, 13 hexa ;
 *  - données legacy → chaînes libres non-hexa (ex. `w6BvkaCwsHoNLXovy`).
 *
 * La vraie validation est ailleurs : `Project.hasMilestone()` (SDK — appartenance
 * à `oceco.milestones[]`) + le backend. Ici on garantit uniquement « non vide » :
 * tout pattern plus strict rejetait des ids légitimes
 * */
const milestoneIdSchema = z.string().trim().min(1, "validation.id.format");

// ============================================================================
// MILESTONE
// ============================================================================

/**
 * Schéma de **création** d'un milestone (CreateMilestoneDialog).
 * Le `status` est forcé à "open" côté handler (pas exposé dans le form).
 */
export const milestoneCreateFormSchema = z.object({
  name: z.string().trim().min(1, "validation.milestone.nameRequired"),
  description: z.string(),
  targetAmount: nonNegativeAmountSchema,
});

export type MilestoneCreateFormData = z.infer<typeof milestoneCreateFormSchema>;

/**
 * Schéma d'**édition** d'un milestone (MilestoneEditDialog + modal inline FinanceSection).
 * Ajoute `status` éditable (open / done / close).
 */
export const milestoneEditFormSchema = milestoneCreateFormSchema.extend({
  status: z.enum(["open", "done", "close"]),
});

export type MilestoneEditFormData = z.infer<typeof milestoneEditFormSchema>;

// ============================================================================
// ACTION
// ============================================================================

const actionStatusSchema = z.enum(ACTION_VISIBLE_STATUSES);

/** Date d'action : ISO 8601 ou vide. */
const actionDateSchema = z
  .string()
  .refine((value) => value.trim() === "" || parseActionDate(value) !== null, "validation.date.invalid");

/** Montant entier positif ou nul : le SDK refuse les crédits décimaux. */
const nonNegativeIntegerAmountSchema = nonNegativeAmountSchema.int("validation.amount.integer");

/**
 * Schéma Zod pour un contributeur sélectionné via `<SelectMember>`.
 * Mirroir structurel de `SelectMemberValue` (cf. `src/components/form/SelectMember.tsx`).
 * Le champ `username` n'est présent que pour les Users (`type === "citoyens"`).
 */
const selectMemberValueSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  name: z.string(),
  username: z.string().optional(),
});

/**
 * Champs facultatifs de la fiche d'action, présents seulement quand l'hôte active le bloc
 * correspondant. `max: null` = sans limite de contributeurs.
 */
const actionOptionalFieldsSchema = {
  importance: z.string().optional(),
  max: z
    .number({ error: "validation.action.maxInvalid" })
    .int("validation.action.maxInvalid")
    .min(1, "validation.action.maxInvalid")
    .nullable()
    .optional(),
  timeSpent: z
    .number({ error: "validation.action.timeSpentInvalid" })
    .int("validation.action.timeSpentInvalid")
    .min(0, "validation.action.timeSpentInvalid")
    .optional(),
  timeSharing: z.enum(["split", "each"]).optional(),
};

/** Fin ≥ début. */
function refineActionDateRange(data: { startDate: string; endDate: string }, ctx: z.RefinementCtx) {
  const start = parseActionDate(data.startDate);
  const end = parseActionDate(data.endDate);
  if (start && end && start > end) {
    ctx.addIssue({
      code: "custom",
      path: ["endDate"],
      message: "validation.action.dateRange",
    });
  }
}

const actionCreateBaseSchema = z.object({
  name: z.string().trim().min(1, "validation.action.nameRequired"),
  credits: nonNegativeIntegerAmountSchema,
  status: actionStatusSchema,
  milestoneId: milestoneIdSchema,
  tags: z.array(z.string()).max(ACTION_MAX_TAGS, "validation.action.tagsMax"),
  contributors: z.array(selectMemberValueSchema),
  startDate: actionDateSchema,
  endDate: actionDateSchema,
  ...actionOptionalFieldsSchema,
});

/**
 * Schéma de **création** d'une action dans un milestone (ActionCreateDialog).
 * La validation cross-field (startDate ≤ endDate) est faite via `.superRefine`.
 */
export const actionCreateFormSchema = actionCreateBaseSchema.superRefine(refineActionDateRange);

export type ActionCreateFormData = z.infer<typeof actionCreateFormSchema>;

/**
 * Variante de création où le jalon est facultatif (`""` = aucun) : l'hôte propose un
 * sélecteur de jalon au lieu d'imposer celui d'où part la création.
 */
export const actionCreateOptionalMilestoneFormSchema = actionCreateBaseSchema
  .extend({ milestoneId: z.string().trim() })
  .superRefine(refineActionDateRange);

/**
 * Schéma d'**édition** d'une action (ActionEditDialog).
 * Mêmes champs que création + `id` requis ; `milestoneId` facultatif (`""` = aucun).
 */
export const actionEditFormSchema = z
  .object({
    id: z.string().min(1, "validation.action.idRequired"),
    name: z.string().trim().min(1, "validation.action.nameRequired"),
    credits: nonNegativeIntegerAmountSchema,
    status: actionStatusSchema,
    milestoneId: z.string().trim().optional(),
    tags: z.array(z.string()).max(ACTION_MAX_TAGS, "validation.action.tagsMax"),
    contributors: z.array(selectMemberValueSchema),
    startDate: actionDateSchema,
    endDate: actionDateSchema,
    ...actionOptionalFieldsSchema,
  })
  .superRefine(refineActionDateRange);

export type ActionEditFormData = z.infer<typeof actionEditFormSchema>;

// ============================================================================
// CONTRIBUTION (CagnotteDialog)
// ============================================================================

/**
 * Allocation d'une partie du montant total sur un milestone donné.
 * Le `amount` doit être > 0 et ≤ au montant restant à financer du milestone (validé
 * côté composant car dépendant des données runtime, pas exprimable en Zod statique).
 */
const milestoneAllocationSchema = z.object({
  milestoneId: milestoneIdSchema,
  amount: nonNegativeAmountSchema,
});

/**
 * Schéma de saisie d'une contribution (CagnotteDialog).
 * Le `paymentMethod` est validé séparément (peut être contraint par les méthodes
 * activées sur le projet — `stripe` / `helloasso`).
 */
export const contributionFormSchema = z.object({
  projectId: mongoIdSchema,
  totalAmount: nonNegativeAmountSchema.refine((value) => value > 0, {
    message: "validation.contribution.amountRequired",
  }),
  financerType: z.enum(["citoyens", "organizations"]),
  financerId: z.string().min(1, "validation.contribution.financerRequired"),
  allocations: z
    .array(milestoneAllocationSchema)
    .min(1, "validation.contribution.allocationsRequired"),
  paymentMethod: z.enum(["stripe", "helloasso"]).optional(),
});

export type ContributionFormData = z.infer<typeof contributionFormSchema>;

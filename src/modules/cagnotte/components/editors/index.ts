/**
 * Point d'entrée des modales autonomes d'action et de jalon — sans les effets de bord ni
 * le poids de `@/modules/cagnotte` (dialogue de contribution, paiements).
 */
export { ActionEditorDialog, type ActionEditorDialogProps, type EditorPeople } from "./ActionEditorDialog";
export { MilestoneEditorDialog, type MilestoneEditorDialogProps } from "./MilestoneEditorDialog";
export { useProjectActionPermissions } from "@/modules/cagnotte/hooks/useProjectActionPermissions";
export { createProjectAction, type CreateActionParams } from "@/modules/cagnotte/actions/mutations/action";
export { generateTaskId } from "@/modules/cagnotte/lib/actionTasks";
export {
  ActionContributorsField,
  contributorUsernames,
} from "@/modules/cagnotte/components/sections/parts/actionFields/ActionFormSections";
export {
  ACTION_EDITOR_FIELDS,
  featuresFromFields,
  type ActionDialogFeatures,
  type ActionEditorField,
} from "@/modules/cagnotte/types";

/** Réglages de la modale d'action de l'AAC et des sections cagnotte (`cagnotteModuleConfig`). */
import { useMemo } from "react";
import { useSite } from "@/hooks/useSite";
import { DEFAULT_ACTION_FIELDS, featuresFromFields, type ActionDialogFeatures } from "@/modules/cagnotte/types";

/** Champs de la modale : `cagnotteModuleConfig.actionFields`, sinon `DEFAULT_ACTION_FIELDS`. */
export function useActionEditorFields(): ActionDialogFeatures {
  const fields = useSite().config?.cagnotteModuleConfig?.actionFields;
  return useMemo(() => featuresFromFields(fields ?? DEFAULT_ACTION_FIELDS), [fields]);
}

/** Garde de clôture de la modale : `cagnotteModuleConfig.actionClosingGuard`, désactivée par défaut. */
export function useActionClosingGuard(): boolean {
  return useSite().config?.cagnotteModuleConfig?.actionClosingGuard === true;
}

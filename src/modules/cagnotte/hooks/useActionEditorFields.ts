/** Champs de la modale d'action de l'AAC et des sections cagnotte : `cagnotteModuleConfig.actionFields`, sinon `DEFAULT_ACTION_FIELDS`. */
import { useMemo } from "react";
import { useSite } from "@/hooks/useSite";
import { DEFAULT_ACTION_FIELDS, featuresFromFields, type ActionDialogFeatures } from "@/modules/cagnotte/types";

export function useActionEditorFields(): ActionDialogFeatures {
  const fields = useSite().config?.cagnotteModuleConfig?.actionFields;
  return useMemo(() => featuresFromFields(fields ?? DEFAULT_ACTION_FIELDS), [fields]);
}

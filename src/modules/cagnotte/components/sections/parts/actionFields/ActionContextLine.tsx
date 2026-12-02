/** Ligne de contexte d'une action sous le titre de la modale : projet · jalon, puis auteur et date. */
import { useT } from "@/hooks/useT";
import { formatDate } from "@/modules/cagnotte/utils/format";

export interface ActionDialogContext {
  projectName?: string;
  createdByName?: string;
  /** Date de création (ms). */
  createdAt?: number;
}

interface ActionContextLineProps {
  context: ActionDialogContext;
  /** Nom du jalon, `undefined` sans jalon. */
  milestoneName?: string;
}

export function ActionContextLine({ context, milestoneName }: ActionContextLineProps) {
  const t = useT("modules/cagnotte");
  const path = [context.projectName, milestoneName ?? String(t("ActionFields.header.noMilestone"))]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-0.5 text-xs text-muted-foreground">
      <p>{path}</p>
      {context.createdByName || context.createdAt ? (
        <p>
          {[
            context.createdByName
              ? String(t("ActionFields.header.createdBy", undefined, { name: context.createdByName }))
              : null,
            context.createdAt
              ? String(t("ActionFields.header.createdOn", undefined, { date: formatDate(context.createdAt) }))
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

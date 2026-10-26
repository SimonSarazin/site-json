/**
 * « Nouvelle action » : crée une action dans le projet sélectionné, pour ses membres. Le jalon et
 * la personne filtrés y sont proposés.
 */
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/useT";
import { useProjectActionPermissions } from "@/modules/cagnotte/components/editors";
import { useCompactModal } from "../contexts/CompactModalContext";

interface CreateActionButtonProps {
  projectId: string | null;
  milestoneId?: string | null;
  personId?: string | null;
}

export function CreateActionButton({ projectId, milestoneId = null, personId = null }: CreateActionButtonProps) {
  const t = useT("modules/compact");
  const openModal = useCompactModal();
  const { perms, isLoading } = useProjectActionPermissions(projectId);
  if (!openModal) return null;

  const allowed = !!projectId && !isLoading && perms.canCreateActionInProject;
  const hint = !projectId
    ? t("actions.addSelectProject")
    : !isLoading && !perms.canCreateActionInProject
      ? t("actions.addForbidden")
      : undefined;

  return (
    <span className="ml-auto" title={hint}>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 gap-1 px-2 text-xs"
        disabled={!allowed}
        onClick={() => projectId && openModal({ kind: "createAction", projectId, milestoneId, personId })}
      >
        <Plus className="size-3.5" />
        {t("actions.add")}
      </Button>
    </span>
  );
}

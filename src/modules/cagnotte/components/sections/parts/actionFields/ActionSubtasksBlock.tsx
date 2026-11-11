/**
 * Sous-tâches enregistrées d'une action, contenu de la section « Avancement » en édition. Chaque
 * geste de la liste est enregistré aussitôt (`useActionTasks`), hors du formulaire de la modale ;
 * la liste suit l'action relue après chaque écriture.
 */
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/useT";
import { useActionTasks, useCandidateAction, type ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
import { readTasks } from "@/modules/cagnotte/lib/actionTasks";
import { ActionSubtasksList } from "./ActionSubtasksList";

interface ActionSubtasksBlockProps {
  actionCtx: ActionMutationContext;
  actionId: string;
  /** `tasks` brut de l'action relue. */
  tasksValue: unknown;
  /** Utilisateur connecté : auteur des sous-tâches ajoutées et des coches. */
  userId: string;
  /** Droit de modifier l'action (`canEditAction`). */
  canEdit: boolean;
  /** Sans ce droit, l'utilisateur peut participer à l'action pour l'obtenir (`canCandidateAction`). */
  canJoin?: boolean;
  /** Action terminée : plus d'ajout, comme le legacy ; cocher et modifier restent possibles. */
  actionDone?: boolean;
  /** Après chaque geste enregistré. */
  onChanged?: () => void;
}

export function ActionSubtasksBlock({
  actionCtx,
  actionId,
  tasksValue,
  userId,
  canEdit,
  canJoin = false,
  actionDone = false,
  onChanged,
}: ActionSubtasksBlockProps) {
  const t = useT("modules/cagnotte");
  const mutation = useActionTasks(actionCtx);
  const join = useCandidateAction(actionCtx);
  const tasks = readTasks(tasksValue);

  if (tasks === null) {
    return <p className="text-xs text-muted-foreground">{String(t("ActionFields.subtasks.unsupported"))}</p>;
  }

  // Participer donne le droit de modifier, une fois l'action relue.
  const joinLine =
    !canEdit && canJoin ? (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2">
        <p className="text-xs text-muted-foreground">{String(t("ActionFields.subtasks.joinHint"))}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => join.mutate({ actionId }, { onSuccess: () => onChanged?.() })}
          disabled={join.isPending}
        >
          <UserPlus className="h-4 w-4" />
          {String(t("ActionFields.subtasks.join"))}
        </Button>
      </div>
    ) : null;

  return (
    <div className="space-y-3">
      {joinLine}
      <ActionSubtasksList
        tasks={tasks}
        canEdit={canEdit}
        pending={mutation.isPending}
        addDisabledReason={actionDone ? String(t("ActionFields.subtasks.doneLocked")) : undefined}
        onOperation={(operation, onDone) =>
          mutation.mutate(
            { actionId, userId, operation },
            {
              onSuccess: () => {
                onDone?.();
                onChanged?.();
              },
            },
          )
        }
      />
    </div>
  );
}

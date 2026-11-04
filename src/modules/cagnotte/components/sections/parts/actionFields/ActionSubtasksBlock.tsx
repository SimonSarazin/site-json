/**
 * Sous-tâches enregistrées d'une action, contenu de la section « Avancement » en édition. Chaque
 * geste de la liste est enregistré aussitôt (`useActionTasks`), hors du formulaire de la modale ;
 * la liste suit l'action relue après chaque écriture.
 */
import { useT } from "@/hooks/useT";
import { useActionTasks, type ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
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
  actionDone = false,
  onChanged,
}: ActionSubtasksBlockProps) {
  const t = useT("modules/cagnotte");
  const mutation = useActionTasks(actionCtx);
  const tasks = readTasks(tasksValue);

  if (tasks === null) {
    return <p className="text-xs text-muted-foreground">{String(t("ActionFields.subtasks.unsupported"))}</p>;
  }

  return (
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
  );
}

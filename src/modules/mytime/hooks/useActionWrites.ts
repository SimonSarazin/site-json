/**
 * Écritures d'une carte d'action de « Track » (durée, sous-actions, suppression), par les
 * mutations d'action du module cagnotte.
 *
 * Ces mutations passent par l'entité SDK du parent (`project.action({ id })`), lue par
 * `useProjectEntity` (un POST `element/about` par projet). La lire au montage de chaque carte
 * coûtait une rafale de requêtes au chargement de la liste (24 sous « Tous les contextes » pour
 * 196 actions) alors que la plupart des cartes ne sont jamais retouchées. Elle n'est donc lue
 * qu'à la demande : à l'ouverture du tiroir ou d'une édition (`arm`), ou à la première écriture
 * (`run`), qui attend alors l'entité. Une action personnelle s'écrit par `me`, déjà là.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { useActionTasks, useDeleteAction, useEditAction } from "@/modules/cagnotte/actions/mutations";
import { useProjectEntity } from "@/modules/cagnotte/hooks/useProjectEntity";
import { MYTIME_QUERY_KEYS } from "../constants/queryKeys";
import { isPersonalAction } from "../lib/selection";
import type { MyTimeAction } from "../types";

interface PendingWrite {
  write: () => void;
  /** Annule la mise à jour optimiste si l'écriture ne peut pas partir. */
  undo: () => void;
}

export function useActionWrites(action: Pick<MyTimeAction, "parentId" | "parentType">) {
  const t = useT("modules/mytime");
  const { api, me } = useCocolight();
  const isProject = action.parentType === "projects";
  // Action personnelle : relue et écrite par `me.action({ id })` (le SDK l'accepte quel que
  // soit son parent). Une action d'organisation reste en lecture : ni l'un ni l'autre ne la porte.
  const personal = isPersonalAction(action);
  const editable = isProject || personal;

  const [armed, setArmed] = useState(false);
  const entity = useProjectEntity(isProject && armed ? action.parentId : null);
  const parent = personal ? me : (entity.data ?? null);

  // Seulement ce qu'une retouche change : relire tout MyTime faisait recharger tout l'écran.
  const extraInvalidate = [MYTIME_QUERY_KEYS.ACTIONS_PREFIX(), MYTIME_QUERY_KEYS.PERIOD_PREFIX(), MYTIME_QUERY_KEYS.SLOTS_PREFIX()];
  const ctx = { api, projectId: action.parentId, project: parent, extraInvalidate, statusSource: "compact" as const };
  const edit = useEditAction(ctx);
  const remove = useDeleteAction(ctx);
  const tasks = useActionTasks(ctx);

  const pending = useRef<PendingWrite[]>([]);
  const unresolved = isProject && armed && entity.isFetched && !entity.isFetching && entity.data === null;

  // Déclaré APRÈS les mutations : React joue les effets d'un composant dans l'ordre, et celui de
  // `useMutation` (`observer.setOptions`, le contexte au parent enfin connu) passe avant ce départ.
  // React Query 5 couvre aussi l'ordre inverse : `setOptions` met à jour une mutation en cours, et
  // `mutationFn` ne part qu'après les `await` de `onMutate`. Le contrat (l'écriture différée part
  // avec le parent lu) est verrouillé par useActionWrites.mutation.test.tsx, sur la vraie useMutation.
  useEffect(() => {
    if (pending.current.length === 0) return;
    if (parent) {
      const queue = pending.current;
      pending.current = [];
      queue.forEach((p) => p.write());
    } else if (unresolved) {
      const queue = pending.current;
      pending.current = [];
      queue.forEach((p) => p.undo());
      toast.error(t("errors.parentUnavailable"));
    }
  }, [parent, unresolved, t]);

  /** Lance la lecture du parent avant le geste d'écriture (tiroir ouvert, édition commencée). */
  const arm = useCallback(() => setArmed(true), []);

  /** Écrit tout de suite si le parent est là, sinon dès qu'il arrive (ou annule s'il est introuvable). */
  const run = (write: () => void, undo: () => void = () => {}) => {
    if (!editable) return;
    if (parent) {
      write();
      return;
    }
    pending.current.push({ write, undo });
    setArmed(true);
    // Déjà lu, sans résultat : on retente plutôt que d'attendre un changement qui ne viendra pas.
    if (unresolved) void entity.refetch();
  };

  return { editable, arm, run, edit, remove, tasks };
}

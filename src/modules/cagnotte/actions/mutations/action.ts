/**
 * Mutations action (sous-tâches d'un milestone) — factory + hooks
 *
 * Pattern aligné avec `milestone.ts`. Les actions vivent dans
 * `projects.actions[]` et sont reliées à un milestone via `milestone.milestoneId`.
 *
 * La factory accepte un `TData` générique en plus de `TParams` pour permettre aux
 * mutations qui ont besoin de retourner une valeur (typiquement `useCreateAction`,
 * qui résout l'id de l'action fraîchement créée) — la majorité des mutations
 * retournent `void` (défaut).
 */

import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import type { Action, ActionStatus, Api, Project, User } from "@communecter/cocolight-api-client";

/**
 * Parent d'une action : un projet, ou l'utilisateur connecté pour une action personnelle
 * (`me.action()`, hors de tout projet — MyTime). Les mutations n'en utilisent que `action()`.
 */
export type ActionParent = Project | User;
import { useMutationWithToast } from "@/hooks/useMutationWithToast";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import type { ActionCommentDraft } from "@/modules/cagnotte/lib/actionCommentDrafts";
import { deleteActionById } from "@/modules/cagnotte/lib/actionMilestonePathUpdates";
import { applyContributorChanges, type ActionUpdateFields } from "@/modules/cagnotte/lib/actionDiffCalculator";
import { clearField } from "@/modules/cagnotte/lib/clearField";
import { pushTask, writeMinutes, type ActionTask } from "@/modules/cagnotte/lib/actionTasks";
import { toIsoOrNull } from "@/modules/cagnotte/utils/actionDateHelpers";
import { asRecord, getServerData } from "@/modules/cagnotte/utils/dataTransform";
import type { ActionTimeSharing } from "@/modules/cagnotte/types";

/** Clôture propre à l'hôte (compact : `/costum/compact/done`) ; `at` : date de la clôture, en secondes. */
export type HostCompleteAction = (actionId: string, options?: { at?: number }) => Promise<void>;

export interface ActionMutationContext {
  /**
   * Instance Cocolight `Api` — point d'entrée vers les entités SDK et les
   * endpoints (`costumProjectActionRequestNew`, etc.). Disponible dès que
   * `useCocolight()` est résolu (anonyme ou connecté) ; les mutations throw
   * via `resolveContextOrThrow` si null.
   */
  api: Api | null;
  projectId: string;
  /**
   * Entité Cocolight `Project` du projet parent. Requise par toutes les
   * mutations action — elles utilisent l'API entity-oriented `project.action()` :
   *  - `useCreateAction` : `project.action({...})` + `save()` (création atomique)
   *  - `useEditAction` : `project.action({id}).save()` (diff via `action.data.*`)
   *  - `useMarkActionDone` : `action.updateStatus("done")` (endpoint dédié)
   *  - `useCandidateAction` : `action.joinContributor()` (résolution userId backend)
   *  - `useDeleteAction` : `action.delete(reason)` (guard isAuthorOrAdmin)
   */
  project: ActionParent | null;
  /**
   * Clés à invalider EN PLUS du défaut — caches de l'hôte qui relisent les actions par une
   * autre entrée que `funding-envelope` (même rôle que sur `MilestoneMutationContext`).
   */
  extraInvalidate?: QueryKey[];
  /**
   * Appelé après chaque écriture tentée, réussie ou non (un échec peut être partiel) : l'hôte
   * qui relit ses caches une fois, à la fermeture de la modale, sait qu'il y a lieu de le faire.
   */
  onWritten?: () => void;
  /** « compact » : `set_status` garde les dates de l'action, et une clôture se date sur l'échéance passée. */
  statusSource?: "compact";
}

export interface ResolvedActionContext {
  api: Api;
  projectId: string;
  /**
   * Passthrough de `ActionMutationContext.project`. Les mutations qui en ont
   * besoin (ex. `useCreateAction`) valident la non-nullité en début de leur
   * `action` callback.
   */
  project: ActionParent | null;
  /** Exposé pour les actions composites qui en ont besoin (rétrocompat). */
  queryClient: QueryClient;
  /** Passthrough de `ActionMutationContext.statusSource`. */
  statusSource?: "compact";
}

export interface ActionMutationConfig<TParams, TData = void> {
  action: (ctx: ResolvedActionContext, params: TParams) => Promise<TData>;
  i18n: {
    successKey: string;
    errorKey: string;
  };
  /**
   * Calcule les query keys à invalider au succès. Appelée au montage du hook
   * (donc ne peut pas dépendre des params de la mutation — qui ne sont connus
   * qu'à l'appel de `.mutate()`). Par défaut, invalide le préfixe funding-envelope.
   */
  invalidate?: (ctx: ActionMutationContext) => QueryKey[];
  getSuccessParams?: (params: TParams, data: TData) => Record<string, string>;
  /** Pas de toast de succès (écritures fréquentes et visibles) ; les erreurs restent signalées. */
  silentSuccess?: boolean;
}

class ActionContextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionContextError";
  }
}

function resolveContextOrThrow(
  ctx: ActionMutationContext,
  queryClient: QueryClient,
): ResolvedActionContext {
  if (!ctx.api) {
    throw new ActionContextError("milestone.errors.apiClientUnavailable");
  }
  if (!ctx.projectId) {
    throw new ActionContextError("milestone.errors.projectIdMissing");
  }
  return {
    api: ctx.api,
    projectId: ctx.projectId,
    project: ctx.project,
    queryClient,
    ...(ctx.statusSource ? { statusSource: ctx.statusSource } : {}),
  };
}

export function createActionMutation<TParams = void, TData = void>(
  config: ActionMutationConfig<TParams, TData>,
) {
  return function useActionMutation(ctx: ActionMutationContext) {
    const queryClient = useQueryClient();
    return useMutationWithToast<TData, TParams>({
      mutationFn: async (params) => {
        const resolved = resolveContextOrThrow(ctx, queryClient);
        try {
          return await config.action(resolved, params);
        } finally {
          ctx.onWritten?.();
        }
      },
      namespace: "modules/cagnotte",
      successKey: config.i18n.successKey,
      errorKey: config.i18n.errorKey,
      getSuccessParams: config.getSuccessParams
        ? (data, variables) => config.getSuccessParams!(variables, data)
        : undefined,
      silentSuccess: config.silentSuccess,
      invalidateQueries: [
        ...(config.invalidate
          ? config.invalidate(ctx)
          : [CAGNOTTE_QUERY_KEYS.FUNDING_ENVELOPE_PREFIX()]),
        ...(ctx.extraInvalidate ?? []),
      ],
    });
  };
}

// =====================================================
// Hooks générés
// =====================================================

export interface CandidateActionParams {
  actionId: string;
}

/**
 * `set_contributors` répond `{success: false, content}` sans erreur HTTP quand il refuse
 * (maximum de contributeurs dépassé, minimum non atteint) ; le SDK le renvoie tel quel.
 */
function assertContributorsAccepted(result: unknown): void {
  if (result && typeof result === "object" && (result as { success?: unknown }).success === false) {
    const content = (result as { content?: unknown }).content;
    throw new Error(typeof content === "string" && content.trim() ? content : "set_contributors refused");
  }
}

/**
 * `set_contributors` sur d'autres que soi : remplacer la liste ou retirer quelqu'un. Le SDK
 * (`updateContributors`, `leaveContributor(id)`) le réserve à un admin du projet parent ; le site
 * l'ouvre aussi à l'auteur de l'action (`canManageActionContributors`), et le backend ne contrôle
 * pas qui écrit. On appelle donc l'endpoint du SDK, sans la garde de l'entité.
 */
async function setContributors(
  api: Api,
  data: { action: string; contributors?: string[]; contributor?: string; participate?: 0 | 1 },
): Promise<void> {
  assertContributorsAccepted(await api.endpointApi.costumProjectActionRequestSetContributors(data));
}

/**
 * Hook : ajoute l'utilisateur courant comme contributeur d'une action.
 *
 * Utilise l'API entity-oriented du SDK Cocolight (`action.joinContributor()`)
 * qui résout automatiquement le `userId` côté serveur. Plus besoin de passer
 * `currentUserId` / `currentUserName` (le SDK lit le user connecté).
 */
export const useCandidateAction = createActionMutation<CandidateActionParams>({
  action: async (ctx, params) => {
    if (!ctx.project) {
      throw new ActionContextError("milestone.errors.projectMissing");
    }
    const action = await ctx.project.action({ id: params.actionId });
    assertContributorsAccepted(await action.joinContributor());
  },
  i18n: {
    successKey: "ActionsSection.toasts.candidateSuccess.title",
    errorKey: "ActionsSection.toasts.candidateFailed.title",
  },
});

/** Hook : retire l'utilisateur courant des contributeurs d'une action (`action.leaveContributor()`). */
export const useLeaveAction = createActionMutation<CandidateActionParams>({
  action: async (ctx, params) => {
    if (!ctx.project) {
      throw new ActionContextError("milestone.errors.projectMissing");
    }
    const action = await ctx.project.action({ id: params.actionId });
    assertContributorsAccepted(await action.leaveContributor());
  },
  i18n: {
    successKey: "ActionsSection.toasts.leaveSuccess.title",
    errorKey: "ActionsSection.toasts.leaveFailed.title",
  },
});

export interface RemoveActionContributorParams {
  actionId: string;
  /** Contributeur retiré (un autre que soi : se retirer passe par `useLeaveAction`). */
  userId: string;
}

/**
 * Hook : retire un contributeur d'une action — l'auteur ou un admin du projet
 * (`canManageActionContributors`), enregistré aussitôt.
 */
export const useRemoveActionContributor = createActionMutation<RemoveActionContributorParams>({
  action: async (ctx, params) => {
    await setContributors(ctx.api, { action: params.actionId, contributor: params.userId, participate: 0 });
  },
  i18n: {
    successKey: "ActionsSection.toasts.contributorRemoved.title",
    errorKey: "ActionsSection.toasts.contributorRemoveFailed.title",
  },
});

export interface MarkActionDoneParams {
  actionId: string;
  /** Nom utilisé pour les paramètres de toast */
  name?: string;
}

/**
 * Hook : marque une action comme terminée (status = done).
 *
 * Utilise l'endpoint dédié `set_status` du SDK Cocolight via `action.updateStatus()` :
 *  - Ajoute une entrée dans `updateStatus[]` (historique des changements).
 *  - Auto-injecte `endDate` côté backend (timestamp de la complétion).
 *  - Status "discuter" force `status=todo` + ajoute tag "discuter" (cas spécial backend).
 *
 * Avantage vs ancien path-update direct : on récupère l'historique de transitions
 * de statut côté backend (utile pour audit/analytics).
 */
export const useMarkActionDone = createActionMutation<MarkActionDoneParams>({
  action: async (ctx, params) => {
    if (!ctx.project) {
      throw new ActionContextError("milestone.errors.projectMissing");
    }
    const action = await ctx.project.action({ id: params.actionId });
    await action.updateStatus("done");
  },
  i18n: {
    successKey: "ActionsSection.toasts.actionCompleted.title",
    errorKey: "ActionsSection.toasts.actionCompleteFailed.title",
  },
  getSuccessParams: (params) => ({ name: params.name ?? "" }),
});

export interface DeleteActionParams {
  actionId: string;
  name?: string;
}

/**
 * Hook : supprime une action via `Action.delete(reason?)` du SDK Cocolight (1.0.137+).
 *
 * Guard côté entité : `isAuthorOrAdmin({checkHierarchy: true})` — autorise l'auteur
 * de l'Action OU les admins du projet parent (via la hiérarchie).
 */
export const useDeleteAction = createActionMutation<DeleteActionParams>({
  action: async (ctx, params) => {
    if (!ctx.project) {
      throw new ActionContextError("milestone.errors.projectMissing");
    }
    const action = await ctx.project.action({ id: params.actionId });
    await deleteActionById({ action });
  },
  i18n: {
    successKey: "ActionsSection.toasts.actionDeleted.title",
    errorKey: "ActionsSection.toasts.actionDeleteFailed.title",
  },
  getSuccessParams: (params) => ({ name: params.name ?? "" }),
});

export interface EditActionParams {
  actionId: string;
  /**
   * Champs à mettre à jour (filtrés par le call-site pour ne contenir que les diffs
   * via `calculateActionDiff`). Type strict aligné avec ce que produit le diff —
   * pas de dépendance à l'API SDK plate (`UpdatePathValueData`) car on passe par
   * `action.save()` entity-oriented.
   */
  updates: ActionUpdateFields;
  /** Nom utilisé pour les paramètres de toast */
  name?: string;
  /** Contributeurs à l'ouverture du formulaire : seuls ses ajouts et retraits s'appliquent à la liste relue. */
  contributorIdsBefore?: string[];
  /**
   * Clôture propre à l'hôte (compact : `/costum/compact/done`, crédits et jalon) : remplace
   * `set_status` « done », appelée en dernier, une fois le temps passé enregistré.
   */
  complete?: HostCompleteAction;
  /** Date d'un statut de clôture, en secondes (`closingDeclarationAt`) ; absente : maintenant. */
  statusAt?: number;
}

/**
 * Hook : édite les champs d'une action via l'API entity-oriented du SDK.
 *
 * Flow :
 *  1. `ctx.project.action({ id })` charge l'entité Action existante.
 *  2. Statut via `action.updateStatus()` (endpoint `set_status`, tous les statuts), sauf
 *     « done » quand l'hôte fournit `complete`.
 *  3. On assigne les diffs sur `action.data.*` (proxy du SDK qui track les changements).
 *  4. `action.save()` envoie uniquement les champs modifiés au backend (diff fait
 *     par le SDK via `_extractChangedFields`), puis `max` vidé par `action.updateField()`.
 *  5. Contributeurs par `set_contributors` (cf. `setContributors`), une fois le
 *     maximum enregistré : les ajouts et retraits du formulaire, appliqués à la liste relue.
 *  6. `timeSpent` et `timeSharing`, hors du schéma d'édition du SDK, passent par
 *     `action.updateField()`.
 *  7. « done » avec `complete` : la clôture de l'hôte, en dernier.
 *
 * Conversions et garanties SDK :
 *  - **Dates** : le SDK exige ISO 8601 et throw sinon ; `toIsoOrNull` normalise ici.
 *  - **Champs entiers** (`credits`, `min`, `max`) : le SDK rejette les non-entiers
 *    (1.5 → throw `/entier/i`).
 *  - **Diff atomique** : `save()` est no-op si `action.hasChanges()` est faux.
 *  - **Champs read-only** : `parentId`, `parentType` throw si assignés.
 *  - **Champs create-only** : `mentions`, `timeSpent`, `idParentRoom`, `is_contributor`,
 *    `assign`, `urls` throw si assignés sur `action.data` (cf. SDK CREATE_ONLY_FIELDS).
 *
 * Le call-site (`<ActionEditDialog>`) calcule encore les diffs via `calculateActionDiff`
 * pour éviter d'envoyer au SDK des assignments inutiles. À long terme, on peut
 * supprimer `calculateActionDiff` puisque `action.hasChanges()` fait le même boulot.
 */
export const useEditAction = createActionMutation<EditActionParams>({
  action: async (ctx, params) => {
    if (!ctx.project) {
      throw new ActionContextError("milestone.errors.projectMissing");
    }
    const action = await ctx.project.action({ id: params.actionId });
    const updates = params.updates;

    // Statut d'abord, par l'endpoint dédié : le schéma d'édition du SDK ne connaît que
    // todo | done, et `set_status` peut effacer les dates, réécrites ensuite par `save()`.
    const completeByHost = updates.status === "done" ? params.complete : undefined;
    if (updates.status !== undefined && !completeByHost) {
      await action.updateStatus(updates.status, {
        ...(params.statusAt !== undefined ? { at: params.statusAt } : {}),
        ...(ctx.statusSource ? { source: ctx.statusSource } : {}),
      });
    }

    if (updates.name !== undefined) action.data.name = updates.name;
    if (updates.credits !== undefined) action.data.credits = updates.credits;
    if (updates.tags !== undefined) action.data.tags = updates.tags;
    if (updates.startDate !== undefined) action.data.startDate = toIsoOrNull(updates.startDate);
    if (updates.endDate !== undefined) action.data.endDate = toIsoOrNull(updates.endDate);
    if (updates.milestoneId !== undefined) {
      action.data.milestone = updates.milestoneId ? { milestoneId: updates.milestoneId } : null;
    }
    if (updates.importance !== undefined) action.data.importance = updates.importance;
    if (typeof updates.max === "number") action.data.max = updates.max;

    await action.save();

    // Hors du schéma d'édition du SDK : écriture directe par chemin.
    if (updates.max === null) await clearField(action, "max");

    // Après le maximum : le backend contrôle la liste contre le maximum enregistré.
    if (updates["links.contributors"] !== undefined) {
      // La liste relue garde les candidatures arrivées depuis l'ouverture du formulaire.
      const current = Object.keys(asRecord(asRecord(getServerData(action).links).contributors));
      const desired = Object.keys(updates["links.contributors"]);
      const next = params.contributorIdsBefore
        ? applyContributorChanges(current, desired, params.contributorIdsBefore)
        : desired;
      const unchanged = next.length === current.length && next.every((id) => current.includes(id));
      if (!unchanged) {
        // `set_contributors` remplace la liste.
        await setContributors(ctx.api, { action: params.actionId, contributors: next });
      }
    }

    // Zéro efface le champ : typé, un 0 serait stocké en chaîne "0".
    if (updates.timeSpent !== undefined) await writeMinutes(action, "timeSpent", updates.timeSpent);
    if (updates.timeSharing !== undefined) await action.updateField("timeSharing", updates.timeSharing);

    if (completeByHost) {
      await (params.statusAt !== undefined
        ? completeByHost(params.actionId, { at: params.statusAt })
        : completeByHost(params.actionId));
    }
  },
  i18n: {
    successKey: "ActionsSection.toasts.actionUpdated.title",
    errorKey: "ActionsSection.toasts.actionUpdateFailed.title",
  },
  getSuccessParams: (params) => ({ name: params.name ?? "" }),
});

// =====================================================
// Création d'action — via project.action() + save() (SDK entity-oriented)
// =====================================================

/**
 * Re-export du type `ActionStatus` du SDK (source de vérité). Le SDK fait un
 * `export type *` depuis `serverDataType/Action.d.ts` au root, donc on peut
 * importer directement sans deep path. Re-exporté ici pour les call-sites du
 * module cagnotte qui n'ont pas à connaître la provenance SDK.
 *
 * Note : côté form, la validation Zod (`actionCreateFormSchema`) restreint à
 * `"todo" | "done"` que l'utilisateur peut sélectionner. Les autres statuts
 * (`closed`, `disabled`, `tracking`, etc.) sont produits par les méthodes
 * dédiées du SDK (`action.cancel()`, `action.archive()`, `action.updateStatus()`).
 */
export type { ActionStatus };

/**
 * Paramètres pour créer une action. Le SDK Cocolight (`Project.action()` + `Action.save()`)
 * accepte nativement tous ces champs dans un seul payload atomique.
 */
export interface CreateActionParams {
  name: string;
  credits: number;
  status: ActionStatus;
  /** Jalon de rattachement ; vide ou absent = action sans jalon. */
  milestoneId?: string;
  tags?: string[];
  /**
   * Liste des **usernames** Cocolight des contributeurs à assigner (collection citoyens).
   * Le backend résout `username` → `links.contributors.{userId}` automatiquement. Préférer
   * cette option à `assign` (qui ne prend qu'un seul userId) ou `is_contributor` (qui ajoute
   * juste l'auteur courant). Voir `CostumProjectActionRequestNewData.mentions` côté SDK.
   */
  contributorUsernames?: string[];
  /** ISO 8601 ; `""` = sans date. */
  startDate?: string;
  /** ISO 8601 ; `""` = sans date. */
  endDate?: string;
  importance?: string;
  /** Nombre maximum de contributeurs. */
  max?: number;
  /** Temps passé en minutes. */
  timeSpent?: number;
  timeSharing?: ActionTimeSharing;
  /** Sous-tâches ajoutées après la création, dans l'ordre. */
  subtasks?: readonly ActionTask[];
  /** Utilisateur connecté : auteur des sous-tâches et de leurs coches. */
  userId?: string;
  /** Commentaires publiés après la création, dans l'ordre. */
  comments?: readonly ActionCommentDraft[];
  /**
   * Clôture propre à l'hôte (compact : `/costum/compact/done`) : avec « done », l'action est créée
   * à faire puis close en dernier.
   */
  complete?: HostCompleteAction;
  /** Date de la clôture par l'hôte, en secondes ; absente : maintenant. */
  statusAt?: number;
}

/**
 * Résultat de la mutation : id de l'action créée. Avec `project.action()` + `save()`,
 * le SDK peuple `action.id` automatiquement (cf. `Action._add()` : `this._draftData.id =
 * content.id` après la réponse serveur). Retourne `""` uniquement si le SDK n'a pas
 * pu peupler l'id (cas improbable).
 */
export interface CreateActionResult {
  actionId: string;
  /** Sous-tâches non enregistrées ; absent si toutes l'ont été. */
  subtasksNotSaved?: number;
  /** Commentaires non publiés ; absent si tous l'ont été. */
  commentsNotPosted?: readonly ActionCommentDraft[];
  /** Refus de la clôture de l'hôte (message) ; l'action reste créée, à faire. */
  notCompleted?: string;
}

/**
 * Ajoute les sous-tâches une à une ; un refus arrête les suivantes sans annuler la création.
 * Renvoie le nombre de sous-tâches non enregistrées.
 */
async function pushSubtasks(action: Action, subtasks: readonly ActionTask[], userId: string): Promise<number> {
  if (!action.id) return subtasks.length;
  for (const [index, task] of subtasks.entries()) {
    try {
      await pushTask(action, task, userId);
    } catch (error) {
      console.warn("[useCreateAction] sous-tâche non enregistrée", error);
      return subtasks.length - index;
    }
  }
  return 0;
}

/**
 * Publie les commentaires un à un, comme les sous-tâches : un refus arrête les suivants sans
 * annuler la création. Renvoie les commentaires non publiés.
 */
async function postComments(
  action: Action,
  comments: readonly ActionCommentDraft[],
): Promise<readonly ActionCommentDraft[]> {
  if (!action.id || comments.length === 0) return comments;
  // Import différé, par son fichier : la modale d'action ne tire pas le module comment en statique,
  // et l'entrée complète importée en différé ôterait sa façade à la modale de l'espace.
  const { buildCommentPayload } = await import("@/modules/comment/lib/commentPayload");
  for (const [index, comment] of comments.entries()) {
    try {
      const imageDocIds = comment.images.map((image) => image.id);
      const draft = await action.comment(buildCommentPayload({ text: comment.text, mentions: comment.mentions, imageDocIds }, null));
      await draft.save();
    } catch (error) {
      console.warn("[useCreateAction] commentaire non publié", error);
      return comments.slice(index);
    }
  }
  return [];
}

/** Clôture de l'hôte après la création : un refus ne l'annule pas. Renvoie le message du refus. */
async function completeCreated(action: Action, complete: HostCompleteAction, at?: number): Promise<string | null> {
  const fallback = "Action non terminée";
  if (!action.id) return fallback;
  try {
    await (at !== undefined ? complete(action.id, { at }) : complete(action.id));
    return null;
  } catch (error) {
    console.warn("[useCreateAction] action non terminée", error);
    return error instanceof Error && error.message ? error.message : fallback;
  }
}

/**
 * Hook : crée une action via l'API entity-oriented du SDK Cocolight.
 *
 * Flow :
 *  1. `ctx.project.action({...})` crée un draft `Action` lié au project parent.
 *  2. `await action.save()` persiste : `parentId` / `parentType` sont injectés automatiquement
 *     depuis l'entité parente, et `action.id` est peuplé via le `content.id` de la réponse
 *     serveur (cf. `Action._add()` SDK).
 *  3. `timeSharing` puis les sous-tâches saisies (`pushSubtasks`) s'écrivent par chemin.
 *  4. Les commentaires saisis sont publiés sur l'action (`postComments`).
 *  5. « done » avec `complete` : créée à faire, close par l'hôte en dernier (`completeCreated`).
 *  6. On retourne `action.id`.
 *
 * Toast et invalidation gérés par `createActionMutation` (factory).
 */
export const useCreateAction = createActionMutation<CreateActionParams, CreateActionResult>({
  action: async (ctx, params): Promise<CreateActionResult> => {
    if (!ctx.project) {
      throw new ActionContextError("milestone.errors.projectMissing");
    }
    return createProjectAction(ctx.project, params);
  },
  i18n: {
    successKey: "ActionsSection.toasts.actionCreated.title",
    errorKey: "ActionsSection.toasts.actionCreateFailed.title",
  },
  getSuccessParams: (params) => ({ name: params.name }),
});

/**
 * La création elle-même, sans toast ni invalidation : `useCreateAction` l'enveloppe, et un
 * appelant qui crée en série (ajout en lot sur un jalon, compact) l'enchaîne et rend compte
 * une seule fois.
 */
export async function createProjectAction(project: ActionParent, params: CreateActionParams): Promise<CreateActionResult> {
  const startDateIso = toIsoOrNull(params.startDate);
  const endDateIso = toIsoOrNull(params.endDate);
  const milestoneId = params.milestoneId?.trim() ?? "";
  const importance = params.importance?.trim() ?? "";
  const cleanedUsernames = (params.contributorUsernames ?? [])
    .map((u) => u.trim())
    .filter((u): u is string => u.length > 0);
  const cleanedTags = (params.tags ?? []).filter((tag) => tag && tag.length > 0);
  const completeByHost = params.status === "done" ? params.complete : undefined;

  const action = await project.action({
    name: params.name,
    status: completeByHost ? "todo" : params.status,
    credits: params.credits,
    ...(milestoneId ? { milestone: { milestoneId } } : {}),
    ...(startDateIso ? { startDate: startDateIso } : {}),
    ...(endDateIso ? { endDate: endDateIso } : {}),
    ...(cleanedTags.length > 0 ? { tags: cleanedTags } : {}),
    ...(cleanedUsernames.length > 0 ? { mentions: cleanedUsernames } : {}),
    ...(importance ? { importance } : {}),
    ...(typeof params.max === "number" ? { max: params.max } : {}),
    ...(typeof params.timeSpent === "number" ? { timeSpent: params.timeSpent } : {}),
  });
  await action.save();

  // `timeSharing` n'est pas dans le schéma de création : écrit après, par chemin.
  if (params.timeSharing && action.id) {
    await action.updateField("timeSharing", params.timeSharing);
  }

  // `tasks` n'est pas dans le schéma de création : ajout par chemin.
  const subtasksNotSaved = await pushSubtasks(action, params.subtasks ?? [], params.userId ?? "");
  const commentsNotPosted = await postComments(action, params.comments ?? []);
  // En dernier : la clôture de l'hôte lit le temps déclaré, sous-tâches cochées comprises.
  const notCompleted = completeByHost ? await completeCreated(action, completeByHost, params.statusAt) : null;

  return {
    actionId: action.id ?? "",
    ...(subtasksNotSaved > 0 ? { subtasksNotSaved } : {}),
    ...(commentsNotPosted.length > 0 ? { commentsNotPosted } : {}),
    ...(notCompleted ? { notCompleted } : {}),
  };
}

export { ActionContextError };

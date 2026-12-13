/**
 * Données de MyTime : seulement celles de l'utilisateur connecté, lues sur
 * les endpoints de compact (actions ouvertes, temps déclaré, heures validées,
 * tableau de bord d'une organisation) et ses organisations (SDK).
 *
 * Les messages des erreurs levées ici sont pour le débogage : l'interface affiche
 * son propre texte traduit (`error.title`).
 */
import { useCallback } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { useMutationWithToast } from "@/hooks/useMutationWithToast";
import { useT } from "@/hooks/useT";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { CompactWriteError } from "@/modules/compact/hooks/useCompactDashboard";
import { toDay } from "@/modules/compact/lib/compactDay";
import { toSlots } from "@/modules/compact/lib/dayGrid";
import { toHoursRows } from "@/modules/compact/lib/compactHours";
import { COMPACT_QUERY_KEYS } from "@/modules/compact/constants/queryKeys";
import { MYTIME_QUERY_KEYS } from "../constants/queryKeys";
import { isCompactDashboard, isOkResponse, num, okOrThrow, record, rows, str, type UnknownRecord } from "../lib/coerce";
import { allPages } from "../lib/pages";
import { periodBounds } from "../lib/period";
import { contextFromParents, directContext, toOrg, type CompactContext } from "../lib/selection";
import type { MyTimeAction, MyTimeMilestone, MyTimeOrg, MyTimeProject, MyTimeProjectHours, MyTimeSlotTarget } from "../types";

function useSession() {
  const { api, loading, me } = useCocolight();
  return { api, me, userId: me?.id ?? "", ready: !loading && !!api && !!me?.id };
}

/**
 * Organisations dont l'utilisateur est membre (les « contextes »), TOUTES : pages de 100 suivies
 * jusqu'au bout (`allPages`). Dédoublonnées par id, au cas où deux pages se chevauchent.
 * `enabled: false` sur le site d'une organisation : MyTime y est fixé, la liste ne sert pas.
 */
export function useMyOrganizations({ enabled = true }: { enabled?: boolean } = {}) {
  const { me, userId, ready } = useSession();
  return useQuery({
    queryKey: MYTIME_QUERY_KEYS.ORGANIZATIONS(userId),
    queryFn: async (): Promise<MyTimeOrg[]> => {
      const all = await allPages(await me!.getOrganizations({ indexMin: 0, indexStep: 100 }));
      const byId = new Map(all.map((org) => toOrg(org)).filter((org) => org.id).map((org) => [org.id, org]));
      return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
    },
    enabled: ready && enabled,
    staleTime: 5 * 60_000,
  });
}

/**
 * Tableau de bord compact d'un contexte : ses projets actifs, sa communauté. Une organisation
 * d'ordinaire ; le projet lui-même sur le site d'un projet (MyTime y est centré sur lui).
 */
export function useContextDashboard(contextId: string | null, contextType: "organizations" | "projects" = "organizations") {
  const { api, userId, ready } = useSession();
  return useQuery({
    queryKey: MYTIME_QUERY_KEYS.DASHBOARD(userId, contextId),
    queryFn: async () => {
      const raw = await api!.endpointApi.compactDashboard({ contextId: contextId!, contextType });
      const res = okOrThrow(raw, "Context unavailable");
      if (!isCompactDashboard(res)) throw new Error("Unexpected compact dashboard");
      return res;
    },
    enabled: ready && !!contextId,
    staleTime: 60_000,
  });
}

function toAction(a: UnknownRecord): MyTimeAction {
  return {
    actionId: str(a.actionId),
    name: str(a.name),
    parentId: str(a.parentId),
    parentType: str(a.parentType) || "projects",
    parentName: str(a.parentName),
    milestoneId: str(a.milestoneId),
    milestoneName: str(a.milestoneName),
    minutes: num(a.minutes),
    tasks: rows(a.tasks).map((t) => ({ taskId: str(t.taskId), name: str(t.task), checked: t.checked === true, minutes: num(t.minutes) })),
  };
}

/**
 * Actions ouvertes de l'utilisateur : `all` (où il travaille), ou la file
 * `next` (celles qu'il a prévues) pour proposer le « Demain » du scrum.
 */
export function useMyActions(filter: "all" | "next" = "all") {
  const { api, userId, ready } = useSession();
  return useQuery({
    queryKey: MYTIME_QUERY_KEYS.ACTIONS(userId, filter),
    queryFn: async () => rows(okOrThrow(await api!.endpointApi.getMyInProgressActions({ userId, filter }), "Actions unavailable").actions).map(toAction),
    enabled: ready,
    staleTime: 30_000,
  });
}

/**
 * Retouche la liste des actions dès le geste (`lib/optimistic.ts`), avant que l'écriture
 * aboutisse : la carte change sur place au lieu d'attendre la relecture. Renvoie de quoi
 * annuler si l'écriture échoue : relire la liste, plutôt que restaurer une copie qu'une
 * autre retouche aurait rendue périmée.
 */
export function useRetouchActions() {
  const queryClient = useQueryClient();
  const { userId } = useSession();
  return useCallback(
    (change: (actions: MyTimeAction[]) => MyTimeAction[]) => {
      const queryKey = MYTIME_QUERY_KEYS.ACTIONS(userId, "all");
      // Une relecture déjà en vol rapporterait l'ancien état par-dessus la retouche.
      void queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<MyTimeAction[]>(queryKey, (actions) => (actions ? change(actions) : actions));
      return () => void queryClient.invalidateQueries({ queryKey });
    },
    [queryClient, userId],
  );
}

/** Temps déclaré sur les `days` derniers jours (1 = aujourd'hui). */
export function useMyPeriod(days: number) {
  const { api, userId, ready } = useSession();
  // Bornes au jour près : la clé reste la même tout le jour, elle change à minuit.
  const bounds = periodBounds(days);
  return useQuery({
    queryKey: MYTIME_QUERY_KEYS.PERIOD(userId, bounds.from, bounds.to),
    // `personal` : le temps des actions sans organisation ni projet compte aussi (projectName vide).
    queryFn: async () => toDay(okOrThrow(await api!.endpointApi.getTodayTimeSpent({ userId, ...bounds, personal: true }), "Time unavailable")),
    enabled: ready,
    staleTime: 30_000,
  });
}

/**
 * Jalons non clos du projet actif. Le contexte compact est l'organisation
 * choisie ; sous « Tous les contextes », le projet lui-même (l'utilisateur y
 * travaille, donc en est membre). Rien pour une organisation porteuse d'actions.
 */
export function useProjectMilestones(orgId: string | null, project: MyTimeProject | null) {
  const { api, userId, ready } = useSession();
  const isProject = project?.type === "projects";
  const contextId = orgId ?? project?.id ?? "";
  return useQuery({
    queryKey: MYTIME_QUERY_KEYS.MILESTONES(userId, contextId, project?.id ?? null),
    queryFn: async (): Promise<MyTimeMilestone[]> => {
      const res = okOrThrow(
        await api!.endpointApi.compactMilestones({ contextId, contextType: orgId ? "organizations" : "projects", projectId: project!.id }),
        "Milestones unavailable",
      );
      return rows(res.milestones).map((m) => ({ id: str(m.id), name: str(m.name) })).filter((m) => m.id);
    },
    enabled: ready && isProject && !!contextId,
    staleTime: 60_000,
  });
}

/** Heures validées de l'utilisateur, par projet (tous contextes). */
export function useMyProjectHours() {
  const { api, userId, ready } = useSession();
  return useQuery({
    queryKey: MYTIME_QUERY_KEYS.HOURS(userId),
    queryFn: async (): Promise<MyTimeProjectHours[]> => {
      const res = await api!.endpointApi.getDoneHoursByUser({ userId });
      return toHoursRows(record(res).projects, "projects");
    },
    enabled: ready,
    staleTime: 60_000,
  });
}

/**
 * Créneaux posés par l'utilisateur entre `from` et `to` (secondes) : l'horaire affiché sur
 * chaque tâche, les points du calendrier, la journée du panneau d'horaire et l'écran Agenda.
 * `keepPrevious` : en changeant de période, l'ancienne liste reste affichée le temps de lire
 * la nouvelle (à l'appelant de n'en montrer que ce qui tombe dans la période).
 */
export function useMySlots(from: number, to: number, { keepPrevious = false }: { keepPrevious?: boolean } = {}) {
  const { api, userId, ready } = useSession();
  return useQuery({
    queryKey: MYTIME_QUERY_KEYS.SLOTS(userId, from, to),
    queryFn: async () => toSlots(okOrThrow(await api!.endpointApi.getDaySlots({ from, to, userId }), "Slots unavailable").slots),
    enabled: ready,
    staleTime: 30_000,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  });
}

type ParentRef = Pick<MyTimeAction, "parentId" | "parentType">;

/**
 * Contexte compact d'une écriture (`compact/done`, `compact/slot`) : ces endpoints exigent
 * que le parent de l'action soit l'organisation du contexte ou l'un de ses projets. Décidé
 * sans lecture quand c'est possible (`directContext`), sinon depuis les parents du projet.
 */
function useCompactContext(selectedOrgId: string | null, orgIds: readonly string[]) {
  const { me, userId } = useSession();
  return async (action: ParentRef): Promise<CompactContext> => {
    const direct = directContext(action, selectedOrgId, userId);
    if (direct) return direct;
    const project = await me!.project({ id: action.parentId }).catch(() => null);
    return contextFromParents(action.parentId, Object.keys(record(getServerData(project).parent)), orgIds);
  };
}

/** Refus de `compact/done` qui ont leur message traduit (`errors.<code>`). */
const COMPLETE_ERROR_CODES = ["noTime", "alreadyDone", "forbidden", "outOfScope", "notFound"] as const;
type CompleteErrorCode = (typeof COMPLETE_ERROR_CODES)[number];
const isCompleteErrorCode = (code: string | null): code is CompleteErrorCode => COMPLETE_ERROR_CODES.some((c) => c === code);

/**
 * Termine une action par `compact/done`, dans son contexte compact (cf. `useCompactContext`).
 * Le toast d'erreur titre « non terminée » ; sa description dit pourquoi, traduite pour les
 * refus connus du backend, sinon son message brut.
 */
export function useCompleteMyAction(selectedOrgId: string | null, orgIds: readonly string[]) {
  const t = useT("modules/mytime");
  const { api } = useSession();
  const contextOf = useCompactContext(selectedOrgId, orgIds);

  // `at` : date de la clôture (fin du créneau passé, cf. `completionAt`) ; absent, maintenant.
  return useMutationWithToast<void, { action: Pick<MyTimeAction, "actionId" | "parentId" | "parentType">; at?: number }>({
    mutationFn: async ({ action, at }) => {
      const context = await contextOf(action);
      const raw = await api!.endpointApi.compactDone({ ...context, actionId: action.actionId, pageUrl: window.location.href, ...(at !== undefined ? { at } : {}) });
      if (isOkResponse(raw)) return;
      const refusal = record(raw);
      const code = str(refusal.code) || null;
      if (isCompleteErrorCode(code)) throw new Error(t(`errors.${code}`));
      // Sans message du backend, description vide : le titre (`errors.generic`) suffit.
      throw new CompactWriteError(str(refusal.error), code);
    },
    successKey: "track.completed",
    errorKey: "errors.generic",
    namespace: "modules/mytime",
    invalidateQueries: [MYTIME_QUERY_KEYS.ALL_PREFIX(), COMPACT_QUERY_KEYS.ALL_PREFIX()],
  });
}

/**
 * Pose une action (sans sous-tâche) ou une sous-tâche sur une plage horaire, par `compact/slot`
 * SANS `place` : les dates s'écrivent et la durée de la plage devient son temps déclaré — le
 * panneau la règle justement sur ce temps. Ne coche rien : cocher reste un geste explicite.
 */
export function useSetMySlot(selectedOrgId: string | null, orgIds: readonly string[]) {
  const { api } = useSession();
  const contextOf = useCompactContext(selectedOrgId, orgIds);

  return useMutationWithToast<void, { target: Pick<MyTimeSlotTarget, "actionId" | "taskId" | "parentId" | "parentType">; startAt: number; endAt: number }>({
    mutationFn: async ({ target, startAt, endAt }) => {
      const context = await contextOf(target);
      const raw = await api!.endpointApi.compactSlot({ ...context, actionId: target.actionId, ...(target.taskId ? { taskId: target.taskId } : {}), startAt, endAt });
      // Sans message du backend, description vide : le titre (`slot.saveFailed`) suffit.
      okOrThrow(raw, "");
    },
    successKey: "slot.saved",
    errorKey: "slot.saveFailed",
    namespace: "modules/mytime",
    // La grille « Ma journée » de compact lit les mêmes créneaux.
    invalidateQueries: [MYTIME_QUERY_KEYS.ALL_PREFIX(), COMPACT_QUERY_KEYS.ALL_PREFIX()],
  });
}

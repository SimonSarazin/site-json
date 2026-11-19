/**
 * Données de MyTime : seulement celles de l'utilisateur connecté, lues sur
 * les endpoints de compact (actions ouvertes, temps déclaré, heures validées,
 * tableau de bord d'une organisation) et ses organisations (SDK).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { CompactWriteError } from "@/modules/compact/hooks/useCompactDashboard";
import { toDay } from "@/modules/compact/lib/compactDay";
import { toHoursRows } from "@/modules/compact/lib/compactHours";
import type { CompactDashboardData } from "@/modules/compact/types";
import { periodBounds } from "../lib/period";
import type { MyTimeAction, MyTimeMilestone, MyTimeOrg, MyTimeProject, MyTimeProjectHours } from "../types";

export const MYTIME_KEY = "mytime";

type Ok = { result: true } & Record<string, unknown>;

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const rows = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

function ok(raw: unknown, fallback: string): Ok {
  if (raw && (raw as { result?: unknown }).result === true) return raw as Ok;
  const r = raw as { msg?: unknown; error?: unknown } | null;
  throw new Error(str(r?.msg ?? r?.error) || fallback);
}

function useSession() {
  const { api, loading, me } = useCocolight();
  return { api, me, userId: me?.id ?? "", ready: !loading && !!api && !!me?.id };
}

/** Organisations dont l'utilisateur est membre (les « contextes »). */
export function useMyOrganizations() {
  const { me, userId, ready } = useSession();
  return useQuery({
    queryKey: [MYTIME_KEY, "orgs", userId],
    queryFn: async (): Promise<MyTimeOrg[]> => {
      const page = await me!.getOrganizations({ indexMin: 0, indexStep: 100 });
      return (page.results ?? [])
        .map((org) => {
          const data = getServerData(org);
          const raw = org as unknown as Record<string, unknown>;
          return {
            id: str(raw.id ?? data.id ?? data._id),
            name: str(raw.name ?? data.name),
            image: str(raw.profilThumbImageUrl ?? data.profilThumbImageUrl) || null,
          };
        })
        .filter((org) => org.id)
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    enabled: ready,
    staleTime: 5 * 60_000,
  });
}

/** Tableau de bord compact d'une organisation : ses projets actifs, sa communauté. */
export function useOrgDashboard(orgId: string | null) {
  const { api, ready } = useSession();
  return useQuery({
    queryKey: [MYTIME_KEY, "dashboard", orgId],
    queryFn: async () => {
      const raw = await api!.endpointApi.compactDashboard({ contextId: orgId!, contextType: "organizations" });
      return ok(raw, "Organisation indisponible") as unknown as CompactDashboardData;
    },
    enabled: ready && !!orgId,
    staleTime: 60_000,
  });
}

function toAction(a: Record<string, unknown>): MyTimeAction {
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
    queryKey: [MYTIME_KEY, "actions", userId, filter],
    queryFn: async () => rows(ok(await api!.endpointApi.getMyInProgressActions({ userId, filter }), "Actions indisponibles").actions).map(toAction),
    enabled: ready,
    staleTime: 30_000,
  });
}

/** Temps déclaré sur les `days` derniers jours (1 = aujourd'hui). */
export function useMyPeriod(days: number) {
  const { api, userId, ready } = useSession();
  const bounds = periodBounds(days);
  return useQuery({
    queryKey: [MYTIME_KEY, "period", userId, bounds.from, bounds.to],
    queryFn: async () => toDay(ok(await api!.endpointApi.getTodayTimeSpent({ userId, ...bounds }), "Temps indisponible")),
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
  const { api, ready } = useSession();
  const isProject = project?.type === "projects";
  const contextId = orgId ?? project?.id ?? "";
  return useQuery({
    queryKey: [MYTIME_KEY, "milestones", contextId, project?.id ?? null],
    queryFn: async (): Promise<MyTimeMilestone[]> => {
      const res = ok(
        await api!.endpointApi.compactMilestones({ contextId, contextType: orgId ? "organizations" : "projects", projectId: project!.id }),
        "Jalons indisponibles",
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
    queryKey: [MYTIME_KEY, "hours", userId],
    queryFn: async (): Promise<MyTimeProjectHours[]> => {
      const res = await api!.endpointApi.getDoneHoursByUser({ userId });
      return toHoursRows((res as { projects?: unknown })?.projects, "projects");
    },
    enabled: ready,
    staleTime: 60_000,
  });
}

/**
 * Contexte compact d'une action : `compact/done` exige que son parent soit
 * l'organisation du contexte ou l'un de ses projets, et y verse les crédits.
 * L'organisation sélectionnée d'abord ; sinon celle qui porte le projet, parmi
 * les organisations de l'utilisateur ; à défaut le projet lui-même.
 */
export function useCompleteMyAction(selectedOrgId: string | null, orgIds: readonly string[]) {
  const { api, me } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ action }: { action: Pick<MyTimeAction, "actionId" | "parentId" | "parentType"> }) => {
      let context: { contextId: string; contextType: "organizations" | "projects" };
      if (action.parentType === "organizations") {
        context = { contextId: action.parentId, contextType: "organizations" };
      } else if (selectedOrgId) {
        context = { contextId: selectedOrgId, contextType: "organizations" };
      } else {
        const project = await me!.project({ id: action.parentId }).catch(() => null);
        const parents = Object.keys((getServerData(project).parent as Record<string, unknown> | undefined) ?? {});
        const orgId = parents.find((id) => orgIds.includes(id));
        context = orgId ? { contextId: orgId, contextType: "organizations" } : { contextId: action.parentId, contextType: "projects" };
      }
      const raw = (await api!.endpointApi.compactDone({ ...context, actionId: action.actionId, pageUrl: window.location.href })) as {
        result?: boolean;
        error?: string;
        code?: string;
      };
      if (raw?.result !== true) throw new CompactWriteError(raw?.error ?? "Action non terminée", raw?.code ?? null);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [MYTIME_KEY] });
      void queryClient.invalidateQueries({ queryKey: ["compact"] });
    },
  });
}

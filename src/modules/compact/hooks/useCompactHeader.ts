import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { toDay } from "../lib/compactDay";
import { toSlots } from "../lib/dayGrid";
import { dayBounds, toRendezVous } from "../lib/compactHeader";
import type { CompactDayProject, CompactHeaderData, CompactHeaderWidget, CompactMyPayments, CompactPayable, CompactPromise, CompactQueueAction, CompactSlot, CompactToTest } from "../types";

/** Fenêtre des pastilles « À payer » et « À tester » (défaut legacy : 120 jours). */
const WINDOW_DAYS = 120;

type Ok = { result: true } & Record<string, unknown>;

/** `{result:false}` ⇒ pas de pastille : le legacy la masque, on fait pareil (null). */
function okOrNull(response: unknown): Ok | null {
  return response && (response as { result?: unknown }).result === true ? (response as Ok) : null;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const rows = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

/**
 * Données des pastilles de l'en-tête. `scopeProjectId` recentre les pastilles
 * financières et la file de test sur le projet sélectionné, comme le legacy.
 * Chaque pastille a sa requête : l'échec de l'une n'empêche pas les autres.
 */
export function useCompactHeader(scopeProjectId: string | null): CompactHeaderData {
  const { api, loading, me } = useCocolight();
  const userId = me?.id ?? "";
  const enabled = !loading && !!api && !!userId;
  const scope = scopeProjectId ? { projectId: scopeProjectId } : {};

  const [promises, payables, toTest, today, rendezVous] = useQueries({
    queries: [
      {
        queryKey: ["compact", "header", "promises", userId, scopeProjectId],
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getMyPromises(scope));
          if (!res) return null;
          return {
            totalRemaining: num(res.totalRemaining),
            totalEngaged: num(res.totalEngaged),
            totalPaid: num(res.totalPaid),
            items: rows(res.promises).map((p) => ({
              answerId: String(p.answerId ?? ""),
              projectId: String(p.projectId ?? ""),
              projectName: String(p.projectName ?? ""),
              financerName: String(p.financerName ?? ""),
              poste: String(p.poste ?? ""),
              engaged: num(p.engaged),
              paid: num(p.paid),
              pending: num(p.pending),
              remaining: num(p.remaining),
            })) as CompactPromise[],
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ["compact", "header", "payables", userId, scopeProjectId],
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getMyPayables({ days: WINDOW_DAYS, ...scope }));
          if (!res) return null;
          return {
            totalRemaining: num(res.totalRemaining),
            totalCredits: num(res.totalCredits),
            totalPaid: num(res.totalPaid),
            count: num(res.count),
            days: num(res.days) || WINDOW_DAYS,
            items: rows(res.payables).map((p) => ({
              actionId: String(p.actionId ?? ""),
              actionName: String(p.actionName ?? ""),
              projectId: String(p.projectId ?? ""),
              projectName: String(p.projectName ?? ""),
              milestoneId: String(p.milestoneId ?? ""),
              milestoneName: String(p.milestoneName ?? ""),
              doneAt: Number.isFinite(Number(p.doneAt)) && p.doneAt !== null ? Number(p.doneAt) : null,
              credits: num(p.credits),
              paid: num(p.paid),
              pending: num(p.pending),
              remaining: num(p.remaining),
              contributors: rows(p.contributors).map((c) => ({
                id: String(c.id ?? ""),
                name: String(c.name ?? ""),
                due: num(c.due),
                paid: num(c.paid),
              })),
            })) as CompactPayable[],
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ["compact", "header", "totest", userId, scopeProjectId],
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getToTestActions({ days: WINDOW_DAYS, ...scope }));
          if (!res) return null;
          return {
            count: num(res.count),
            days: num(res.days) || WINDOW_DAYS,
            items: rows(res.actions).map((a) => ({
              actionId: String(a.actionId ?? ""),
              name: String(a.name ?? ""),
              projectId: String(a.projectId ?? ""),
              projectName: String(a.projectName ?? ""),
              milestoneName: String(a.milestoneName ?? ""),
              minutes: num(a.minutes),
              declaredBy: String(a.declaredBy ?? ""),
              waitingSince: num(a.waitingSince),
            })) as CompactToTest[],
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ["compact", "header", "today", userId],
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getTodayTimeSpent({ userId, ...dayBounds(new Date()) }));
          if (!res) return null;
          return {
            totalMinutes: num(res.totalMinutes),
            actionsCount: num(res.actionsCount),
            subtasksCount: num(res.subtasksCount),
            projects: rows(res.projects).map((p) => ({
              projectId: String(p.projectId ?? ""),
              projectName: String(p.projectName ?? ""),
              minutes: num(p.minutes),
              actionsCount: num(p.actionsCount),
            })) as CompactDayProject[],
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ["compact", "header", "rendezvous", userId],
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getRendezVous({ userId }));
          return res ? toRendezVous(res.actions) : null;
        },
        enabled,
        staleTime: 5 * 60_000,
      },
    ],
  });

  // Le legacy masque une pastille en échec ; ici on le signale, sinon une
  // requête cassée (schéma, droits…) passe pour une pastille vide.
  const errors: CompactHeaderData["errors"] = {};
  const all = { promises, payables, toTest, today, rendezVous };
  for (const [key, query] of Object.entries(all) as [CompactHeaderWidget, { error: Error | null }][]) {
    if (query.error) {
      errors[key] = query.error.message;
      console.error(`[compact] pastille ${key} :`, query.error);
    }
  }

  return {
    errors,
    promises: promises.data ?? null,
    payables: payables.data ?? null,
    toTest: toTest.data ?? null,
    today: today.data ?? null,
    rendezVous: rendezVous.data ?? null,
  };
}

/** Paiements reçus par l'utilisateur connecté ; chargés à l'ouverture de la fenêtre seulement. */
export function useMyPayments(open: boolean) {
  const { api, loading, me } = useCocolight();
  const userId = me?.id ?? "";

  return useQuery({
    queryKey: ["compact", "header", "mypayments", userId],
    queryFn: async (): Promise<CompactMyPayments> => {
      const raw = await api!.endpointApi.getMyPayments({ userId });
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "Paiements indisponibles");
      return {
        count: num(res.count),
        total: num(res.total),
        totalPending: num(res.totalPending),
        totalConfirmed: num(res.totalConfirmed),
        payments: rows(res.payments).map((p) => ({
          actionId: String(p.actionId ?? ""),
          actionName: String(p.actionName ?? ""),
          financerName: String(p.financerName ?? ""),
          amount: num(p.amount),
          type: String(p.type ?? ""),
          day: String(p.dateFormatted ?? "").slice(0, 10),
          pending: p.confirmation === "pending",
        })),
      };
    },
    enabled: open && !loading && !!api && !!userId,
    staleTime: 30_000,
  });
}

/** Une journée de l'utilisateur connecté (fenêtre « Ma journée ») ; chargée seulement quand elle est ouverte. */
export function useDay(open: boolean, date: Date) {
  const { api, loading, me } = useCocolight();
  const userId = me?.id ?? "";
  const bounds = dayBounds(date);

  return useQuery({
    queryKey: ["compact", "header", "day", userId, bounds.from],
    queryFn: async () => {
      const raw = await api!.endpointApi.getTodayTimeSpent({ userId, ...bounds });
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "Journée indisponible");
      return toDay(res);
    },
    enabled: open && !loading && !!api && !!userId,
    staleTime: 30_000,
  });
}

/** Créneaux de la grille horaire pour un jour (session : la journée de l'utilisateur connecté). */
export function useDaySlots(open: boolean, date: Date) {
  const { api, loading, me } = useCocolight();
  const userId = me?.id ?? "";
  const bounds = dayBounds(date);

  return useQuery({
    queryKey: ["compact", "header", "slots", userId, bounds.from],
    queryFn: async () => {
      const raw = await api!.endpointApi.getDaySlots(bounds);
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "Créneaux indisponibles");
      return toSlots(res.slots);
    },
    enabled: open && !loading && !!api && !!userId,
    staleTime: 30_000,
  });
}

/**
 * Déplace ou redimensionne un créneau. Rafraîchit ensuite tout ce qui lit le
 * temps passé : la grille, le relevé du jour et la pastille « Aujourd'hui ».
 */
export function useMoveSlot() {
  const { api, contextId, contextType } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ slot, startAt, endAt }: { slot: CompactSlot; startAt: number; endAt: number }) => {
      const raw = await api!.endpointApi.compactSlot({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
        actionId: slot.actionId,
        ...(slot.taskId ? { taskId: slot.taskId } : {}),
        startAt,
        endAt,
      });
      if (!okOrNull(raw)) throw new Error((raw as { error?: string } | null)?.error ?? "Créneau non enregistré");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["compact", "header"] });
    },
  });
}

/**
 * Files « En cours » et « Next » de « Ma journée » (utilisateur connecté).
 * Elles ne dépendent pas du jour consulté : chargées une fois à l'ouverture.
 */
export function useDayQueues(open: boolean) {
  const { api, loading, me } = useCocolight();
  const userId = me?.id ?? "";
  const enabled = open && !loading && !!api && !!userId;

  const [tracking, next] = useQueries({
    queries: (["tracking", "next"] as const).map((filter) => ({
      queryKey: ["compact", "header", "queue", userId, filter],
      queryFn: async (): Promise<CompactQueueAction[]> => {
        const raw = await api!.endpointApi.getMyInProgressActions({ filter });
        const res = okOrNull(raw);
        if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "File indisponible");
        return rows(res.actions).map((a) => ({
          actionId: String(a.actionId ?? ""),
          name: String(a.name ?? ""),
          parentName: String(a.parentName ?? ""),
          milestoneName: String(a.milestoneName ?? ""),
          minutes: num(a.minutes),
          subtasksTotal: num(a.subtasksTotal),
          subtasksDone: num(a.subtasksDone),
        }));
      },
      enabled,
      staleTime: 30_000,
    })),
  });
  return { tracking, next };
}

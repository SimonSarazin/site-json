import { useQueries } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { dayBounds, toRendezVous } from "../lib/compactHeader";
import type { CompactDayProject, CompactHeaderData, CompactHeaderWidget, CompactPayable, CompactPromise, CompactToTest } from "../types";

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
            items: rows(res.promises).map((p) => ({
              answerId: String(p.answerId ?? ""),
              projectId: String(p.projectId ?? ""),
              projectName: String(p.projectName ?? ""),
              financerName: String(p.financerName ?? ""),
              poste: String(p.poste ?? ""),
              engaged: num(p.engaged),
              paid: num(p.paid),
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
            days: num(res.days) || WINDOW_DAYS,
            items: rows(res.payables).map((p) => ({
              actionId: String(p.actionId ?? ""),
              actionName: String(p.actionName ?? ""),
              projectName: String(p.projectName ?? ""),
              doneAtFormatted: String(p.doneAtFormatted ?? ""),
              credits: num(p.credits),
              paid: num(p.paid),
              remaining: num(p.remaining),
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
              projectName: String(a.projectName ?? ""),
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

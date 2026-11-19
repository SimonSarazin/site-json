import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { toDay } from "../lib/compactDay";
import { toFinIndex } from "../lib/compactFinance";
import { toPayoutSheet, type PayoutSheet } from "../lib/compactPayables";
import { toSlots } from "../lib/dayGrid";
import { dayBounds, toRendezVous } from "../lib/compactHeader";
import type { CompactDayProject, CompactHeaderData, CompactHeaderWidget, CompactMyPayment, CompactMyPayments, CompactPayable, CompactPickerAction, CompactPromise, CompactQueueAction, CompactSlot, CompactToTest } from "../types";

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
              financerId: String(p.financerId ?? ""),
              target: {
                answerId: String(p.answerId ?? ""),
                depenseKey: String(p.depenseKey ?? ""),
                finkey: String(p.finkey ?? ""),
                finIndex: toFinIndex(p.finIndex),
              },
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
              parentType: String(a.projectType ?? "") || "projects",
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
          invoiceId: String(p.invoiceId ?? ""),
          day: String(p.dateFormatted ?? "").slice(0, 10),
          pending: p.confirmation === "pending",
        })),
      };
    },
    enabled: open && !loading && !!api && !!userId,
    staleTime: 30_000,
  });
}

/**
 * Le bénéficiaire reconnaît avoir reçu un paiement en attente : le backend le
 * passe à « validated » et déduit les crédits gagnés du portefeuille de ce
 * contexte (la clé sous laquelle `compact/done` les avait ajoutés).
 * Rafraîchit la liste et la pastille « Mes crédits ».
 */
export function useValidateMyPayment() {
  const { api, contextId } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ actionId, invoiceId }: Pick<CompactMyPayment, "actionId" | "invoiceId">) => {
      const raw = await api!.endpointApi.validateMyPayment({ actionId, invoiceId, ...(contextId ? { costumId: contextId } : {}) });
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "Validation impossible");
      return { creditsDeducted: num(res.creditsDeducted) };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["compact"] });
    },
  });
}

/**
 * Une journée (fenêtre « Ma journée ») : celle de `personId` quand la
 * communauté est focalisée sur quelqu'un, sinon celle de l'utilisateur
 * connecté ; chargée seulement quand la fenêtre est ouverte.
 */
export function useDay(open: boolean, date: Date, personId: string | null = null) {
  const { api, loading, me } = useCocolight();
  const userId = personId ?? me?.id ?? "";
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

/** Créneaux de la grille horaire pour un jour, de `personId` ou de l'utilisateur connecté (cf. useDay). */
export function useDaySlots(open: boolean, date: Date, personId: string | null = null) {
  const { api, loading, me } = useCocolight();
  const userId = personId ?? me?.id ?? "";
  const bounds = dayBounds(date);

  return useQuery({
    queryKey: ["compact", "header", "slots", userId, bounds.from],
    queryFn: async () => {
      const raw = await api!.endpointApi.getDaySlots({ ...bounds, userId });
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "Créneaux indisponibles");
      return toSlots(res.slots);
    },
    enabled: open && !loading && !!api && !!userId,
    staleTime: 30_000,
  });
}

/**
 * Créneaux d'une période (jour, semaine, mois) sur les projets donnés, tous contributeurs confondus :
 * le calendrier de l'équipe (même endpoint que la grille de « Ma journée »,
 * périmètre par projets comme le legacy).
 */
export function useTeamSlots(open: boolean, bounds: { from: number; to: number }, projectIds: string[]) {
  const { api, loading, me } = useCocolight();

  return useQuery({
    queryKey: ["compact", "header", "teamslots", bounds.from, bounds.to, projectIds],
    queryFn: async () => {
      const raw = await api!.endpointApi.getDaySlots({ ...bounds, projectIds });
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "Créneaux indisponibles");
      return toSlots(res.slots);
    },
    enabled: open && !loading && !!api && !!me && projectIds.length > 0,
    staleTime: 30_000,
    // D'une période à l'autre, la grille garde l'ancienne le temps de charger la nouvelle.
    placeholderData: keepPreviousData,
  });
}

/**
 * Déplace ou redimensionne un créneau, ou pose sur la grille une action venue
 * des files (`place`) ou une de ses sous-tâches (`declare` : le serveur la coche
 * si le créneau est écoulé et le renvoie dans `declared`). Rafraîchit ensuite tout ce qui lit le temps passé : la
 * grille, le relevé du jour, les files, le sélecteur et la pastille « Aujourd'hui ».
 */
export function useMoveSlot() {
  const { api, contextId, contextType } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      slot,
      startAt,
      endAt,
      place = false,
      declare = false,
    }: {
      slot: Pick<CompactSlot, "actionId" | "taskId">;
      startAt: number;
      endAt: number;
      place?: boolean;
      declare?: boolean;
    }): Promise<{ declared: boolean }> => {
      const raw = await api!.endpointApi.compactSlot({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
        actionId: slot.actionId,
        ...(slot.taskId ? { taskId: slot.taskId } : {}),
        startAt,
        endAt,
        // Pose depuis une file : les dates seulement, le temps déclaré reste.
        ...(place ? { place: true } : {}),
        ...(declare ? { declare: true } : {}),
      });
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { error?: string } | null)?.error ?? "Créneau non enregistré");
      return { declared: (res as { declared?: unknown }).declared === true };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["compact", "header"] });
    },
  });
}

/** Retire un créneau de la grille (dates de la sous-tâche ou de l'action effacées), puis relit comme `useMoveSlot`. */
export function useRemoveSlot() {
  const { api, contextId, contextType } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slot: Pick<CompactSlot, "actionId" | "taskId" | "startAt" | "endAt">) => {
      const raw = await api!.endpointApi.compactSlot({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
        actionId: slot.actionId,
        ...(slot.taskId ? { taskId: slot.taskId } : {}),
        // Exigées par le contrat, ignorées au retrait.
        startAt: slot.startAt,
        endAt: slot.endAt,
        remove: true,
      });
      if (!okOrNull(raw)) throw new Error((raw as { error?: string } | null)?.error ?? "Créneau non retiré");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["compact", "header"] });
    },
  });
}

/**
 * Files « En cours » et « Next » de « Ma journée », de `personId` ou de
 * l'utilisateur connecté (cf. useDay). Elles ne dépendent pas du jour
 * consulté : chargées une fois à l'ouverture.
 */
export function useDayQueues(open: boolean, personId: string | null = null) {
  const { api, loading, me } = useCocolight();
  const userId = personId ?? me?.id ?? "";
  const enabled = open && !loading && !!api && !!userId;

  const [tracking, next] = useQueries({
    queries: (["tracking", "next"] as const).map((filter) => ({
      queryKey: ["compact", "header", "queue", userId, filter],
      queryFn: async (): Promise<CompactQueueAction[]> => {
        const raw = await api!.endpointApi.getMyInProgressActions({ userId, filter });
        const res = okOrNull(raw);
        if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "File indisponible");
        return rows(res.actions).map((a) => ({
          actionId: String(a.actionId ?? ""),
          name: String(a.name ?? ""),
          parentId: String(a.parentId ?? ""),
          parentType: String(a.parentType ?? "") || "projects",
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

/**
 * « Ajouter à ma journée » : toutes les actions ouvertes de l'utilisateur
 * connecté (contributeur, auteur ou créateur — celles que compact/slot accepte
 * de poser), avec leurs sous-tâches, restreintes aux projets du tableau de
 * bord (`scopeIds`) : le serveur refuse une action hors contexte.
 */
export function useMyOpenActions(open: boolean, scopeIds: readonly string[]) {
  const { api, loading, me } = useCocolight();
  const userId = me?.id ?? "";

  const query = useQuery({
    queryKey: ["compact", "header", "queue", userId, "all"],
    queryFn: async (): Promise<CompactPickerAction[]> => {
      const raw = await api!.endpointApi.getMyInProgressActions({ userId, filter: "all" });
      const res = okOrNull(raw);
      if (!res) throw new Error((raw as { msg?: string } | null)?.msg ?? "Actions indisponibles");
      return rows(res.actions).map((a) => ({
        actionId: String(a.actionId ?? ""),
        name: String(a.name ?? ""),
        parentId: String(a.parentId ?? ""),
        parentName: String(a.parentName ?? ""),
        milestoneName: String(a.milestoneName ?? ""),
        minutes: num(a.minutes),
        tasks: rows(a.tasks).map((task) => ({
          taskId: String(task.taskId ?? ""),
          name: String(task.task ?? ""),
          checked: task.checked === true,
          minutes: num(task.minutes),
        })),
      }));
    },
    enabled: open && !loading && !!api && !!userId,
    staleTime: 30_000,
  });
  const scope = new Set(scopeIds);
  return { ...query, data: query.data?.filter((a) => scope.has(a.parentId)) };
}

/**
 * Feuille de virement d'un jalon (« Payer le jalon » dans « À payer ») :
 * qui payer, combien, sur quelles coordonnées. Les IBAN ne restent pas en
 * cache une fois la feuille fermée.
 */
export function useMilestonePayout(target: { projectId: string; milestoneId: string } | null) {
  const { api, loading, me } = useCocolight();

  return useQuery({
    queryKey: ["compact", "payout", target?.projectId, target?.milestoneId],
    queryFn: async (): Promise<PayoutSheet> => {
      const raw = (await api!.endpointApi.getMilestonePayout({ project: target!.projectId, milestoneId: target!.milestoneId })) as Record<string, unknown> | null;
      if (!raw || raw.success !== 1) throw new Error(String(raw?.msg ?? raw?.error ?? "Feuille de virement indisponible"));
      return toPayoutSheet(raw);
    },
    enabled: !!target && !loading && !!api && !!me,
    staleTime: 0,
    gcTime: 0,
  });
}

export type PayMilestoneResult =
  | { status: "paid"; sheet: PayoutSheet; msg: string }
  | { status: "needsForce"; available: number; requested: number };

/**
 * Paie un jalon : un versement par contributeur restant à payer. Sans
 * `force`, le serveur refuse quand le jalon a reçu moins que le total — on le
 * rend pour faire confirmer. Les virements, eux, restent à faire : la feuille
 * renvoyée garde montants et coordonnées.
 */
export function usePayMilestone() {
  const { api } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId, milestoneId, force = false }: { projectId: string; milestoneId: string; force?: boolean }): Promise<PayMilestoneResult> => {
      const raw = (await api!.endpointApi.payMilestone({
        project: projectId,
        milestoneId,
        payment_type: "manual",
        ...(force ? { force: 1 } : {}),
      })) as Record<string, unknown> | null;
      if (raw?.needsForce === 1) return { status: "needsForce", available: Number(raw.available) || 0, requested: Number(raw.requested) || 0 };
      if (!raw || raw.success !== 1) throw new Error(String(raw?.msg ?? raw?.error ?? "Paiement du jalon échoué"));
      return { status: "paid", sheet: toPayoutSheet(raw), msg: String(raw.msg ?? "") };
    },
    onSettled: () => {
      // « À payer », les actions (payé / crédits), les jalons, le financement : tout bouge.
      void queryClient.invalidateQueries({ queryKey: ["compact"], predicate: (q) => q.queryKey[1] !== "payout" });
    },
  });
}

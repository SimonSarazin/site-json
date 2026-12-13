import { useEffect } from "react";
import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { useMutationWithToast } from "@/hooks/useMutationWithToast";
import { COMPACT_QUERY_KEYS } from "../constants/queryKeys";
import { toDay } from "../lib/compactDay";
import { toFinIndex } from "../lib/compactFinance";
import { toPayoutSheet, type PayoutSheet } from "../lib/compactPayables";
import { toSlots } from "../lib/dayGrid";
import { aapRecord, field, okRecord, records, refusal, settle, textField, toNumber, toText } from "../lib/apiResponse";
import { writeContext } from "../lib/compactContext";
import { invalidateActionWrite } from "../lib/invalidateAction";
import { dayBounds, toRendezVous } from "../lib/compactHeader";
import type { CompactDayProject, CompactHeaderData, CompactHeaderWidget, CompactMyPayment, CompactMyPayments, CompactPayable, CompactPickerAction, CompactPromise, CompactQueueAction, CompactSlot, CompactToTest } from "../types";

/** Fenêtre des pastilles « À payer » et « À tester » (défaut legacy : 120 jours). */
const WINDOW_DAYS = 120;

/** `{result:false}` ⇒ pas de pastille : le legacy la masque, on fait pareil (null). */
const okOrNull = okRecord;

const rows = records;

/**
 * Journal d'une pastille en échec : une ligne par erreur, quand elle survient — pas à chaque
 * rendu du tableau de bord (filtre, repli…), ce que ferait un `console.error` dans le rendu.
 */
function useLogWidgetError(key: CompactHeaderWidget, error: Error | null) {
  useEffect(() => {
    if (error) console.error(`[compact] pastille ${key} :`, error);
  }, [key, error]);
}

/** Pastilles d'en-tête, dans l'ordre d'affichage (clés de `CompactHeaderData["errors"]`). */
const HEADER_WIDGETS: readonly CompactHeaderWidget[] = ["promises", "payables", "toTest", "today", "rendezVous"];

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
        queryKey: COMPACT_QUERY_KEYS.PROMISES(userId, scopeProjectId),
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getMyPromises(scope));
          if (!res) return null;
          return {
            totalRemaining: toNumber(res.totalRemaining),
            totalEngaged: toNumber(res.totalEngaged),
            totalPaid: toNumber(res.totalPaid),
            items: rows(res.promises).map((p): CompactPromise => ({
              answerId: toText(p.answerId),
              financerId: toText(p.financerId),
              target: {
                answerId: toText(p.answerId),
                depenseKey: toText(p.depenseKey),
                finkey: toText(p.finkey),
                finIndex: toFinIndex(p.finIndex),
              },
              projectId: toText(p.projectId),
              projectName: toText(p.projectName),
              financerName: toText(p.financerName),
              poste: toText(p.poste),
              engaged: toNumber(p.engaged),
              paid: toNumber(p.paid),
              pending: toNumber(p.pending),
              remaining: toNumber(p.remaining),
            })),
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: COMPACT_QUERY_KEYS.PAYABLES(userId, scopeProjectId),
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getMyPayables({ days: WINDOW_DAYS, ...scope }));
          if (!res) return null;
          return {
            totalRemaining: toNumber(res.totalRemaining),
            totalCredits: toNumber(res.totalCredits),
            totalPaid: toNumber(res.totalPaid),
            count: toNumber(res.count),
            days: toNumber(res.days) || WINDOW_DAYS,
            items: rows(res.payables).map((p): CompactPayable => ({
              actionId: toText(p.actionId),
              actionName: toText(p.actionName),
              projectId: toText(p.projectId),
              projectName: toText(p.projectName),
              milestoneId: toText(p.milestoneId),
              milestoneName: toText(p.milestoneName),
              doneAt: Number.isFinite(Number(p.doneAt)) && p.doneAt !== null ? Number(p.doneAt) : null,
              credits: toNumber(p.credits),
              paid: toNumber(p.paid),
              pending: toNumber(p.pending),
              remaining: toNumber(p.remaining),
              contributors: rows(p.contributors).map((c) => ({
                id: toText(c.id),
                name: toText(c.name),
                due: toNumber(c.due),
                paid: toNumber(c.paid),
              })),
            })),
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: COMPACT_QUERY_KEYS.TO_TEST(userId, scopeProjectId),
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getToTestActions({ days: WINDOW_DAYS, ...scope }));
          if (!res) return null;
          return {
            count: toNumber(res.count),
            days: toNumber(res.days) || WINDOW_DAYS,
            items: rows(res.actions).map((a): CompactToTest => ({
              actionId: toText(a.actionId),
              name: toText(a.name),
              projectId: toText(a.projectId),
              parentType: toText(a.projectType) || "projects",
              projectName: toText(a.projectName),
              milestoneName: toText(a.milestoneName),
              minutes: toNumber(a.minutes),
              declaredBy: toText(a.declaredBy),
              waitingSince: toNumber(a.waitingSince),
            })),
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: COMPACT_QUERY_KEYS.TODAY(userId),
        queryFn: async () => {
          const res = okOrNull(await api!.endpointApi.getTodayTimeSpent({ userId, ...dayBounds(new Date()) }));
          if (!res) return null;
          return {
            totalMinutes: toNumber(res.totalMinutes),
            actionsCount: toNumber(res.actionsCount),
            subtasksCount: toNumber(res.subtasksCount),
            projects: rows(res.projects).map((p): CompactDayProject => ({
              projectId: toText(p.projectId),
              projectName: toText(p.projectName),
              minutes: toNumber(p.minutes),
              actionsCount: toNumber(p.actionsCount),
            })),
          };
        },
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: COMPACT_QUERY_KEYS.RENDEZ_VOUS(userId),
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
  useLogWidgetError("promises", promises.error);
  useLogWidgetError("payables", payables.error);
  useLogWidgetError("toTest", toTest.error);
  useLogWidgetError("today", today.error);
  useLogWidgetError("rendezVous", rendezVous.error);
  const errors: CompactHeaderData["errors"] = {};
  const all: Record<CompactHeaderWidget, { error: Error | null }> = { promises, payables, toTest, today, rendezVous };
  for (const key of HEADER_WIDGETS) {
    const error = all[key].error;
    if (error) errors[key] = error.message;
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
    queryKey: COMPACT_QUERY_KEYS.MY_PAYMENTS(userId),
    queryFn: async (): Promise<CompactMyPayments> => {
      const raw = await api!.endpointApi.getMyPayments({ userId });
      const res = okOrNull(raw);
      if (!res) throw new Error(refusal(raw, "Paiements indisponibles"));
      return {
        count: toNumber(res.count),
        total: toNumber(res.total),
        totalPending: toNumber(res.totalPending),
        totalConfirmed: toNumber(res.totalConfirmed),
        payments: rows(res.payments).map((p) => ({
          actionId: toText(p.actionId),
          actionName: toText(p.actionName),
          financerName: toText(p.financerName),
          amount: toNumber(p.amount),
          type: toText(p.type),
          invoiceId: toText(p.invoiceId),
          day: toText(p.dateFormatted).slice(0, 10),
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

  return useMutationWithToast<{ creditsDeducted: number }, Pick<CompactMyPayment, "actionId" | "invoiceId">>({
    mutationFn: async ({ actionId, invoiceId }) => {
      const raw = await api!.endpointApi.validateMyPayment({ actionId, invoiceId, ...(contextId ? { costumId: contextId } : {}) });
      const res = okOrNull(raw);
      if (!res) throw new Error(refusal(raw, "Validation impossible"));
      return { creditsDeducted: toNumber(res.creditsDeducted) };
    },
    // Le message dit s'il y a eu des crédits déduits : l'appelant l'affiche.
    successKey: "credits.validated",
    silentSuccess: true,
    errorKey: "credits.validateFailed",
    invalidateQueries: [COMPACT_QUERY_KEYS.ALL_PREFIX()],
    namespace: "modules/compact",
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
    queryKey: COMPACT_QUERY_KEYS.DAY(me?.id ?? "", userId, bounds.from),
    queryFn: async () => {
      const raw = await api!.endpointApi.getTodayTimeSpent({ userId, ...bounds });
      const res = okOrNull(raw);
      if (!res) throw new Error(refusal(raw, "Journée indisponible"));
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
    queryKey: COMPACT_QUERY_KEYS.SLOTS(me?.id ?? "", userId, bounds.from),
    queryFn: async () => {
      const raw = await api!.endpointApi.getDaySlots({ ...bounds, userId });
      const res = okOrNull(raw);
      if (!res) throw new Error(refusal(raw, "Créneaux indisponibles"));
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
    queryKey: COMPACT_QUERY_KEYS.TEAM_SLOTS(me?.id ?? "", bounds.from, bounds.to, projectIds),
    queryFn: async () => {
      const raw = await api!.endpointApi.getDaySlots({ ...bounds, projectIds });
      const res = okOrNull(raw);
      if (!res) throw new Error(refusal(raw, "Créneaux indisponibles"));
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
 * si le créneau est écoulé et le renvoie dans `declared`). Relit ensuite tout ce qui montre
 * dates, coches ou temps de l'action, éditeur accosté compris (`invalidateActionWrite`).
 *
 * `useMutation` brut, pas `useMutationWithToast` : la grille (`DayGrid`, `MonthGrid`) signale
 * elle-même les échecs, différents selon le geste (glisser, poser), et un glisser réussi est
 * silencieux. La relecture suit aussi un échec : un refus vient souvent d'une grille périmée.
 */
export function useMoveSlot() {
  const { api, contextId, contextType, me } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      slot,
      startAt,
      endAt,
      place = false,
      declare = false,
    }: {
      /** `parentType` : une action personnelle s'écrit dans le contexte personnel (cf. `writeContext`). */
      slot: Pick<CompactSlot, "actionId" | "taskId"> & { parentType?: string };
      startAt: number;
      endAt: number;
      place?: boolean;
      declare?: boolean;
    }): Promise<{ declared: boolean }> => {
      const raw = await settle(
        api!.endpointApi.compactSlot({
          ...writeContext(slot.parentType, { contextId, contextType }, me?.id),
          actionId: slot.actionId,
          ...(slot.taskId ? { taskId: slot.taskId } : {}),
          startAt,
          endAt,
          // Pose depuis une file : les dates seulement, le temps déclaré reste.
          ...(place ? { place: true } : {}),
          ...(declare ? { declare: true } : {}),
        }),
      );
      const res = okOrNull(raw);
      if (!res) throw new Error(refusal(raw, "Créneau non enregistré"));
      return { declared: res.declared === true };
    },
    onSettled: (_data, _error, { slot }) => invalidateActionWrite(queryClient, slot.actionId),
  });
}

/**
 * Retire un créneau de la grille (dates de la sous-tâche ou de l'action effacées), puis relit
 * comme `useMoveSlot` ; brut pour la même raison : `DayGrid` signale l'échec du retrait.
 */
export function useRemoveSlot() {
  const { api, contextId, contextType, me } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slot: Pick<CompactSlot, "actionId" | "taskId" | "startAt" | "endAt" | "parentType">) => {
      const raw = await settle(
        api!.endpointApi.compactSlot({
          ...writeContext(slot.parentType, { contextId, contextType }, me?.id),
          actionId: slot.actionId,
          ...(slot.taskId ? { taskId: slot.taskId } : {}),
          // Exigées par le contrat, ignorées au retrait.
          startAt: slot.startAt,
          endAt: slot.endAt,
          remove: true,
        }),
      );
      if (!okOrNull(raw)) throw new Error(refusal(raw, "Créneau non retiré"));
    },
    onSettled: (_data, _error, slot) => invalidateActionWrite(queryClient, slot.actionId),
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
      queryKey: COMPACT_QUERY_KEYS.QUEUE(me?.id ?? "", userId, filter),
      queryFn: async (): Promise<CompactQueueAction[]> => {
        const raw = await api!.endpointApi.getMyInProgressActions({ userId, filter });
        const res = okOrNull(raw);
        if (!res) throw new Error(refusal(raw, "File indisponible"));
        return rows(res.actions).map((a) => ({
          actionId: toText(a.actionId),
          name: toText(a.name),
          parentId: toText(a.parentId),
          parentType: toText(a.parentType) || "projects",
          parentName: toText(a.parentName),
          milestoneName: toText(a.milestoneName),
          minutes: toNumber(a.minutes),
          subtasksTotal: toNumber(a.subtasksTotal),
          subtasksDone: toNumber(a.subtasksDone),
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
    queryKey: COMPACT_QUERY_KEYS.QUEUE(userId, userId, "all"),
    queryFn: async (): Promise<CompactPickerAction[]> => {
      const raw = await api!.endpointApi.getMyInProgressActions({ userId, filter: "all" });
      const res = okOrNull(raw);
      if (!res) throw new Error(refusal(raw, "Actions indisponibles"));
      return rows(res.actions).map((a) => ({
        actionId: toText(a.actionId),
        name: toText(a.name),
        parentId: toText(a.parentId),
        parentName: toText(a.parentName),
        milestoneName: toText(a.milestoneName),
        minutes: toNumber(a.minutes),
        tasks: rows(a.tasks).map((task) => ({
          taskId: toText(task.taskId),
          name: toText(task.task),
          checked: task.checked === true,
          minutes: toNumber(task.minutes),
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
    queryKey: COMPACT_QUERY_KEYS.PAYOUT(me?.id ?? "", target?.projectId, target?.milestoneId),
    queryFn: async (): Promise<PayoutSheet> => {
      const raw: unknown = await api!.endpointApi.getMilestonePayout({ project: target!.projectId, milestoneId: target!.milestoneId });
      const res = aapRecord(raw);
      if (!res) throw new Error(refusal(raw, "Feuille de virement indisponible"));
      return toPayoutSheet(res);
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
 *
 * `useMutation` brut, pas `useMutationWithToast` : un échec peut être partiel
 * (une partie des versements passée), il faut donc relire aussi après une
 * erreur ; et `needsForce` n'est ni un succès ni une erreur à annoncer.
 */
export function usePayMilestone() {
  const { api } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId, milestoneId, force = false }: { projectId: string; milestoneId: string; force?: boolean }): Promise<PayMilestoneResult> => {
      const raw: unknown = await api!.endpointApi.payMilestone({
        project: projectId,
        milestoneId,
        payment_type: "manual",
        ...(force ? { force: 1 } : {}),
      });
      if (field(raw, "needsForce") === 1) return { status: "needsForce", available: toNumber(field(raw, "available")), requested: toNumber(field(raw, "requested")) };
      const res = aapRecord(raw);
      if (!res) throw new Error(refusal(raw, "Paiement du jalon échoué"));
      return { status: "paid", sheet: toPayoutSheet(res), msg: textField(res, "msg") ?? "" };
    },
    onSettled: () => {
      // « À payer », les actions (payé / crédits), les jalons, le financement : tout bouge.
      void queryClient.invalidateQueries({ queryKey: COMPACT_QUERY_KEYS.ALL_PREFIX(), predicate: (q) => q.queryKey[1] !== COMPACT_QUERY_KEYS.PAYOUT_PREFIX()[1] });
    },
  });
}

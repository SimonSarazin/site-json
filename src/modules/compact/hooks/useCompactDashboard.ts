import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { actionsCriteria, isEmptyFocus } from "../lib/compactFocus";
import { toFinance } from "../lib/compactFinance";
import { toHoursRows } from "../lib/compactHours";
import type { CompactAction, CompactDashboardData, CompactFinance, CompactFocus, CompactMilestone, CompactNewsData, FinancerTarget } from "../types";

export const COMPACT_QUERY_KEYS = {
  DASHBOARD: (contextId: string | null) => ["compact", "dashboard", contextId] as const,
  ACTIONS: (contextId: string | null, focus: CompactFocus) => ["compact", "actions", contextId, focus] as const,
  MILESTONES: (contextId: string | null, projectId: string | null) => ["compact", "milestones", contextId, projectId] as const,
};

type Refusal = { result: false; error: string };

/** Le backend répond `{result:false, error}` pour un refus (non membre…) : on le lève en erreur. */
function unwrap<T extends { result: true }>(response: T | Refusal | { error: string }): T {
  if (!response || (response as { result?: unknown }).result !== true) {
    throw new Error((response as { error?: string })?.error || "Réponse invalide");
  }
  return response as T;
}

/**
 * Données de départ du tableau de bord pour l'entité du site. Ne part que pour
 * un utilisateur connecté : l'endpoint est réservé aux membres.
 */
export function useCompactDashboard() {
  const { api, loading, me, contextId, contextType } = useCocolight();
  const enabled = !loading && !!api && !!me && !!contextId && !!contextType;

  return useQuery({
    queryKey: COMPACT_QUERY_KEYS.DASHBOARD(contextId ?? null),
    queryFn: async () => {
      const response = await api!.endpointApi.compactDashboard({ contextId: contextId!, contextType: contextType as "organizations" | "projects" });
      return unwrap(response as (CompactDashboardData & { result: true }) | Refusal);
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

/**
 * Actions de la pile de filtres (projet, jalon, personne, cumulables). Sans
 * filtre, c'est la liste du tableau de bord qui sert : pas de requête.
 */
export function useCompactActions(focus: CompactFocus, rangeDays: number) {
  const { api, loading, me, contextId, contextType } = useCocolight();
  const enabled = !isEmptyFocus(focus) && !loading && !!api && !!me && !!contextId && !!contextType;

  return useQuery({
    queryKey: COMPACT_QUERY_KEYS.ACTIONS(contextId ?? null, focus),
    queryFn: async () => {
      const response = await api!.endpointApi.compactActions({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
        range: rangeDays,
        ...actionsCriteria(focus),
      });
      return unwrap(response as { result: true; actions: CompactAction[] } | Refusal).actions;
    },
    enabled,
    staleTime: 30 * 1000,
  });
}

/**
 * Coût et financement d'un projet (modal ouvert depuis son badge), relu frais
 * à chaque ouverture comme le legacy : les montants bougent avec les
 * versements et les paiements d'actions.
 */
export function useProjectFinance(projectId: string | null) {
  const { api, loading, me } = useCocolight();

  return useQuery({
    queryKey: ["compact", "finance", projectId],
    queryFn: async (): Promise<CompactFinance> => {
      const raw = (await api!.endpointApi.getProjectFinance({ projectId: projectId! })) as Record<string, unknown> | null;
      if (!raw || raw.success !== 1) {
        throw new Error(String(raw?.msg ?? raw?.error ?? "Financement indisponible"));
      }
      return toFinance(raw);
    },
    enabled: !!projectId && !loading && !!api && !!me,
    staleTime: 0,
  });
}

/** Les opérations AAP répondent `{success: 1, …}` ou `{success: 0, msg}`. */
function aapOk<T extends Record<string, unknown>>(raw: unknown, fallback: string): T {
  const res = raw as (T & { success?: unknown; msg?: unknown; error?: unknown }) | null;
  if (!res || res.success !== 1) throw new Error(String(res?.msg ?? res?.error ?? fallback));
  return res;
}

/**
 * Promettre un financement sur un jalon, en son nom ou au nom d'une
 * organisation qu'on administre (le serveur revalide ce droit). Le
 * financement du projet, son badge et « À verser » sont relus ensuite.
 */
export function usePledge() {
  const { api } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ answerId, milestoneId, financerId, amount }: { answerId: string; milestoneId: string; financerId: string; amount: number }) => {
      const raw = await api!.endpointApi.coremuAddFinancer({ action: "addFinancer", answer: answerId, milestoneId, financerId, amount });
      aapOk(raw, "Promesse non enregistrée");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["compact"] });
    },
  });
}

/**
 * Enregistrer un versement sur une promesse (fenêtre de financement, « À
 * verser »). Il naît validé quand celui qui le saisit administre le projet,
 * en attente sinon : on rend la confirmation pour le dire.
 */
export function usePayFinancer() {
  const { api } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ target, financerId, amount }: { target: FinancerTarget; financerId: string; amount: number }) => {
      const { answerId, depenseKey, finkey, finIndex } = target;
      const raw = await api!.endpointApi.coremuPayFinancer({
        action: "payFinancer",
        answer: answerId,
        depenseKey,
        financerId,
        ...(finkey ? { finkey } : {}),
        ...(finIndex !== null ? { finIndex } : {}),
        amount,
        payment_type: "manual",
      });
      const res = aapOk<{ confirmation?: string }>(raw, "Versement non enregistré");
      return { validated: res.confirmation === "validated" };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["compact"] });
    },
  });
}

/** Jalons non clos du projet sélectionné ; pas de requête sans projet. */
export function useCompactMilestones(projectId: string | null) {
  const { api, loading, me, contextId, contextType } = useCocolight();
  const enabled = !!projectId && !loading && !!api && !!me && !!contextId && !!contextType;

  return useQuery({
    queryKey: COMPACT_QUERY_KEYS.MILESTONES(contextId ?? null, projectId),
    queryFn: async () => {
      const response = await api!.endpointApi.compactMilestones({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
        projectId: projectId!,
      });
      return unwrap(response as { result: true; milestones: CompactMilestone[] } | Refusal).milestones;
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

/**
 * Heures validées : par projet pour la personne sélectionnée (dans le projet
 * / jalon s'il y en a), sinon par personne pour le projet (ou le jalon).
 * Rien sans sélection.
 */
export function useCompactHours(focus: CompactFocus) {
  const { api, loading, me } = useCocolight();
  const enabled = !isEmptyFocus(focus) && !loading && !!api && !!me;
  const milestone = focus.projectId && focus.milestoneId ? { milestoneId: focus.milestoneId } : {};

  return useQuery({
    queryKey: ["compact", "hours", focus] as const,
    queryFn: async () => {
      // Une personne : ses heures par projet, restreintes au projet / jalon s'il y en a.
      if (focus.personId) {
        const res = await api!.endpointApi.getDoneHoursByUser({
          userId: focus.personId,
          ...(focus.projectId ? { projectId: focus.projectId } : {}),
          ...milestone,
        });
        return toHoursRows((res as { projects?: unknown })?.projects, "projects");
      }
      if (focus.projectId) {
        const res = await api!.endpointApi.getDoneHoursByProject({ projectId: focus.projectId, ...milestone });
        return toHoursRows((res as { users?: unknown })?.users, "users");
      }
      return [];
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

/** Fil d'actualités du contexte (actions, paiements, financements). */
export function useCompactNews() {
  const { api, loading, me, contextId, contextType } = useCocolight();
  const enabled = !loading && !!api && !!me && !!contextId && !!contextType;

  return useQuery({
    queryKey: ["compact", "news", contextId ?? null] as const,
    queryFn: async () => {
      const response = await api!.endpointApi.compactNews({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
      });
      return unwrap(response as ({ result: true } & CompactNewsData) | Refusal);
    },
    enabled,
    staleTime: 2 * 60 * 1000,
  });
}

/** Refus d'une écriture compact, avec le `code` renvoyé par le backend (noTime, alreadyDone…). */
export class CompactWriteError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
  ) {
    super(message);
  }
}

/**
 * Termine une action (`/costum/compact/done`) : statut, crédits et jalon côté
 * serveur. Ensuite, tout ce qui dépend des actions est relu — listes, jalons,
 * heures, fil, pastilles, crédits.
 */
export function useCompleteAction() {
  const { api, contextId, contextType, me } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    // `at` : date de la clôture, en secondes ; absente : maintenant.
    mutationFn: async ({ actionId, at }: { actionId: string; at?: number }) => {
      const raw = (await api!.endpointApi.compactDone({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
        actionId,
        pageUrl: window.location.href,
        ...(at !== undefined ? { at } : {}),
      })) as { result?: boolean; error?: string; code?: string; credits?: Record<string, number>; myCredits?: number };
      if (raw?.result !== true) throw new CompactWriteError(raw?.error ?? "Action non terminée", raw?.code ?? null);
      return { credits: raw.credits ?? {}, myShare: me?.id ? (raw.credits?.[me.id] ?? 0) : 0 };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["compact"] });
    },
  });
}

import { useQuery } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import type { CompactAction, CompactDashboardData, CompactFocus } from "../types";

export const COMPACT_QUERY_KEYS = {
  DASHBOARD: (contextId: string | null) => ["compact", "dashboard", contextId] as const,
  ACTIONS: (contextId: string | null, focus: CompactFocus) => ["compact", "actions", contextId, focus] as const,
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
 * Actions d'un projet ou d'une personne. Sans focus, c'est la liste du
 * tableau de bord qui sert : pas de requête.
 */
export function useCompactActions(focus: CompactFocus, rangeDays: number) {
  const { api, loading, me, contextId, contextType } = useCocolight();
  const enabled = focus.kind !== "all" && !loading && !!api && !!me && !!contextId && !!contextType;

  return useQuery({
    queryKey: COMPACT_QUERY_KEYS.ACTIONS(contextId ?? null, focus),
    queryFn: async () => {
      if (focus.kind === "all") return [];
      const response = await api!.endpointApi.compactActions({
        contextId: contextId!,
        contextType: contextType as "organizations" | "projects",
        range: rangeDays,
        ...(focus.kind === "project" ? { parentId: focus.id } : { userId: focus.id }),
      });
      return unwrap(response as { result: true; actions: CompactAction[] } | Refusal).actions;
    },
    enabled,
    staleTime: 30 * 1000,
  });
}

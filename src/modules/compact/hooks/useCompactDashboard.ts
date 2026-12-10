import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { useMutationWithToast } from "@/hooks/useMutationWithToast";
import { aapRecord, accessRefusal, CompactAccessError, field, isRecord, okRecord, refusal, settle, textField, type JsonRecord } from "../lib/apiResponse";
import { compactContextType, writeContext } from "../lib/compactContext";
import { actionsCriteria, isEmptyFocus } from "../lib/compactFocus";
import { toFinance } from "../lib/compactFinance";
import { toHoursRows } from "../lib/compactHours";
import { invalidateActionWrite } from "../lib/invalidateAction";
import { COMPACT_QUERY_KEYS } from "../constants/queryKeys";
import type { CompactAction, CompactDashboardData, CompactFinance, CompactFocus, CompactMilestone, CompactNewsData, FinancerTarget } from "../types";

/**
 * Le backend répond `{result:false, error}` pour un refus : on le lève en erreur, en
 * `CompactAccessError` pour un refus d'accès (non membre, non connecté).
 * `hasShape` vérifie la forme attendue avant de typer la réponse — une garde, pas un cast.
 */
function accepted<T>(response: unknown, hasShape: (res: JsonRecord) => res is JsonRecord & T): T {
  const res = okRecord(response);
  if (!res) throw accessRefusal(response) ?? new Error(refusal(response, "Réponse invalide"));
  if (!hasShape(res)) throw new Error("Réponse invalide");
  return res;
}

// Formes attendues des réponses compact (cf. costum/controllers/actions/compact/*Action.php).
const isDashboard = (r: JsonRecord): r is JsonRecord & CompactDashboardData =>
  isRecord(r.context) && isRecord(r.me) && isRecord(r.community) && Array.isArray(r.projects);
const hasActions = (r: JsonRecord): r is JsonRecord & { actions: CompactAction[] } => Array.isArray(r.actions);
const hasMilestones = (r: JsonRecord): r is JsonRecord & { milestones: CompactMilestone[] } => Array.isArray(r.milestones);
const isNews = (r: JsonRecord): r is JsonRecord & CompactNewsData =>
  Array.isArray(r.actions) && Array.isArray(r.payments) && Array.isArray(r.fundings);

/**
 * Données de départ du tableau de bord pour l'entité du site. Ne part que pour
 * un utilisateur connecté : l'endpoint est réservé aux membres.
 */
export function useCompactDashboard() {
  const { api, loading, me, contextId, contextType } = useCocolight();
  const enabled = !loading && !!api && !!me && !!contextId && !!contextType;

  return useQuery({
    queryKey: COMPACT_QUERY_KEYS.DASHBOARD(me?.id ?? "", contextId ?? null),
    queryFn: async () => {
      const response = await settle(
        api!.endpointApi.compactDashboard({ contextId: contextId!, contextType: compactContextType(contextType) }),
      );
      return accepted(response, isDashboard);
    },
    enabled,
    // Un refus d'accès ne change pas d'un essai à l'autre : affiché tout de suite.
    retry: (failures, error) => !(error instanceof CompactAccessError) && failures < 3,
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
    queryKey: COMPACT_QUERY_KEYS.ACTIONS(me?.id ?? "", contextId ?? null, focus),
    queryFn: async () => {
      const response = await settle(
        api!.endpointApi.compactActions({
          contextId: contextId!,
          contextType: compactContextType(contextType),
          range: rangeDays,
          ...actionsCriteria(focus),
        }),
      );
      return accepted(response, hasActions).actions;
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
    queryKey: COMPACT_QUERY_KEYS.FINANCE(me?.id ?? "", projectId),
    queryFn: async (): Promise<CompactFinance> => {
      const raw: unknown = await api!.endpointApi.getProjectFinance({ projectId: projectId! });
      return toFinance(aapOk(raw, "Financement indisponible"));
    },
    enabled: !!projectId && !loading && !!api && !!me,
    staleTime: 0,
  });
}

/** Les opérations AAP répondent `{success: 1, …}` ou `{success: 0, msg}`. */
function aapOk(raw: unknown, fallback: string): JsonRecord {
  const res = aapRecord(raw);
  if (!res) throw new Error(refusal(raw, fallback));
  return res;
}

/**
 * Promettre un financement sur un jalon, en son nom ou au nom d'une
 * organisation qu'on administre (le serveur revalide ce droit). Le
 * financement du projet, son badge et « À verser » sont relus ensuite.
 */
export function usePledge() {
  const { api } = useCocolight();

  return useMutationWithToast<void, { answerId: string; milestoneId: string; financerId: string; amount: number }>({
    mutationFn: async ({ answerId, milestoneId, financerId, amount }) => {
      const raw = await api!.endpointApi.coremuAddFinancer({ action: "addFinancer", answer: answerId, milestoneId, financerId, amount });
      aapOk(raw, "Promesse non enregistrée");
    },
    successKey: "finance.pledged",
    errorKey: "finance.pledgeFailed",
    invalidateQueries: [COMPACT_QUERY_KEYS.ALL_PREFIX()],
    namespace: "modules/compact",
  });
}

/**
 * Enregistrer un versement sur une promesse (fenêtre de financement, « À
 * verser »). Il naît validé quand celui qui le saisit administre le projet,
 * en attente sinon : on rend la confirmation pour le dire.
 */
export function usePayFinancer() {
  const { api } = useCocolight();

  return useMutationWithToast<{ validated: boolean }, { target: FinancerTarget; financerId: string; amount: number }>({
    mutationFn: async ({ target, financerId, amount }) => {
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
      const res = aapOk(raw, "Versement non enregistré");
      return { validated: res.confirmation === "validated" };
    },
    // Le message dépend de `validated` (validé ou en attente) : l'appelant l'affiche.
    successKey: "finance.paidValidated",
    silentSuccess: true,
    errorKey: "finance.payFailed",
    invalidateQueries: [COMPACT_QUERY_KEYS.ALL_PREFIX()],
    namespace: "modules/compact",
  });
}

/** Jalons non clos du projet sélectionné ; pas de requête sans projet. */
export function useCompactMilestones(projectId: string | null) {
  const { api, loading, me, contextId, contextType } = useCocolight();
  const enabled = !!projectId && !loading && !!api && !!me && !!contextId && !!contextType;

  return useQuery({
    queryKey: COMPACT_QUERY_KEYS.MILESTONES(me?.id ?? "", contextId ?? null, projectId),
    queryFn: async () => {
      const response = await settle(
        api!.endpointApi.compactMilestones({
          contextId: contextId!,
          contextType: compactContextType(contextType),
          projectId: projectId!,
        }),
      );
      return accepted(response, hasMilestones).milestones;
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
    queryKey: COMPACT_QUERY_KEYS.HOURS(me?.id ?? "", focus),
    queryFn: async () => {
      // Une personne : ses heures par projet, restreintes au projet / jalon s'il y en a.
      if (focus.personId) {
        const res = await api!.endpointApi.getDoneHoursByUser({
          userId: focus.personId,
          ...(focus.projectId ? { projectId: focus.projectId } : {}),
          ...milestone,
        });
        return toHoursRows(field(res, "projects"), "projects");
      }
      if (focus.projectId) {
        const res = await api!.endpointApi.getDoneHoursByProject({ projectId: focus.projectId, ...milestone });
        return toHoursRows(field(res, "users"), "users");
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
    queryKey: COMPACT_QUERY_KEYS.NEWS(me?.id ?? "", contextId ?? null),
    queryFn: async () => {
      const response = await settle(
        api!.endpointApi.compactNews({
          contextId: contextId!,
          contextType: compactContextType(contextType),
        }),
      );
      return accepted(response, isNews);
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
 * heures, fil, pastilles, crédits, et l'éditeur accosté (`invalidateActionWrite`).
 *
 * `useMutation` brut, pas `useMutationWithToast` : chaque appelant a son
 * message (« Terminer », file « À tester », éditeur d'action qui affiche
 * l'erreur dans la fenêtre), et un `code` de refus devient un message précis.
 */
export function useCompleteAction() {
  const { api, contextId, contextType, me } = useCocolight();
  const queryClient = useQueryClient();

  return useMutation({
    // `at` : date de la clôture, en secondes ; absente : maintenant.
    // `parentType` : une action personnelle se termine dans le contexte personnel (cf. `writeContext`).
    mutationFn: async ({ actionId, at, parentType }: { actionId: string; at?: number; parentType?: string }) => {
      const raw: unknown = await settle(
        api!.endpointApi.compactDone({
          ...writeContext(parentType, { contextId, contextType }, me?.id),
          actionId,
          pageUrl: window.location.href,
          ...(at !== undefined ? { at } : {}),
        }),
      );
      const res = okRecord(raw);
      if (!res) throw new CompactWriteError(refusal(raw, "Action non terminée"), textField(raw, "code") ?? null);
      // Crédits versés par la clôture, par contributeur ; la part de l'utilisateur connecté.
      const credits = Object.fromEntries(
        Object.entries(isRecord(res.credits) ? res.credits : {}).map(([userId, n]) => [userId, Number(n) || 0]),
      );
      return { credits, myShare: me?.id ? (credits[me.id] ?? 0) : 0 };
    },
    onSettled: (_data, _error, { actionId }) => invalidateActionWrite(queryClient, actionId),
  });
}

import type { CompactDropItem, CompactSlot } from "../types";

/** Pas d'aimantation de la grille, comme le legacy (snapDuration 15 min). */
export const SNAP_MIN = 15;
/** Plage affichée par défaut (legacy : 06:00 – 22:00), élargie si un créneau en sort. */
export const DEFAULT_START_HOUR = 6;
export const DEFAULT_END_HOUR = 22;

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Réponse getdayslots → créneaux exploitables (bornes valides seulement). */
export function toSlots(raw: unknown): CompactSlot[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[])
    .map((s) => ({
      actionId: str(s.actionId),
      taskId: str(s.taskId),
      kind: s.kind === "task" ? ("task" as const) : ("action" as const),
      name: str(s.name) || str(s.actionName),
      actionName: str(s.actionName),
      projectId: str(s.projectId),
      parentType: str(s.parentType) || "projects",
      projectName: str(s.projectName),
      milestoneName: str(s.milestoneName),
      startAt: num(s.startAt),
      endAt: num(s.endAt),
      status: str(s.status),
      isDone: !!s.isDone,
      hasTasks: !!s.hasTasks,
    }))
    .filter((s) => s.actionId && s.startAt > 0 && s.endAt > s.startAt);
}

export const slotKey = (s: Pick<CompactSlot, "actionId" | "taskId">) => `${s.actionId}:${s.taskId}`;

/** Une action à sous-tâches ne possède pas sa durée : on la déplace, on ne l'étire pas. */
export const canResize = (s: Pick<CompactSlot, "kind" | "hasTasks">) => !(s.kind === "action" && s.hasTasks);

/** Minutes depuis minuit (jour local) d'un timestamp en secondes. */
export function minutesOfDay(seconds: number, day: Date): number {
  const midnight = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  return Math.round((seconds * 1000 - midnight) / 60000);
}

/** Timestamp (secondes) d'une minute du jour local. */
export function secondsAt(minutes: number, day: Date): number {
  const midnight = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  return Math.round((midnight + minutes * 60000) / 1000);
}

export const snap = (minutes: number) => Math.round(minutes / SNAP_MIN) * SNAP_MIN;

/** Plafond d'un bloc déposé (compact/slot refuse au-delà de 12 h). */
const DROP_MAX_MIN = 8 * 60;

/** Durée d'un bloc déposé : celle de l'élément, au quart d'heure supérieur ; un quart d'heure au moins. */
export const dropMinutes = (minutes = 0) =>
  Math.min(Math.max(Math.ceil(minutes / SNAP_MIN) * SNAP_MIN, SNAP_MIN), DROP_MAX_MIN);

/** Heures affichées : la plage par défaut, élargie à l'heure près pour couvrir tous les créneaux. */
export function hourRange(slots: CompactSlot[], day: Date): { start: number; end: number } {
  return hourSpan(slots.map((s) => ({ start: minutesOfDay(s.startAt, day), end: minutesOfDay(s.endAt, day) })));
}

/** Même règle, sur des bornes déjà en minutes de leur jour (grille de plusieurs jours). */
export function hourSpan(bounds: { start: number; end: number }[]): { start: number; end: number } {
  let start = DEFAULT_START_HOUR;
  let end = DEFAULT_END_HOUR;
  for (const b of bounds) {
    start = Math.min(start, Math.floor(Math.max(0, b.start) / 60));
    end = Math.max(end, Math.ceil(Math.min(24 * 60, b.end) / 60));
  }
  return { start, end };
}

/** Couleur par statut, comme le legacy (slotStatusColor) : l'état du travail, pas le projet. */
export const STATUS_CLASS: Record<string, string> = {
  done: "border-l-primary bg-primary/15",
  totest: "border-l-chart-3 bg-chart-3/15",
  tracking: "border-l-primary/60 bg-primary/10",
  todo: "border-l-muted-foreground bg-muted",
};

export const statusClass = (s: Pick<CompactSlot, "status" | "isDone">) => STATUS_CLASS[s.status] ?? (s.isDone ? STATUS_CLASS.done : STATUS_CLASS.todo);

export interface Placed<T> {
  item: T;
  startMin: number;
  endMin: number;
  col: number;
  cols: number;
}

/**
 * Colonnes des créneaux qui se chevauchent, façon agenda (même algorithme que
 * `layoutDay` du module agenda) : chaque grappe de créneaux qui se recouvrent
 * se partage la largeur.
 */
export function packColumns<T>(items: { item: T; startMin: number; endMin: number }[]): Placed<T>[] {
  const sorted = items
    .map((i) => ({ ...i, col: 0, cols: 1 }))
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const result: Placed<T>[] = [];
  let cluster: Placed<T>[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const colEnds: number[] = [];
    for (const e of cluster) {
      const free = colEnds.findIndex((end) => e.startMin >= end);
      e.col = free === -1 ? colEnds.length : free;
      colEnds[e.col] = e.endMin;
    }
    for (const e of cluster) {
      e.cols = colEnds.length;
      result.push(e);
    }
    cluster = [];
  };
  for (const e of sorted) {
    if (cluster.length && e.startMin >= clusterEnd) flush();
    cluster.push(e);
    clusterEnd = Math.max(clusterEnd, e.endMin);
  }
  if (cluster.length) flush();
  return result;
}

/**
 * Nouvelles bornes (minutes du jour) après un geste : déplacer garde la durée,
 * étirer le haut ou le bas garde l'autre bord. Toujours aimanté, au moins un
 * pas, et dans la journée.
 */
export function applyGesture(
  mode: "move" | "start" | "end",
  start: number,
  end: number,
  delta: number,
): { start: number; end: number } {
  const d = snap(delta);
  const day = 24 * 60;
  if (mode === "move") {
    const length = end - start;
    const s = Math.min(Math.max(0, snap(start + d)), day - length);
    return { start: s, end: s + length };
  }
  if (mode === "start") return { start: Math.min(Math.max(0, snap(start + d)), end - SNAP_MIN), end };
  return { start, end: Math.max(Math.min(day, snap(end + d)), start + SNAP_MIN) };
}

/**
 * Requête d'un dépôt sur la grille : action posée (`place`, dates seules) ou sous-tâche (durée du
 * créneau, cochée si le créneau est fini).
 */
export function dropRequest(item: CompactDropItem, startAt: number, endAt: number, nowSeconds: number) {
  if (item.taskId) {
    return { slot: { actionId: item.actionId, taskId: item.taskId }, startAt, endAt, markDone: endAt <= nowSeconds };
  }
  return { slot: { actionId: item.actionId, taskId: "" }, startAt, endAt, place: true };
}

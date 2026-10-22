/**
 * Sous-tâches d'une action (`tasks[]`) : lecture et calculs purs.
 * Une sous-tâche se désigne par son `taskId`, jamais par sa position : l'index `tasks.<i>`
 * se recalcule sur l'action relue juste avant chaque écriture.
 */
import { asRecord, toId, toString, toTimestampMs } from "@/modules/cagnotte/utils/dataTransform";

export interface ActionTask {
  /** `""` pour une sous-tâche sans identifiant : affichée, jamais modifiée. */
  taskId: string;
  /** Libellé. */
  task: string;
  checked: boolean;
  /** Minutes passées. */
  timeSpent: number;
  createdAt?: number;
  checkedAt?: number;
  checkedUserId?: string;
  /** Auteur de la sous-tâche. */
  userId?: string;
}

/** Minutes entières positives, comme `toMinutesInt` côté PHP (« 1,5 » → 2). */
export function toMinutes(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  if (typeof value !== "string" || value.trim() === "") return 0;
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
}

/** `checked` tel que le PHP le lit (`FILTER_VALIDATE_BOOLEAN`). */
function readChecked(value: unknown): boolean {
  if (value === true || value === 1) return true;
  return typeof value === "string" && ["true", "1", "on", "yes"].includes(value.trim().toLowerCase());
}

/** Sous-tâches lues sur `tasks` ; `null` si `tasks` est un objet : non éditable, un `$push` y échouerait. */
export function readTasks(value: unknown): ActionTask[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  return value.flatMap((entry): ActionTask[] => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const raw = asRecord(entry);
    const checkedUserId = toString(raw.checkedUserId);
    const userId = toString(raw.userId);
    return [
      {
        taskId: toId(raw.taskId),
        task: toString(raw.task),
        checked: readChecked(raw.checked),
        timeSpent: toMinutes(raw.timeSpent),
        createdAt: toTimestampMs(raw.createdAt),
        checkedAt: toTimestampMs(raw.checkedAt),
        ...(checkedUserId ? { checkedUserId } : {}),
        ...(userId ? { userId } : {}),
      },
    ];
  });
}

/** Position de la sous-tâche dans le tableau brut `tasks` (chemin `tasks.<i>`), `-1` si absente. */
export function findTaskIndex(value: unknown, taskId: string): number {
  if (!taskId || !Array.isArray(value)) return -1;
  return value.findIndex((entry) => toId(asRecord(entry).taskId) === taskId);
}

/** Temps de l'action quand elle a des sous-tâches : la somme des sous-tâches cochées. */
export function sumCheckedMinutes(tasks: readonly ActionTask[]): number {
  return tasks.reduce((total, task) => (task.checked ? total + task.timeSpent : total), 0);
}

/** Avancement affiché en tête de section : sous-tâches cochées, total, minutes cochées. */
export function tasksProgress(tasks: readonly ActionTask[]): { done: number; total: number; minutes: number } {
  return { done: tasks.filter((task) => task.checked).length, total: tasks.length, minutes: sumCheckedMinutes(tasks) };
}

/** Identifiant au format `uniqid()` de PHP (13 caractères hexadécimaux). */
export function generateTaskId(): string {
  const seconds = Math.floor(Date.now() / 1000).toString(16).padStart(8, "0");
  const suffix = Math.floor(Math.random() * 0x100000).toString(16).padStart(5, "0");
  return seconds + suffix;
}

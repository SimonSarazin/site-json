/**
 * Temps de l'utilisateur sur une période, lu sur `gettodaytimespent` appelé
 * sur plusieurs jours (from/to quelconques). Le backend compte, par action :
 * les minutes des sous-tâches cochées dans la période (chacune datée de sa
 * coche), sinon le temps global d'une action close dans la période (daté de
 * sa clôture). On répartit donc chaque action sur ses jours de la même façon.
 */
import type { CompactDay } from "@/modules/compact/types";
import { dayKey } from "./format";

export type PeriodAction = CompactDay["actions"][number];

/** Part d'une action sur un jour local. */
export interface DayEntry {
  key: string;
  actionId: string;
  name: string;
  projectId: string;
  projectName: string;
  minutes: number;
  /** L'action a été close ce jour-là. */
  done: boolean;
}

const MS = 1000;

/** Bornes (secondes) des `days` derniers jours locaux, aujourd'hui compris. */
export function periodBounds(days: number, now: Date = new Date()): { from: number; to: number } {
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { from: Math.floor(first.getTime() / MS), to: Math.floor(end.getTime() / MS) - 1 };
}

/** Les `days` derniers jours locaux, du plus ancien à aujourd'hui. */
export function lastDays(days: number, now: Date = new Date()): Date[] {
  return Array.from({ length: days }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i)));
}

/** Répartit une action sur ses jours : coches des sous-tâches, puis le reste à la clôture. */
export function splitByDay(action: PeriodAction): DayEntry[] {
  const byDay = new Map<string, number>();
  const add = (seconds: number, minutes: number) => {
    const key = dayKey(new Date(seconds * MS));
    byDay.set(key, (byDay.get(key) ?? 0) + minutes);
  };
  let fromTasks = 0;
  for (const task of action.subtasks) {
    if (task.checkedAt === null) continue;
    add(task.checkedAt, task.minutes);
    fromTasks += task.minutes;
  }
  const rest = action.minutes - fromTasks;
  const doneKey = action.doneAt !== null ? dayKey(new Date(action.doneAt * MS)) : null;
  if (rest > 0) {
    const anchor = action.doneAt ?? action.subtasks.find((t) => t.checkedAt !== null)?.checkedAt ?? null;
    if (anchor !== null) add(anchor, rest);
  }
  // Close sans temps compté : elle compte quand même dans sa journée.
  if (doneKey && !byDay.has(doneKey)) byDay.set(doneKey, 0);
  return [...byDay.entries()].map(([key, minutes]) => ({
    key,
    actionId: action.actionId,
    name: action.name,
    projectId: action.projectId,
    projectName: action.projectName,
    minutes,
    done: key === doneKey,
  }));
}

export function toEntries(actions: readonly PeriodAction[]): DayEntry[] {
  return actions.flatMap(splitByDay);
}

/** Minutes par jour, alignées sur `days` (jours sans activité à 0). */
export function minutesPerDay(entries: readonly DayEntry[], days: readonly Date[]): { key: string; date: Date; minutes: number }[] {
  const totals = new Map<string, number>();
  for (const e of entries) totals.set(e.key, (totals.get(e.key) ?? 0) + e.minutes);
  return days.map((date) => {
    const key = dayKey(date);
    return { key, date, minutes: totals.get(key) ?? 0 };
  });
}

export interface ProjectTotal {
  projectId: string;
  projectName: string;
  minutes: number;
}

/** Minutes par projet, du plus gros au plus petit. */
export function minutesPerProject(entries: readonly DayEntry[]): ProjectTotal[] {
  const totals = new Map<string, ProjectTotal>();
  for (const e of entries) {
    const row = totals.get(e.projectId) ?? { projectId: e.projectId, projectName: e.projectName, minutes: 0 };
    row.minutes += e.minutes;
    totals.set(e.projectId, row);
  }
  return [...totals.values()].sort((a, b) => b.minutes - a.minutes);
}

/** Actions les plus longues sur la période (toutes journées confondues). */
export function topActions(entries: readonly DayEntry[], limit = 5): { actionId: string; name: string; projectId: string; minutes: number; done: boolean }[] {
  const totals = new Map<string, { actionId: string; name: string; projectId: string; minutes: number; done: boolean }>();
  for (const e of entries) {
    const row = totals.get(e.actionId) ?? { actionId: e.actionId, name: e.name, projectId: e.projectId, minutes: 0, done: false };
    row.minutes += e.minutes;
    row.done ||= e.done;
    totals.set(e.actionId, row);
  }
  return [...totals.values()]
    .filter((r) => r.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, limit);
}

export interface HistoryDay {
  key: string;
  date: Date;
  minutes: number;
  projects: { projectId: string; projectName: string; minutes: number; items: { name: string; minutes: number; done: boolean }[] }[];
}

/** Journées passées avec de l'activité, de la plus récente à la plus ancienne. */
export function historyDays(entries: readonly DayEntry[]): HistoryDay[] {
  const days = new Map<string, DayEntry[]>();
  for (const e of entries) days.set(e.key, [...(days.get(e.key) ?? []), e]);
  return [...days.entries()]
    .map(([key, list]) => {
      const [y, m, d] = key.split("-").map(Number);
      return {
        key,
        date: new Date(y, m - 1, d),
        minutes: list.reduce((sum, e) => sum + e.minutes, 0),
        projects: minutesPerProject(list).map((p) => ({
          ...p,
          items: list
            .filter((e) => e.projectId === p.projectId)
            .sort((a, b) => b.minutes - a.minutes)
            .map((e) => ({ name: e.name, minutes: e.minutes, done: e.done })),
        })),
      };
    })
    .sort((a, b) => b.key.localeCompare(a.key));
}

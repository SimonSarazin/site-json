import type { CompactDay } from "../types";
import { records as rows, toNumber, toText, toTimestamp } from "./apiResponse";

/** Réponse gettodaytimespent → journée normalisée. */
export function toDay(res: Record<string, unknown>): CompactDay {
  return {
    totalMinutes: toNumber(res.totalMinutes),
    actionsCount: toNumber(res.actionsCount),
    subtasksCount: toNumber(res.subtasksCount),
    projects: rows(res.projects).map((p) => ({
      projectId: toText(p.projectId),
      projectName: toText(p.projectName),
      projectImage: toText(p.projectImage) || null,
      minutes: toNumber(p.minutes),
    })),
    actions: rows(res.actions).map((a) => ({
      actionId: toText(a.actionId),
      name: toText(a.name),
      projectId: toText(a.projectId),
      projectName: toText(a.projectName),
      milestoneId: toText(a.milestoneId),
      milestoneName: toText(a.milestoneName),
      minutes: toNumber(a.minutes),
      doneAt: toTimestamp(a.doneAt),
      subtasks: rows(a.subtasks).map((s) => ({ label: toText(s.label), minutes: toNumber(s.minutes), checkedAt: toTimestamp(s.checkedAt) })),
    })),
    rendezvous: rows(res.rendezvous).map((r) => ({
      actionId: toText(r.actionId),
      name: toText(r.name),
      projectName: toText(r.projectName),
      milestoneName: toText(r.milestoneName),
      startAt: toTimestamp(r.startAt),
      isDone: !!r.isDone,
    })),
  };
}

/**
 * Heure représentative d'une tâche (règle du legacy) : la première sous-tâche
 * cochée, sinon l'heure de clôture ; null si rien n'est daté.
 */
export function dayItemTime(action: CompactDay["actions"][number]): number | null {
  const checked = action.subtasks.map((s) => s.checkedAt).filter((t): t is number => t !== null);
  return checked.length ? Math.min(...checked) : action.doneAt;
}

/** Totaux d'une journée restreints à un projet (puces de filtre). */
export function scopedStats(day: CompactDay, projectId: string | null) {
  const actions = projectId ? day.actions.filter((a) => a.projectId === projectId) : day.actions;
  if (!projectId) return { minutes: day.totalMinutes, actions: day.actionsCount, subtasks: day.subtasksCount, projects: day.projects.length };
  return {
    minutes: actions.reduce((sum, a) => sum + a.minutes, 0),
    actions: actions.length,
    subtasks: actions.reduce((sum, a) => sum + a.subtasks.length, 0),
    projects: 1,
  };
}

/** Jour local décalé de `days`, à minuit. */
export function shiftDay(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Valeur d'un `<input type="date">` (YYYY-MM-DD, jour local). */
export function toDateInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

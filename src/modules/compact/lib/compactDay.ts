import type { CompactDay } from "../types";

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const ts = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) || Number(v) === 0 ? null : Number(v));
const rows = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

/** Réponse gettodaytimespent → journée normalisée. */
export function toDay(res: Record<string, unknown>): CompactDay {
  return {
    totalMinutes: num(res.totalMinutes),
    actionsCount: num(res.actionsCount),
    subtasksCount: num(res.subtasksCount),
    projects: rows(res.projects).map((p) => ({
      projectId: str(p.projectId),
      projectName: str(p.projectName),
      projectImage: str(p.projectImage) || null,
      minutes: num(p.minutes),
    })),
    actions: rows(res.actions).map((a) => ({
      actionId: str(a.actionId),
      name: str(a.name),
      projectId: str(a.projectId),
      projectName: str(a.projectName),
      milestoneId: str(a.milestoneId),
      milestoneName: str(a.milestoneName),
      minutes: num(a.minutes),
      doneAt: ts(a.doneAt),
      subtasks: rows(a.subtasks).map((s) => ({ label: str(s.label), minutes: num(s.minutes), checkedAt: ts(s.checkedAt) })),
    })),
    rendezvous: rows(res.rendezvous).map((r) => ({
      actionId: str(r.actionId),
      name: str(r.name),
      projectName: str(r.projectName),
      milestoneName: str(r.milestoneName),
      startAt: ts(r.startAt),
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

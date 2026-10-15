import type { CompactToTest } from "../types";

/** Projets présents dans la file, avec leur nombre de tâches, par ordre d'apparition. */
export function toTestProjects(items: CompactToTest[]): { projectId: string; projectName: string; count: number }[] {
  const projects = new Map<string, { projectId: string; projectName: string; count: number }>();
  for (const item of items) {
    const project = projects.get(item.projectId) ?? { projectId: item.projectId, projectName: item.projectName, count: 0 };
    project.count += 1;
    projects.set(item.projectId, project);
  }
  return [...projects.values()];
}

/** Jours d'attente depuis `waitingSince` (secondes) : 0 = aujourd'hui. */
export function waitedDays(waitingSince: number, now: Date): number | null {
  if (!waitingSince) return null;
  return Math.max(0, Math.floor((now.getTime() / 1000 - waitingSince) / 86400));
}

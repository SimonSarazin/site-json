import type { CompactPayable } from "../types";

export interface PayableMilestone {
  /** "" : actions hors jalon. */
  milestoneId: string;
  name: string;
  remaining: number;
  items: CompactPayable[];
}

export interface PayableProject {
  projectId: string;
  name: string;
  remaining: number;
  milestones: PayableMilestone[];
}

/**
 * Projets > jalons > actions, dans l'ordre reçu (reste à payer décroissant).
 * Le jalon est l'unité de paiement du legacy : c'est là que vit la trésorerie.
 */
export function groupPayables(payables: CompactPayable[]): PayableProject[] {
  const projects = new Map<string, PayableProject>();
  for (const p of payables) {
    const key = `${p.projectId}|${p.projectName}`;
    const project = projects.get(key) ?? { projectId: p.projectId, name: p.projectName, remaining: 0, milestones: [] };
    project.remaining += p.remaining;
    let milestone = project.milestones.find((m) => m.milestoneId === p.milestoneId);
    if (!milestone) {
      milestone = { milestoneId: p.milestoneId, name: p.milestoneName, remaining: 0, items: [] };
      project.milestones.push(milestone);
    }
    milestone.items.push(p);
    milestone.remaining += p.remaining;
    projects.set(key, project);
  }
  return [...projects.values()];
}

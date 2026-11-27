import type { CompactPromise } from "../types";

export interface PromiseGroup {
  projectId: string;
  name: string;
  remaining: number;
  items: CompactPromise[];
}

/** Promesses groupées par projet, dans l'ordre reçu (reste à verser décroissant). */
export function groupPromises(promises: CompactPromise[]): PromiseGroup[] {
  const groups = new Map<string, PromiseGroup>();
  for (const p of promises) {
    const key = `${p.projectId}|${p.projectName}`;
    const group = groups.get(key) ?? { projectId: p.projectId, name: p.projectName, remaining: 0, items: [] };
    group.items.push(p);
    group.remaining += p.remaining;
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** % versé sur l'engagé, borné à 100. */
export function paidPercent(p: Pick<CompactPromise, "engaged" | "paid">): number {
  return p.engaged > 0 ? Math.min(Math.round((p.paid / p.engaged) * 100), 100) : 0;
}

/**
 * État d'une promesse : soldée, couverte par un versement en attente de
 * validation, ou encore à verser (règle du legacy).
 */
export function promiseState(p: Pick<CompactPromise, "remaining" | "pending">): "settled" | "awaiting" | "due" {
  if (p.remaining <= 0) return "settled";
  return outstanding(p) <= 0 ? "awaiting" : "due";
}

/** Ce qu'on peut encore verser maintenant : le reste, moins les versements déjà en attente (legacy). */
export function outstanding(p: Pick<CompactPromise, "remaining" | "pending">): number {
  return Math.max(p.remaining - p.pending, 0);
}

import type { CompactPayable } from "../types";
import { toNumber, toText } from "./apiResponse";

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

/** Coordonnée de paiement d'un contributeur : un IBAN lisible, ou un autre moyen configuré. */
export interface PayoutMethod {
  type: string;
  iban: string;
  bic: string;
  favorite: boolean;
}

export interface PayoutRow {
  contributorId: string;
  name: string;
  email: string;
  amount: number;
  actionsCount: number;
  methods: PayoutMethod[];
}

/** Feuille de virement d'un jalon (getmilestonepayout, ou la réponse de paymilestone). */
export interface PayoutSheet {
  total: number;
  /** Reçu des financeurs sur le jalon : au-delà, le paiement se force. */
  available: number;
  rows: PayoutRow[];
}

type Raw = Record<string, unknown>;
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((r): r is Raw => !!r && typeof r === "object") : []);

export function toPayoutSheet(raw: Raw): PayoutSheet {
  return {
    total: toNumber(raw.total),
    available: toNumber(raw.available),
    rows: list(raw.rows).map((r) => ({
      contributorId: toText(r.contributorId),
      name: toText(r.name),
      email: toText(r.email),
      amount: toNumber(r.amount),
      actionsCount: toNumber(r.actionsCount),
      methods: list(r.paymentMethods).map((m) => ({ type: toText(m.type), iban: toText(m.iban), bic: toText(m.bic), favorite: m.favorite === true })),
    })),
  };
}

/** Contributeurs sans aucune coordonnée : le versement s'enregistre, le virement s'organise autrement. */
export const missingCoordinates = (sheet: PayoutSheet) => sheet.rows.filter((r) => r.methods.length === 0).length;

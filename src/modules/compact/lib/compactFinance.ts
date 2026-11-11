import type { CompactAction, CompactFinance, CompactFinanceMilestone, CompactFinancer } from "../types";
import { parseMongoDate } from "./compactHeader";

type Raw = Record<string, unknown>;

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown) => (v == null ? "" : String(v));
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((r): r is Raw => !!r && typeof r === "object") : []);

/** Part en pourcentage, bornée à 0–100 ; 0 sans total. */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.min(Math.max(Math.round((part / whole) * 100), 0), 100) : 0;
}

/** Un jalon clôturé ne se finance plus : le modal ne le liste pas (règle du legacy). */
function isClosed(m: Raw): boolean {
  return ["close", "closed"].includes(str(m.status || "open").toLowerCase());
}

function toFinancer(f: Raw): CompactFinancer {
  const engaged = num(f.engaged);
  const paid = num(f.paid);
  return {
    id: str(f.id),
    name: str(f.name),
    engaged,
    paid,
    remaining: f.remaining != null ? num(f.remaining) : Math.max(engaged - paid, 0),
    logs: rows(f.logs).map((l) => ({
      amount: num(l.amount),
      date: parseMongoDate(l.date)?.toISOString() ?? null,
      validated: l.confirmation === "validated",
    })),
    canPay: f.canPay === true,
    target: {
      answerId: str(f.answerId),
      depenseKey: str(f.depenseKey),
      finkey: str(f.finkey),
      finIndex: toFinIndex(f.finIndex),
    },
  };
}

/** Rang de la promesse dans la dépense : un entier, ou null s'il manque. */
export function toFinIndex(v: unknown): number | null {
  return v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
}

/** Promesse proposée par défaut sur un jalon : ce qui manque pour couvrir son budget (legacy). */
export function pledgeGap(m: Pick<CompactFinanceMilestone, "target" | "raised">): number {
  return Math.max(Math.round(m.target - m.raised), 0);
}

/** Réponse de getprojectfinance → modèle du modal ; les jalons clôturés sont écartés et comptés. */
export function toFinance(raw: Raw): CompactFinance {
  const pay = (raw.progressionPayement ?? {}) as Raw;
  const all = rows(raw.milestonesFinancement);
  const open = all.filter((m) => !isClosed(m));
  const milestones: CompactFinanceMilestone[] = open.map((m) => {
    const target = num(m.target);
    const raised = num(m.raised);
    return {
      id: str(m.milestoneId),
      name: str(m.name),
      target,
      raised,
      paid: num(m.paid),
      spent: num(m.spent),
      reached: target > 0 && raised >= target,
      financers: rows(m.financers).map(toFinancer),
      answerId: str(m.answerId),
    };
  });
  return {
    name: str(raw.name),
    financed: num(pay.totalFinancement),
    budget: num(pay.totalDepense),
    received: num(pay.totalPaid),
    spent: num(pay.totalSpent),
    milestones,
    closedCount: all.length - open.length,
    financeActive: str(raw.answerId) !== "" || all.some((m) => str(m.answerId) !== ""),
    identities: rows(raw.financerIdentities)
      .map((i) => ({ id: str(i.id), name: str(i.name) }))
      .filter((i) => i.id !== ""),
  };
}

/** Statut lisible d'une action de jalon : « à tester », « next »… vivent dans les tags. */
export function actionStage(action: Pick<CompactAction, "status" | "tags">): "done" | "totest" | "next" | "discuter" | "todo" {
  if (action.status === "done") return "done";
  for (const tag of ["totest", "next", "discuter"] as const) {
    if (action.tags.includes(tag)) return tag;
  }
  return "todo";
}

/**
 * Ce qu'un jalon dit à celui qui finance, du plus utile au moins utile :
 * couvert, ce qu'il manque, de l'argent promis sans budget fixé, ou rien.
 */
export type MilestoneFunding =
  | { kind: "covered" }
  | { kind: "short"; gap: number }
  | { kind: "unbudgeted" }
  | { kind: "empty" };

export function milestoneFunding(m: Pick<CompactFinanceMilestone, "target" | "raised">): MilestoneFunding {
  if (m.target > 0) return m.raised >= m.target ? { kind: "covered" } : { kind: "short", gap: pledgeGap(m) };
  return m.raised > 0 ? { kind: "unbudgeted" } : { kind: "empty" };
}

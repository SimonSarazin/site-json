import Cocolight from "@communecter/cocolight-api-client";
import { isPlainObj } from "@/lib/costumLists";

/**
 * Lecture des réponses backend de compact. Le SDK les type `any` : on les
 * reçoit en `unknown` et on les lit par gardes de type, sans cast `as`
 * (cf. doc/bonnes-pratique.md § 8). Une ligne ou un champ malformé est
 * écarté ou vaut sa valeur neutre, au lieu de casser l'affichage.
 */

/** Objet JSON (ni tableau, ni `null`). */
export type JsonRecord = Record<string, unknown>;

/** Garde : objet JSON. */
export const isRecord = isPlainObj;

/** Lignes objet d'un tableau JSON ; le reste est écarté. Pas un tableau : aucune ligne. */
export function records(value: unknown): JsonRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

/** Champ `key` d'un objet JSON ; `undefined` si `value` n'en est pas un. */
export function field(value: unknown, key: string): unknown {
  return isRecord(value) ? value[key] : undefined;
}

/** Champ texte `key`, ou `undefined`. */
export function textField(value: unknown, key: string): string | undefined {
  const v = field(value, key);
  return typeof v === "string" ? v : undefined;
}

/** Nombre fini (nombre ou texte numérique), sinon 0. */
export function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Texte tel quel, nombre fini écrit en texte ; tout le reste (`null`, objet, booléen) vaut `""`. */
export function toText(value: unknown): string {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

/** Horodatage numérique non nul ; `null` si absent, vide, illisible ou à 0. */
export function toTimestamp(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n !== 0 ? n : null;
}

/**
 * Message d'un refus : `msg` (opérations AAP, listes) ou `error` (écritures
 * compact), le premier texte non vide ; sinon `fallback`.
 */
export function refusal(value: unknown, fallback: string): string {
  return textField(value, "msg") || textField(value, "error") || fallback;
}

/** Réponse acceptée des endpoints compact (`{ result: true, … }`), sinon `null`. */
export function okRecord(value: unknown): JsonRecord | null {
  return isRecord(value) && value.result === true ? value : null;
}

/** Réponse acceptée des opérations AAP (`{ success: 1, … }`), sinon `null`. */
export function aapRecord(value: unknown): JsonRecord | null {
  return isRecord(value) && value.success === 1 ? value : null;
}

/**
 * Réponse d'un endpoint, refus compris. Sur un `{result: false}` servi en 200, le SDK lève
 * `ApiResponseError` avec pour message `msg`, absent des refus compact (`error`, `code`) : il
 * vaudrait « Erreur inconnue » et le code serait perdu. On rend alors l'enveloppe du refus, que
 * l'appelant lit comme toute réponse (`okRecord`, `refusal`, `code`).
 */
export async function settle(call: Promise<unknown>): Promise<unknown> {
  try {
    return await call;
  } catch (error) {
    if (error instanceof Cocolight.error.ApiResponseError) return error.responseData;
    throw error;
  }
}

export type CompactAccessReason = "notMember" | "authRequired";

/** Refus d'accès des endpoints compact (`CompactPayload::accessError`), lus à leur texte exact. */
const ACCESS_REFUSALS = new Map<string, CompactAccessReason>([
  ["You are not a member of this element.", "notMember"],
  ["Authentication required.", "authRequired"],
]);

/** Le backend refuse l'accès au contexte : l'écran l'explique, sans « Réessayer ». */
export class CompactAccessError extends Error {
  constructor(
    message: string,
    readonly reason: CompactAccessReason,
  ) {
    super(message);
    this.name = "CompactAccessError";
  }
}

/** Refus d'accès lu dans une réponse refusée, sinon `null`. */
export function accessRefusal(value: unknown): CompactAccessError | null {
  const message = textField(value, "error");
  const reason = message ? ACCESS_REFUSALS.get(message) : undefined;
  return message && reason ? new CompactAccessError(message, reason) : null;
}

/** Message d'une erreur attrapée (`catch` reçoit un `unknown`). */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

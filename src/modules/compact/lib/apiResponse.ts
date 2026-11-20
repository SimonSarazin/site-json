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

/** Message d'une erreur attrapée (`catch` reçoit un `unknown`). */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

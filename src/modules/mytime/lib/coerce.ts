/**
 * Lecture prudente des réponses du backend (endpoints compact, entités du SDK) : des type
 * guards et des coercions plutôt que des casts `as`, pour qu'une réponse inattendue donne
 * une valeur vide ou une erreur claire, jamais un objet faussement typé.
 */
import type { CompactDashboardData } from "@/modules/compact/types";

export type UnknownRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** L'objet, ou `{}` pour tout le reste : de quoi lire un champ sans planter. */
export const record = (value: unknown): UnknownRecord => (isRecord(value) ? value : {});

/** Nombre fini, sinon 0 (le backend sert souvent les nombres en chaînes). */
export const num = (value: unknown): number => (Number.isFinite(Number(value)) ? Number(value) : 0);

/** Chaîne ; un nombre est converti (identifiants), le reste donne "". */
export const str = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

/** Les objets d'une liste ; tout ce qui n'est pas un tableau donne []. */
export const rows = (value: unknown): UnknownRecord[] => (Array.isArray(value) ? value.filter(isRecord) : []);

export type OkResponse = { result: true } & UnknownRecord;

/** Réponse acceptée par le backend (`{result: true, …}`). */
export function isOkResponse(value: unknown): value is OkResponse {
  return isRecord(value) && value.result === true;
}

/**
 * La réponse si elle est acceptée ; sinon une erreur portant le message du backend
 * (`msg`/`error`, ex. « non membre »), à défaut `fallback`.
 */
export function okOrThrow(value: unknown, fallback: string): OkResponse {
  if (isOkResponse(value)) return value;
  const refusal = record(value);
  throw new Error(str(refusal.msg) || str(refusal.error) || fallback);
}

/**
 * Tableau de bord compact : les champs que MyTime lit sont présents — `projects` (sélecteur de
 * projet), `community.activeUsers` et `community.members` (écran Contexte). Tout champ lu ici
 * doit y figurer : la garde type la réponse entière, un champ absent planterait à la lecture.
 */
export function isCompactDashboard(value: unknown): value is CompactDashboardData & OkResponse {
  if (!isOkResponse(value) || !Array.isArray(value.projects) || !isRecord(value.community)) return false;
  return Array.isArray(value.community.activeUsers) && Array.isArray(value.community.members);
}

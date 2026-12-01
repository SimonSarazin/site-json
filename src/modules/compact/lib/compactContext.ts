/** Types d'entité porteuse que les endpoints compact acceptent. */
export type CompactContextType = "organizations" | "projects";

/** Garde : un type de contexte accepté par compact. */
export function isCompactContextType(value: unknown): value is CompactContextType {
  return value === "organizations" || value === "projects";
}

/**
 * `contextType` du site, vérifié avant un appel compact. Les requêtes ne
 * partent qu'avec un contexte présent ; un autre type (citoyen, événement…)
 * serait refusé par le serveur : on lève tout de suite, message à l'appui.
 */
export function compactContextType(value: string | undefined): CompactContextType {
  if (!isCompactContextType(value)) throw new Error(`Contexte non pris en charge par compact : ${value ?? "aucun"}`);
  return value;
}

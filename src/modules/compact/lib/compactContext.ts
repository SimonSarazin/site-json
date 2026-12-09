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

/**
 * Action personnelle : son parent n'est ni un projet ni une organisation — une personne, un
 * événement… Même règle que MyTime (`isPersonalAction`) et le legacy
 * (CompactPayload::isPersonalAction) : « Ma journée » lit les créneaux par utilisateur, une
 * action d'événement y apparaît et seul le contexte personnel l'accepte. Un `parentType`
 * absent vaut projet, comme côté serveur.
 */
export const isPersonalParent = (parentType: string | undefined) => !!parentType && !isCompactContextType(parentType);

/** Contexte d'une écriture compact : celui du site, ou le contexte personnel. */
export interface CompactWriteContext {
  contextId: string;
  contextType: CompactContextType | "citoyens";
}

/**
 * Contexte d'une écriture (`compact/slot`, `compact/done`) : le serveur exige que le parent de
 * l'action soit le contexte ou l'un de ses projets. Une action personnelle n'appartient pas au
 * site : envoyée dans son contexte, elle était refusée (créneau ni déplacé ni étiré). Elle
 * s'écrit dans le contexte personnel (soi, sans crédits), comme dans MyTime.
 */
export function writeContext(
  parentType: string | undefined,
  site: { contextId?: string | null; contextType?: string | null },
  userId: string | null | undefined,
): CompactWriteContext {
  if (isPersonalParent(parentType)) {
    if (!userId) throw new Error("Action personnelle : utilisateur non connecté");
    return { contextId: userId, contextType: "citoyens" };
  }
  if (!site.contextId) throw new Error("Contexte compact absent");
  return { contextId: site.contextId, contextType: compactContextType(site.contextType ?? undefined) };
}

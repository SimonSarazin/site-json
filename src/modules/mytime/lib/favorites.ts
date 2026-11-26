/**
 * Favoris (étoiles) de l'utilisateur. Communecter les range dans `collections.favorites`
 * de la personne — servie par `/me`, d'où ils se lisent sans appel de plus —, par type puis
 * par id (`{ organizations: { <id>: date } }`) ; d'anciens comptes les ont sous `favoris`,
 * ou en liste. Compact ajoute ses propres favoris de projets (`oceco.favoris`, absent de
 * `/me`) : ils arrivent par le tableau de bord, en `isFavorite` sur chaque projet.
 */
import { isRecord, record, str } from "./coerce";

export type FavoriteType = "organizations" | "projects";

/** Ids étoilés d'un type, lus dans les données serveur de la personne connectée. */
export function favoriteIds(person: unknown, type: FavoriteType): Set<string> {
  const collections = record(record(person).collections);
  const ids = new Set<string>();
  for (const name of ["favorites", "favoris"]) {
    const entries = record(collections[name])[type];
    if (Array.isArray(entries)) {
      for (const entry of entries) {
        const id = isRecord(entry) ? str(entry.id) : str(entry);
        if (id) ids.add(id);
      }
    } else if (isRecord(entries)) {
      for (const id of Object.keys(entries)) ids.add(id);
    }
  }
  return ids;
}

/** Copie où les étoilés passent devant ; l'ordre reçu est gardé de part et d'autre. */
export function starredFirst<T extends { starred?: boolean }>(list: readonly T[]): T[] {
  return [...list.filter((item) => item.starred), ...list.filter((item) => !item.starred)];
}

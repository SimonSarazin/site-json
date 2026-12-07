import type { ProfileInfoLinkedEntity } from "../schema";

/** Lien porté par la fiche LIÉE quand la config n'en déclare pas : les organisations contributrices
 *  d'un projet portent `links.projects.<projectId>` — le cas d'usage qui a motivé l'option. */
export const DEFAULT_LINK_FIELD = "links.projects";

/**
 * Filtre `searchCostum` des fiches liées à `entityId` : celles dont `<linkField>.<entityId>` existe,
 * bornées par `tags` si donnés. On cherche du CÔTÉ LIÉ parce qu'un lien de contribution ne dit rien
 * de la nature de l'organisation (lieu de santé, porteur…) — l'étiquette de la fiche liée, si.
 */
export function buildLinkedEntityFilter(
  entityId: string,
  conf: Pick<ProfileInfoLinkedEntity, "linkField" | "tags">,
): Record<string, unknown> {
  const filters: Record<string, unknown> = {
    [`${conf.linkField ?? DEFAULT_LINK_FIELD}.${entityId}`]: { $exists: true },
  };
  if (conf.tags?.length) filters.tags = { $in: [...conf.tags] };
  return filters;
}

/**
 * La requête ne part que si elle peut rendre quelque chose : un id (sinon la clé `<linkField>.`
 * matcherait au hasard) et, pour `onlyParent`, au moins un parent déclaré (sinon toutes les fiches
 * seraient écartées après coup — une requête pour rien à chaque fiche sans porteur).
 */
export function isLinkedEntityQueryEnabled(
  entityId: string,
  conf: Pick<ProfileInfoLinkedEntity, "onlyParent">,
  parentIds: readonly string[],
): boolean {
  return entityId.length > 0 && (!conf.onlyParent || parentIds.length > 0);
}

/** Ids des fiches déclarées dans `parent` (objet `{<id>: {type, name}}` du serveur). */
export function parentIdsOf(parent: unknown): string[] {
  return parent && typeof parent === "object" && !Array.isArray(parent) ? Object.keys(parent) : [];
}

export interface LinkedEntityRow {
  id: string;
  name: string;
  /** `null` : pas de lien vers la fiche, le nom s'affiche seul. */
  slug: string | null;
}

/** Lignes à afficher, `onlyParent` appliqué ; une fiche sans nom est écartée (rien à montrer). */
export function linkedEntityRows(
  items: ReadonlyArray<{ id?: unknown; serverData?: unknown }>,
  opts: { onlyParent?: boolean; parentIds: readonly string[] },
): LinkedEntityRow[] {
  const rows: LinkedEntityRow[] = [];
  for (const it of items) {
    const id = String(it.id ?? "");
    if (opts.onlyParent && !opts.parentIds.includes(id)) continue;
    const sd = (it.serverData ?? {}) as Record<string, unknown>;
    const name = typeof sd.name === "string" ? sd.name.trim() : "";
    if (!name) continue;
    rows.push({ id, name, slug: typeof sd.slug === "string" && sd.slug ? sd.slug : null });
  }
  return rows;
}

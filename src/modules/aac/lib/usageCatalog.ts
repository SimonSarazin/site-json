/**
 * Lieux déclarant un commun dans le formulaire d'usage du site — fonctions PURES.
 *
 * Le formulaire ne connaît que des outils : un admin rattache un outil à un commun dans le
 * catalogue (`toolsCatalog`), et les lieux qui déclarent cet outil utilisent donc le commun.
 */
import type { ToolCatalogItem, ToolUser } from "@communecter/cocolight-api-client";

/** Où le catalogue d'outils lit les réponses d'usage. */
export interface UsageCatalog {
  formId: string;
  step: string;
  finderPath: string;
}

/** Un lieu (organisation, projet…) ayant déclaré l'usage du commun. */
export interface CommunDeclaredPlace {
  id: string;
  name: string;
}

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * La section `toolsCatalog` du site qui porte le formulaire d'usage. Ses `step` et `finderPath`
 * donnent à la fiche le même périmètre que le catalogue. `null` si aucune n'est complète.
 */
export function findUsageCatalog(pages: unknown, usageFormId: string | null): UsageCatalog | null {
  if (!usageFormId) return null;
  for (const page of list(pages)) {
    for (const section of list(rec(page).sections)) {
      if (rec(section).type !== "toolsCatalog") continue;
      const props = rec(rec(section).props);
      const step = text(props.step);
      const finderPath = text(props.finderPath);
      if (text(props.formId) === usageFormId && step && finderPath) {
        return { formId: usageFormId, step, finderPath };
      }
    }
  }
  return null;
}

/** Les outils du catalogue rattachés au commun. */
export function toolsOfCommun(tools: readonly ToolCatalogItem[], communId: string): ToolCatalogItem[] {
  const id = communId.toLowerCase();
  return tools.filter((tool) => tool.communId !== "" && tool.communId.toLowerCase() === id);
}

/** Les lieux distincts : un lieu compte une fois, quel que soit le nombre de besoins ou d'outils déclarés. */
export function distinctPlaces(users: readonly ToolUser[]): CommunDeclaredPlace[] {
  const places = new Map<string, CommunDeclaredPlace>();
  for (const user of users) {
    const id = text(user.placeId);
    if (id && !places.has(id)) places.set(id, { id, name: text(user.placeName) });
  }
  return [...places.values()];
}

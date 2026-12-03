/**
 * Indicateurs d'impact de la fiche d'un commun — fonctions PURES.
 *
 * Un indicateur compte la mobilisation réelle autour du commun : les structures qui l'utilisent
 * et les personnes qui s'y impliquent. Il est calculé depuis les liens de la réponse et du projet
 * lié, en identifiants distincts, et n'est rendu que s'il est non nul (doc/34 §3.4,
 * « Indicateurs d'impact »).
 */

export type CommunImpactId = "structures" | "people" | "volunteers";

export interface CommunImpactItem {
  id: CommunImpactId;
  value: number;
  /** Ancre de la section qui liste l'ensemble compté, quand la fiche en a une. */
  sectionId?: string;
}

export interface CommunImpactInput {
  /** La réponse du commun : `links.tls`, `links.contributors`, `vote`. */
  answer: unknown;
  /** Structures déclarées dans le formulaire d'usage du site (`useCommunDeclaredPlaces`). */
  declaredStructureIds?: readonly string[];
  /** Porteur·euses : le déposant et les co-éditeurs. */
  ownerIds: readonly string[];
  /** Le projet lié (phase `project`), avec son `links.contributors` brut ; `null` sans projet. */
  project: { contributors: unknown } | null;
}

type Rec = Record<string, unknown>;

const rec = (v: unknown): Rec =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {};

const isOn = (flag: unknown): boolean => flag === true || flag === "true";

/** Les identifiants d'une map `{ id: … }` ; `[]`, `{}`, `null` ou un scalaire n'en donnent aucun. */
export function idsOf(value: unknown): string[] {
  return Object.keys(rec(value)).filter((id) => id.trim() !== "");
}

/** Les contributeurs validés d'un projet : ni demande à valider, ni invitation en cours (filtre de l'onglet Communauté). */
export function validatedContributorIds(links: unknown): string[] {
  return Object.entries(rec(links))
    .filter(([id, link]) => id.trim() !== "" && !isOn(rec(link).toBeValidated) && !isOn(rec(link).isInviting))
    .map(([id]) => id);
}

/**
 * Les indicateurs dans l'ordre d'affichage, à 0 exclus :
 *  - structures utilisatrices : `links.tls` (« J'utilise ») ∪ formulaire d'usage ;
 *  - personnes impliquées : bénévoles ∪ intéressé·es (`vote`) ∪ structures ∪ porteur·euses ;
 *  - bénévoles : `links.contributors` de la réponse ∪ contributeurs validés du projet.
 */
export function buildCommunImpact({
  answer,
  declaredStructureIds = [],
  ownerIds,
  project,
}: CommunImpactInput): CommunImpactItem[] {
  const links = rec(rec(answer).links);

  const structures = new Set([...idsOf(links.tls), ...declaredStructureIds]);
  const volunteers = new Set([
    ...idsOf(links.contributors),
    ...(project ? validatedContributorIds(project.contributors) : []),
  ]);
  const people = new Set([
    ...volunteers,
    ...idsOf(rec(answer).vote),
    ...structures,
    ...ownerIds.filter((id) => id.trim() !== ""),
  ]);

  const items: CommunImpactItem[] = [
    { id: "structures", value: structures.size },
    { id: "people", value: people.size },
    project
      ? { id: "volunteers", value: volunteers.size, sectionId: "contributeurs" }
      : { id: "volunteers", value: volunteers.size },
  ];
  return items.filter((item) => item.value > 0);
}

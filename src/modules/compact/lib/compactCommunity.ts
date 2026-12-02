import type { CompactAction, CompactDashboardData, CompactPerson } from "../types";

export interface CommunityRow {
  person: CompactPerson;
  /** Rôles de la personne dans le contexte, dans l'ordre des groupes. */
  roles: string[];
  /** Actions de la période où elle est contributrice. */
  actionCount: number;
}

/** Minuscules sans accents : « Héry » se trouve en tapant « hery ». */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Nombre d'actions de la période par contributeur. */
export function actionCountByPerson(actions: CompactAction[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const action of actions) {
    for (const id of action.contributorIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/**
 * Lignes de l'annuaire : actifs seuls ou tous les membres, filtrés par rôle
 * et par nom, triés par activité puis par nom. Un actif qui n'est pas membre
 * (contributeur extérieur) reste listé en mode « actifs ».
 */
export function communityRows(
  community: CompactDashboardData["community"],
  actions: CompactAction[],
  { scope, role, query }: { scope: "active" | "all"; role: string | null; query: string },
): CommunityRow[] {
  const rolesByPerson = new Map<string, string[]>();
  for (const r of community.roles) {
    for (const id of r.memberIds) rolesByPerson.set(id, [...(rolesByPerson.get(id) ?? []), r.name]);
  }
  const counts = actionCountByPerson(actions);
  const roleIds = role ? new Set(community.roles.find((r) => r.name === role)?.memberIds ?? []) : null;
  const q = normalize(query);
  const source = scope === "active" ? community.activeUsers : community.members;

  return source
    .filter((p) => (!roleIds || roleIds.has(p.id)) && (!q || normalize(p.name).includes(q)))
    .map((person) => ({ person, roles: rolesByPerson.get(person.id) ?? [], actionCount: counts.get(person.id) ?? 0 }))
    .sort((a, b) => b.actionCount - a.actionCount || a.person.name.localeCompare(b.person.name));
}

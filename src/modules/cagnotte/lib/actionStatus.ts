/**
 * Statut visible d'une action, lu comme `getActionStatus` (compactDashboard.php) : `set_status`
 * range `totest`, `next` et `discuter` en `todo` + tag, `tracking` en `todo` + `tracking: true`.
 * Affichage et formulaire seulement : les droits se calculent sur `normalizeActionStatus`.
 */
import { asRecord } from "@/modules/cagnotte/utils/coerce";
import { ACTION_VISIBLE_STATUSES, type ActionVisibleStatus } from "@/modules/cagnotte/types";

export function isActionVisibleStatus(value: unknown): value is ActionVisibleStatus {
  return typeof value === "string" && (ACTION_VISIBLE_STATUSES as readonly string[]).includes(value);
}

/** Priorité : `done`, tag `totest`, `tracking`, tag `next`, tag `discuter`, sinon `todo`. */
export function readVisibleStatus(actionData: unknown): ActionVisibleStatus {
  const record = asRecord(actionData);
  if (String(record.status ?? "").toLowerCase() === "done") return "done";

  const tags = Array.isArray(record.tags)
    ? record.tags.map((tag) => String(tag).toLowerCase())
    : [];
  if (tags.includes("totest")) return "totest";
  if (record.tracking === true || record.tracking === "true") return "tracking";
  if (tags.includes("next")) return "next";
  if (tags.includes("discuter")) return "discuter";
  return "todo";
}

/** Tags qui portent un statut visible : le sélecteur de statut les gère, pas le champ tags. */
export const ACTION_STATUS_TAGS: readonly ActionVisibleStatus[] = ["totest", "next", "discuter"];

const isStatusTag = (tag: string) => (ACTION_STATUS_TAGS as readonly string[]).includes(tag.trim().toLowerCase());

/** Tags libres : sans les tags d'état. */
export function withoutStatusTags(tags: readonly string[]): string[] {
  return tags.filter((tag) => !isStatusTag(tag));
}

const sameTags = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && [...a].sort().join("\u0000") === [...b].sort().join("\u0000");

/**
 * Tags à enregistrer quand la fiche montre statut ET tags : les tags libres saisis (sans tag
 * d'état), plus celui du statut choisi (`set_status` le pose aussi, `save()` ne doit pas
 * l'effacer). Tags libres et statut inchangés : les tags d'origine tels quels.
 */
export function mergeStatusTags(
  previousTags: readonly string[],
  previousStatus: ActionVisibleStatus,
  nextFreeTags: readonly string[],
  nextStatus: ActionVisibleStatus,
): string[] {
  const freeTags = withoutStatusTags(nextFreeTags);
  if (previousStatus === nextStatus && sameTags(withoutStatusTags(previousTags), freeTags)) {
    return [...previousTags];
  }
  return [...freeTags, ...(ACTION_STATUS_TAGS.includes(nextStatus) ? [nextStatus] : [])];
}

/**
 * Ajout en lot d'actions sur un jalon : une liste à puces, telle qu'on
 * l'écrit dans des notes de réunion (format du legacy).
 *
 *     - préparer le dossier
 *         - relire le budget
 *     - envoyer aux partenaires
 *
 * Une ligne au ras de la marge est une action, une ligne indentée une
 * sous-tâche de celle qui la précède. Les puces sont facultatives ; une
 * tabulation vaut quatre espaces.
 */

export const BATCH_LABEL_MAX = 200;
export const BATCH_MAX_ACTIONS = 100;
const BULLET = /^[-*•+]\s*/;

export interface BatchItem {
  name: string;
  tasks: string[];
}

export type BatchErrorKind = "empty" | "tooMany" | "orphan";

export interface BatchParse {
  items: BatchItem[];
  errors: { line: number; kind: BatchErrorKind }[];
}

export function parseBatch(text: string): BatchParse {
  const items: BatchItem[] = [];
  const errors: BatchParse["errors"] = [];
  text.split("\n").forEach((raw, index) => {
    const line = raw.replace(/\t/g, "    ");
    if (!line.trim()) return;
    const indent = line.length - line.replace(/^ +/, "").length;
    const label = line.trim().replace(BULLET, "").trim().slice(0, BATCH_LABEL_MAX);
    if (!label) return void errors.push({ line: index + 1, kind: "empty" });
    if (indent === 0) {
      if (items.length >= BATCH_MAX_ACTIONS) return void errors.push({ line: index + 1, kind: "tooMany" });
      items.push({ name: label, tasks: [] });
      return;
    }
    if (!items.length) return void errors.push({ line: index + 1, kind: "orphan" });
    items[items.length - 1].tasks.push(label);
  });
  return { items, errors };
}

/** Le texte d'une liste d'actions, pour ne laisser dans la zone de saisie que ce qui reste à créer. */
export function batchToText(items: BatchItem[]): string {
  return items.map((i) => [`- ${i.name}`, ...i.tasks.map((t) => `    - ${t}`)].join("\n")).join("\n");
}

/**
 * Statut choisi pour tout le lot. La création pose toujours `todo` : « next »
 * et « à discuter » vivent dans les tags (comme set_status et le panneau
 * Jalons les lisent).
 */
export type BatchStage = "todo" | "next" | "discuter";
export const stageTags = (stage: BatchStage): string[] => (stage === "todo" ? [] : [stage]);

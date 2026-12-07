export interface ReactionWrite {
  /** Chemin envoyé à `updateField`. */
  path: string;
  /** Valeur écrite à ce chemin. */
  value: Record<string, unknown>;
  /** Préfixe des chemins `setType` relatifs à l'entrée (`""` ou `"<id>."`, `"contributors.<id>."`…). */
  prefix: string;
}

/**
 * Écriture d'une réaction `<path>.<reactorId>` dans une réponse.
 * Mongo refuse `$set` sur une clé d'un tableau : si un niveau du chemin est un tableau vide,
 * la map entière est écrite à ce niveau.
 */
export function planReactionWrite(
  answerData: unknown,
  path: string,
  reactorId: string,
  entry: Record<string, unknown>
): ReactionWrite {
  const segments = path.split(".");
  let node: unknown = answerData;
  for (let i = 0; i < segments.length; i++) {
    node = node && typeof node === "object" ? (node as Record<string, unknown>)[segments[i]] : undefined;
    if (Array.isArray(node) && node.length === 0) {
      const rest = [...segments.slice(i + 1), reactorId];
      const value = rest.reduceRight<Record<string, unknown>>((acc, key) => ({ [key]: acc }), entry);
      return {
        path: segments.slice(0, i + 1).join("."),
        value,
        prefix: `${rest.join(".")}.`,
      };
    }
    if (!node || typeof node !== "object" || Array.isArray(node)) break;
  }
  return { path: `${path}.${reactorId}`, value: entry, prefix: "" };
}

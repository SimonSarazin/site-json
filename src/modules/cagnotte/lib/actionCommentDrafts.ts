/** Commentaires saisis à la création d'une action, publiés une fois l'action enregistrée. */
import type { CommentImage, CommentMention, SendDraft } from "@/modules/comment";

export interface ActionCommentDraft {
  readonly text: string;
  readonly mentions: readonly CommentMention[];
  /** Images jointes, déjà téléversées sous l'auteur ; `url` est leur aperçu local. */
  readonly images: readonly CommentImage[];
}

/**
 * Brouillons non publiés réunis en un seul, que le fil de l'action reprend dans son composer.
 * Les aperçus locaux ne survivent pas à la modale : seuls les documents des images repartent.
 */
export function mergeDrafts(drafts: readonly ActionCommentDraft[]): SendDraft {
  const mentions = new Map<string, CommentMention>();
  for (const draft of drafts) {
    for (const mention of draft.mentions) if (!mentions.has(mention.id)) mentions.set(mention.id, mention);
  }
  return {
    text: drafts
      .map((draft) => draft.text)
      .filter((text) => text.length > 0)
      .join("\n\n"),
    mentions: [...mentions.values()],
    parentId: null,
    images: drafts.flatMap((draft) => draft.images.map((image) => ({ ...image, url: null, thumbUrl: null }))),
  };
}

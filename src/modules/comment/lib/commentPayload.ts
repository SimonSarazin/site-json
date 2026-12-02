import { toMediaImgPayload } from "./commentImages";
import { toMentionPayload } from "./linkifyMentions";
import type { CommentMention } from "../types";

/** Ce qu'un message envoie : son markdown, les personnes qu'il cite, ses images déjà téléversées. */
export interface CommentPayloadInput {
  readonly text: string;
  readonly mentions?: readonly CommentMention[];
  readonly imageDocIds?: readonly string[];
}

/**
 * Charge utile d'écriture d'un message. `mentions` seulement s'il y en a : le schéma refuse un
 * tableau vide. `markdownActive` toujours vrai : le composer n'écrit que du markdown, le legacy ne
 * met en forme qu'avec ce drapeau, et `Comment::insert` le remet à faux quand il manque.
 */
export function buildCommentPayload(
  { text, mentions, imageDocIds }: CommentPayloadInput,
  path: string | null,
): Record<string, unknown> {
  const payload: Record<string, unknown> = { text, markdownActive: true };
  if (path) payload.path = path;
  const list = toMentionPayload(mentions ?? []);
  if (list.length > 0) payload.mentions = list;
  const media = toMediaImgPayload(imageDocIds ?? []);
  if (media) payload.mediaImg = media;
  return payload;
}

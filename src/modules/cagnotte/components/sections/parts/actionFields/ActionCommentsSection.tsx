/**
 * Section « Commentaires » de la modale d'action (module comment, chargé à l'ouverture) : le fil
 * de l'action en édition, les commentaires à publier à la création. Elle se place hors du
 * `<form>` de la modale : ses boutons et ses formulaires ne doivent pas enregistrer l'action.
 */
import { Suspense, type ReactNode } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { useT } from "@/hooks/useT";
import type { ActionCommentDraftsProps } from "./ActionCommentDrafts";
import type { ActionCommentThreadProps } from "./ActionCommentThread";
import { ActionSection } from "./ActionSection";
import { ActionCommentDraftsChunk } from "./actionCommentDraftsChunk";
import { ActionCommentThreadChunk } from "./actionCommentThreadChunk";
import { COMMENTS_ZONE_ATTRIBUTE } from "./layout";

export type ActionCommentsLive = ActionCommentThreadProps;
export type ActionCommentDraftsLive = ActionCommentDraftsProps;

function CommentsShell({ idPrefix, aside, children }: { idPrefix: string; aside?: string; children: ReactNode }) {
  const t = useT("modules/cagnotte");
  return (
    <ActionSection
      id={`${idPrefix}-comments`}
      icon={MessageSquare}
      title={String(t("ActionFields.sections.comments"))}
      aside={aside}
    >
      <div {...{ [COMMENTS_ZONE_ATTRIBUTE]: "" }}>
        <Suspense
          fallback={
            <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {String(t("ActionFields.comments.loading"))}
            </p>
          }
        >
          {children}
        </Suspense>
      </div>
    </ActionSection>
  );
}

export function ActionCommentsSection({ idPrefix, comments }: { idPrefix: string; comments: ActionCommentsLive }) {
  return (
    <CommentsShell idPrefix={idPrefix}>
      <ActionCommentThreadChunk {...comments} />
    </CommentsShell>
  );
}

export function ActionCommentDraftsSection({ idPrefix, drafts }: { idPrefix: string; drafts: ActionCommentDraftsLive }) {
  const count = drafts.drafts.length;
  return (
    <CommentsShell idPrefix={idPrefix} aside={count > 0 ? String(count) : undefined}>
      <ActionCommentDraftsChunk {...drafts} />
    </CommentsShell>
  );
}

/** Fil de commentaires d'une action (module comment), chargé à la demande par `ActionCommentsSection`. */
import type { Action, Project } from "@communecter/cocolight-api-client";
import { CommentThread } from "@/modules/comment";

export interface ActionCommentThreadProps {
  action: Action;
  /** Projet de l'action : on y cherche les personnes à mentionner (`searchMembers` refuse les actions). */
  project: Project;
  /** Membre du projet : il peut écrire ; sinon le fil se lit seulement. */
  canComment: boolean;
}

export default function ActionCommentThread({ action, project, canComment }: ActionCommentThreadProps) {
  return (
    <CommentThread
      entity={action}
      scopeEntity={project}
      enabled={canComment}
      // Hauteur bornée : la liste défile, le composer reste visible.
      className="max-h-[min(28rem,55dvh)] rounded-lg border bg-background"
    />
  );
}

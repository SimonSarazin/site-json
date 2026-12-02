/**
 * Commentaires saisis à la création d'une action (module comment), chargés à la demande par
 * `ActionCommentDraftsSection`. Le composer du fil range chaque message dans une liste ; la
 * création les publie ensuite, dans l'ordre (`useCreateAction`).
 */
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { Project } from "@communecter/cocolight-api-client";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/useT";
import type { ActionCommentDraft } from "@/modules/cagnotte/lib/actionCommentDrafts";
import { CommentComposer, CommentImages, CommentMarkdown, useCommentImages, useInlineImageUpload } from "@/modules/comment";

export interface ActionCommentDraftsProps {
  /** Projet de l'action : on y cherche les personnes à mentionner. */
  project: Project;
  drafts: readonly ActionCommentDraft[];
  onDraftsChange: (drafts: ActionCommentDraft[]) => void;
  /** Un texte ou une image attend encore dans le composer. */
  onPendingChange: (pending: boolean) => void;
  disabled?: boolean;
}

export default function ActionCommentDrafts({
  project,
  drafts,
  onDraftsChange,
  onPendingChange,
  disabled = false,
}: ActionCommentDraftsProps) {
  const t = useT("modules/cagnotte");
  // Téléversées au choix, sous l'auteur, comme dans le fil : l'action n'existe pas encore.
  const images = useCommentImages();
  const uploadInlineImage = useInlineImageUpload();
  const [textEmpty, setTextEmpty] = useState(true);
  const pending = !textEmpty || images.items.length > 0;
  useEffect(() => {
    onPendingChange(pending);
  }, [pending, onPendingChange]);

  return (
    <div className="space-y-3">
      {drafts.length > 0 ? (
        <ul className="space-y-2" aria-label={String(t("ActionFields.comments.drafts.list"))}>
          {drafts.map((draft, index) => (
            <li key={index} className="flex items-start gap-2 rounded-lg border bg-background px-3 py-2">
              <div className="min-w-0 flex-1 space-y-2 text-sm">
                {draft.text ? <CommentMarkdown text={draft.text} mentions={draft.mentions} /> : null}
                {draft.images.length > 0 ? <CommentImages images={draft.images} /> : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={() => onDraftsChange(drafts.filter((_, other) => other !== index))}
                disabled={disabled}
                aria-label={String(t("ActionFields.comments.drafts.remove"))}
                title={String(t("ActionFields.comments.drafts.remove"))}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-xs text-muted-foreground">{String(t("ActionFields.comments.drafts.hint"))}</p>

      <CommentComposer
        entity={project}
        submitLabel={String(t("ActionFields.comments.drafts.add"))}
        disabled={disabled}
        images={images.supported ? images.items : undefined}
        onAddImages={images.supported ? images.add : undefined}
        onRemoveImage={images.supported ? images.remove : undefined}
        imagesFull={images.full}
        imagesBusy={images.busy}
        imageRejections={images.rejected}
        onUploadInlineImage={uploadInlineImage}
        onEmptyChange={setTextEmpty}
        onSubmit={(text, mentions) => {
          onDraftsChange([...drafts, { text, mentions, images: images.optimisticImages }]);
          images.reset();
        }}
        className="rounded-lg border bg-background"
      />
    </div>
  );
}

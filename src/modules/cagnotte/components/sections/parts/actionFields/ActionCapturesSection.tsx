/**
 * Section « Captures » de la modale d'action, comme la fiche compact legacy : images rattachées à
 * l'action (`action.getCaptures`), collées (Ctrl+V) n'importe où dans la modale, déposées ou
 * choisies ; vignettes ouvertes dans un nouvel onglet ; retrait confirmé. Hors du `<form>`.
 */
import { useEffect, useEffectEvent, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { ImagePlus, Images, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { Action, ActionCaptureInput } from "@communecter/cocolight-api-client";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useAddActionCapture, useDeleteActionCapture } from "@/modules/cagnotte/actions/mutations";
import { useActionCaptures } from "@/modules/cagnotte/hooks/useActionCaptures";
import { CAPTURE_ACCEPTED_TYPES, captureFiles, prepareCapture } from "@/modules/cagnotte/lib/imageCapture";
import { ActionSection } from "./ActionSection";
import { COMMENTS_ZONE_ATTRIBUTE } from "./layout";

export interface ActionCapturesLive {
  action: Action;
  /** Ajouter et retirer : droit d'édition de l'action. */
  canEdit: boolean;
}

export function ActionCapturesSection({
  idPrefix,
  captures,
  onChanged,
}: {
  idPrefix: string;
  captures: ActionCapturesLive;
  /** Après un ajout ou un retrait réussi. */
  onChanged?: () => void;
}) {
  const t = useT("modules/cagnotte");
  const { action, canEdit } = captures;
  const query = useActionCaptures(action);
  const add = useAddActionCapture(action);
  const remove = useDeleteActionCapture(action);
  const inputRef = useRef<HTMLInputElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [toRemove, setToRemove] = useState<string | null>(null);
  const list = query.data ?? [];

  // Une image par requête, comme le legacy : un échec n'emporte pas les suivantes.
  const upload = async (files: readonly File[]) => {
    const images = captureFiles(files);
    if (images.length === 0) {
      toast.error(String(t("ActionFields.captures.unsupported")));
      return;
    }
    const skipped = files.length - images.length;
    if (skipped > 0) toast.warning(String(t("ActionFields.captures.skipped", undefined, { count: skipped })));
    setPending((count) => count + images.length);
    let added = 0;
    for (const file of images) {
      let image: ActionCaptureInput;
      try {
        image = await prepareCapture(file);
      } catch {
        toast.error(String(t("ActionFields.captures.unreadable", undefined, { name: file.name })));
        setPending((count) => count - 1);
        continue;
      }
      try {
        await add.mutateAsync(image);
        added += 1;
      } catch {
        // L'échec d'envoi a déjà son toast (mutation).
      } finally {
        setPending((count) => count - 1);
      }
    }
    if (added > 0) {
      toast.success(String(t("ActionFields.captures.toasts.added", undefined, { count: added })));
      onChanged?.();
    }
  };

  // Collage dans toute la modale, sauf dans le fil de commentaires ou un collage déjà pris en charge.
  // Écouté sur `document` (la modale n'existe pas encore au montage de la section), mais retenu
  // seulement si sa cible est dans la modale de la section : accostée (compact), l'éditeur laisse
  // actives les fenêtres voisines, où une image collée n'est pas une capture de cette action.
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (event.defaultPrevented) return;
    const dialog = zoneRef.current?.closest('[role="dialog"]');
    if (!dialog || !(event.target instanceof Node) || !dialog.contains(event.target)) return;
    if (event.target instanceof Element && event.target.closest(`[${COMMENTS_ZONE_ATTRIBUTE}]`)) return;
    const files = captureFiles(event.clipboardData?.files);
    if (files.length === 0) return;
    event.preventDefault();
    void upload(files);
  });
  useEffect(() => {
    if (!canEdit) return;
    const listener = (event: ClipboardEvent) => onPaste(event);
    document.addEventListener("paste", listener);
    return () => document.removeEventListener("paste", listener);
  }, [canEdit]);

  const pick = () => inputRef.current?.click();
  const onZoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    pick();
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void upload(Array.from(event.dataTransfer.files));
  };

  return (
    <ActionSection
      id={`${idPrefix}-captures`}
      icon={Images}
      title={String(t("ActionFields.sections.captures"))}
      aside={list.length > 0 ? String(list.length) : undefined}
    >
      {query.isLoading ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {String(t("ActionFields.captures.loading"))}
        </p>
      ) : list.length === 0 && pending === 0 && !canEdit ? (
        <p className="text-xs text-muted-foreground">{String(t("ActionFields.captures.empty"))}</p>
      ) : null}

      {list.length > 0 || pending > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label={String(t("ActionFields.sections.captures"))}>
          {list.map((capture) => (
            <li key={capture.docId} className="group relative overflow-hidden rounded-lg border bg-muted">
              <a
                href={capture.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={String(t("ActionFields.captures.open", undefined, { name: capture.name }))}
              >
                <img src={capture.url} alt="" loading="lazy" className="h-20 w-full object-cover" />
              </a>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setToRemove(capture.docId)}
                  aria-label={String(t("ActionFields.captures.remove"))}
                  title={String(t("ActionFields.captures.remove"))}
                  className="absolute right-1 top-1 rounded-full bg-background/90 p-1 text-foreground shadow-sm hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
          {Array.from({ length: pending }, (_, index) => (
            <li key={`pending-${index}`} className="flex h-20 items-center justify-center rounded-lg border border-dashed bg-muted/50">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={String(t("ActionFields.captures.uploading"))} />
            </li>
          ))}
        </ul>
      ) : null}

      {canEdit ? (
        <div
          ref={zoneRef}
          role="button"
          tabIndex={0}
          onClick={pick}
          onKeyDown={onZoneKeyDown}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-3 text-center text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
            dragging && "border-primary bg-primary/5 text-foreground",
          )}
        >
          <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
          {String(t("ActionFields.captures.drop"))}
          <input
            ref={inputRef}
            type="file"
            accept={CAPTURE_ACCEPTED_TYPES.join(",")}
            multiple
            hidden
            onChange={(event) => {
              void upload(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
        </div>
      ) : null}

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(open) => {
          if (!open) setToRemove(null);
        }}
        title={String(t("ActionFields.captures.removeConfirm.title"))}
        description={String(t("ActionFields.captures.removeConfirm.description"))}
        confirmLabel={String(t("ActionFields.captures.removeConfirm.confirm"))}
        cancelLabel={String(t("ActionFields.captures.removeConfirm.cancel"))}
        isDestructive
        isPending={remove.isPending}
        onConfirm={() => {
          if (toRemove) remove.mutate(toRemove, { onSuccess: () => onChanged?.(), onSettled: () => setToRemove(null) });
        }}
      />
    </ActionSection>
  );
}

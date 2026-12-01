import { Layers } from "lucide-react";
import { useLoadNamespace } from "@/hooks/useLoadNamespace";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";

/**
 * « Aussi dans l'annuaire de … » : les autres appels qui publient ce commun (legacy « Les appels à
 * communs »). Rien sans autre annuaire.
 */
export function CommunOtherDirectoriesLine({ names, className }: { names: string[]; className?: string }) {
  useLoadNamespace("modules/aac");
  const t = useT("modules/aac");
  if (names.length === 0) return null;
  const liste = names.map((name) => String(t("detail.otherDirectories.quoted", undefined, { name }))).join(", ");
  return (
    <p className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)} data-commun-other-directories-line="">
      <Layers className="size-3.5 shrink-0" aria-hidden="true" />
      {String(t("detail.otherDirectories.alsoIn", undefined, { names: liste }))}
    </p>
  );
}

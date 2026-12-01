import { Lock } from "lucide-react";
import { useT } from "@/hooks/useT";
import { StatusPill } from "./StatusPill";

/** Pastille « Privé » : le commun n'est visible que de ses ayants droit. Annuaire (`sm`) et fiche (`md`). */
export function AacPrivateBadge({ size = "sm", className }: { size?: "sm" | "md"; className?: string }) {
  const t = useT("modules/aac");
  return (
    <StatusPill tone="primary" size={size} className={className}>
      <Lock className="h-3 w-3" aria-hidden="true" />
      {String(t("directory.card.private"))}
    </StatusPill>
  );
}

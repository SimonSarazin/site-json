import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

import { useT } from "@/hooks/useT";

import { candidatePlace, duplicateHintKey, type DuplicateLevel, type RankedDuplicate } from "../lib/entityDuplicates";

const HINT_CLASS: Record<DuplicateLevel, string> = {
  strong: "bg-warning text-warning-foreground",
  likely: "bg-muted text-foreground",
  possible: "bg-muted text-muted-foreground",
};

interface DuplicateMatchRowProps {
  match: RankedDuplicate<unknown>;
  /** Actions placées avant « Ouvrir la fiche ». */
  children?: ReactNode;
}

/** Une fiche existante : son nom, son lieu, l'indice qui l'a fait remonter et le lien vers elle. */
export function DuplicateMatchRow({ match, children }: DuplicateMatchRowProps) {
  const t = useT("modules/profil");
  const { candidate } = match;
  const place = candidatePlace(candidate);
  const hint = duplicateHintKey(match);

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-border/60 bg-background/70 p-3">
      <div className="min-w-0 flex-1 basis-48">
        {/* `wrap-anywhere` : un nom d'un seul tenant (URL, mot composé) fixerait sinon la largeur
            minimale de la ligne et ferait défiler le formulaire à l'horizontale sur mobile. */}
        <p className="wrap-anywhere text-sm font-semibold text-foreground">{candidate.name}</p>
        <p className="text-xs text-muted-foreground">{place || t("EntityDuplicates.placeUnknown")}</p>
        {hint && (
          <span className={`mt-1 inline-block rounded px-1.5 py-0.5 text-xs font-medium ${HINT_CLASS[match.level]}`}>{t(hint)}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {candidate.slug && (
          // Nouvel onglet : naviguer dans l'onglet courant quitterait le formulaire en cours,
          // et la garde « modifications non enregistrées » ne protège pas un changement de route.
          // Couleur du TEXTE, soulignée : `text-primary` ne fait que 3,25:1 en thème clair.
          <a
            href={`/profil/${encodeURIComponent(candidate.slug)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-foreground underline underline-offset-4 transition-colors duration-150 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            {t("EntityDuplicates.open")}
            <span className="sr-only"> — {candidate.name} {t("EntityDuplicates.newTab")}</span>
          </a>
        )}
      </div>
    </li>
  );
}

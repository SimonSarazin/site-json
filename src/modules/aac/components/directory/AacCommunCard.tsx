import { cn } from "@/lib/utils";
import { useT } from "@/hooks/useT";
import { AacHiddenTagsBadge } from "./AacHiddenTagsBadge";
import { AacCommunDeleteButton } from "./AacCommunDeleteButton";
import { AacCommunProjectLink } from "./AacCommunProjectLink";
import { AacPrivateBadge } from "../AacPrivateBadge";
import type { AacCommunCard as CommunCard } from "../../lib/parseAacAnswer";
import {
  AAC_VISIBLE_TAGS,
  formatAacAmount,
  progressBarWidth,
} from "../../lib/aacDisplay";
import { Link } from "react-router";
import { communPath } from "../../lib/communPath";

interface AacCommunCardProps {
  commun: CommunCard;
  /** Demande la suppression de CE commun. Absent ⇒ aucun bouton (le cas courant). */
  onRequestDelete?: (commun: CommunCard) => void;
  /** Une suppression est déjà en vol dans l'annuaire. */
  isDeleting?: boolean;
  className?: string;
}

/**
 * Carte d'un commun dans l'annuaire.
 *
 * Portage fidèle du gabarit legacy `federationDesCae_index.js` (rendu de
 * `.aac-card`) et de sa feuille `themes/CO2/assets/css/default/directory.css`.
 * Les mesures viennent de là : le thème CO2 pose `1rem = 10px`, donc `1.75rem`
 * → 17,5 px, `5.8rem` → 58 px, `min-height: 56rem` → 560 px.
 *
 * Le point de design à ne pas perdre : **le rythme vertical est FIGÉ**. Titre,
 * description, tags et montant occupent chacun une hauteur verrouillée, remplie
 * au besoin par du vide. C'est ce qui fait que, d'une carte à l'autre, les barres
 * de progression et les pieds de carte tombent sur la même ligne. Un `flex-grow`
 * donnerait une grille en dents de scie : c'est un choix de mise en page, pas une
 * commodité d'implémentation.
 *
 * Toute la carte mène à la fiche : lien étiré sur le titre jusqu'à l'`<article>`,
 * seul ancêtre positionné. Les éléments interactifs passent au-dessus (`relative z-10`).
 *
 * Les couleurs passent par les jetons du thème (`primary` pour la `color1` du
 * costum, `accent` pour sa `color3`) : la carte suit la palette du site, elle ne
 * la redéfinit pas.
 */
export function AacCommunCard({ commun, onRequestDelete, isDeleting, className }: AacCommunCardProps) {
  const t = useT("modules/aac");

  const hiddenTags = commun.tags.slice(AAC_VISIBLE_TAGS);
  const barWidth = progressBarWidth(commun.progressPercent);
  const isPending = commun.isSelected === false;

  return (
    <article
      className={cn(
        // Le padding enveloppe TOUT le contenu, image comprise — elle n'est pas
        // à fond perdu. La feuille partagée ne le porte pas (`.commun-card` y est
        // à `padding: 0`) : chaque bloc CMS le surcharge dans son propre `<style>`
        // scopé, comme le fait `communSlider.php`. La valeur vient donc du rendu
        // de référence, pas de `directory.css`.
        "group relative min-h-140 rounded-[10px] border bg-card p-5 transition-shadow hover:shadow-lg",
        // `isSelected === null` ⇒ indécidable : aucune question `choose` résolue,
        // ou aucun contexte identifié ⇒ carte NORMALE, aucun badge. Une réponse
        // sans étape d'évaluation n'est PAS ce cas-là : l'absence d'entrée vaut
        // « non sélectionné », donc `false` (cf. `parseAacAnswer`).
        isPending ? "border-accent" : "border-primary",
        className
      )}
    >
      {isPending && (
        // Sans événement de pointeur : le clic atteint le lien étiré, dessous.
        <span className="pointer-events-none absolute top-0 left-0 z-10 rounded-ss-lg rounded-ee-[11px] bg-accent/80 px-1.25 py-0.5 text-[11px] font-semibold text-accent-foreground shadow-[1px_2px_7px_0_rgba(82,79,82,0.7)] backdrop-blur-[10px]">
          {String(t("directory.card.pending"))}
        </span>
      )}

      {onRequestDelete && (
        // Coin haut DROIT : le badge « en attente » occupe déjà le coin gauche.
        // En surimpression et non dans le flux — le rythme vertical de la carte
        // est figé, et tout ce qui s'y insère décale les voisines.
        <div className="absolute top-1 right-1 z-10">
          <AacCommunDeleteButton
            communTitle={commun.title}
            onClick={() => onRequestDelete(commun)}
            disabled={isDeleting}
          />
        </div>
      )}

      <div className="relative block">
        {commun.imageUrl ? (
          <img
            src={commun.imageUrl}
            alt=""
            loading="lazy"
            className="h-40 w-full rounded-[10px] object-contain"
          />
        ) : (
          // Aplat neutre — jamais `thumbnail-default.jpg`, l'asset legacy
          // n'existe pas dans site-json.
          <div className="h-40 w-full rounded-[10px] bg-muted" />
        )}
        {/* Projet lié, en surimpression sur le visuel. */}
        <AacCommunProjectLink
          project={commun.project}
          className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-full border border-border bg-card/90 px-2 py-0.5 font-medium text-primary backdrop-blur-sm"
        />
        {commun.isPrivate ? <AacPrivateBadge className="absolute top-2 left-2" /> : null}
      </div>

      <div className="block pt-3">
        <div className="pb-px">
          <Link
            to={communPath(commun.id)}
            className="outline-none after:absolute after:inset-0 after:rounded-[10px] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            <h3 className="line-clamp-2 h-14.25 text-[17.5px] leading-[28.5px] font-medium text-primary">
              {commun.hasTitle ? commun.title : String(t("directory.card.untitled"))}
            </h3>
          </Link>
        </div>

        {/* Jamais vide : le legacy retombe sur « (Pas de description) » pour que
            la zone conserve sa hauteur et que le rythme tienne. */}
        {/* Semi-gras : `directory.css` dit `font-weight: 400`, mais les deux
            rendus de référence montrent une description grasse — encore une
            surcharge de bloc. La référence tranche. */}
        <p className="mb-1.25 line-clamp-3 h-18 text-sm leading-6 font-semibold text-foreground">
          {commun.description || String(t("directory.card.noDescription"))}
        </p>

        {/* Zone de tags TOUJOURS rendue, même sans tag (le legacy y pose un
            `&nbsp;`) : c'est une gouttière de hauteur fixe, pas un bloc optionnel. */}
        <div className="h-14.5 overflow-hidden">
          {commun.tags.slice(0, AAC_VISIBLE_TAGS).map((tag) => (
            <span
              key={tag}
              className="mr-1.25 mb-1.25 inline-block min-w-23 rounded-lg border border-accent bg-accent px-0.5 py-px text-center text-xs whitespace-nowrap text-accent-foreground"
            >
              {tag}
            </span>
          ))}
          <AacHiddenTagsBadge
            tags={hiddenTags}
            className="relative z-10 mr-1.25 mb-1.25 inline-block min-w-5 px-0.5 py-px text-xs"
          />
        </div>

        <div className="pb-1.25 text-center">
          {commun.hasFundingRequest ? (
            <span className="block truncate text-[31px] font-semibold">
              {formatAacAmount(commun.totalFunded)}
              <span aria-hidden="true">€</span>
            </span>
          ) : (
            // Réserve exactement la place du montant absent (`.collect-empty`).
            <span className="block h-11.07" aria-hidden="true" />
          )}
          <span className="block text-[14.5px] font-semibold">
            {String(
              t(
                commun.hasFundingRequest
                  ? "directory.card.collected"
                  : "directory.card.noFunding"
              )
            )}
          </span>
        </div>

        <div
          className="h-5 overflow-hidden rounded bg-muted shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)]"
          role="progressbar"
          aria-valuenow={commun.progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={String(t("directory.card.collected"))}
        >
          <div
            className="h-full bg-primary text-center text-xs leading-5 text-primary-foreground transition-[width] duration-500"
            style={{ width: `${barWidth}%` }}
          >
            {commun.progressPercent}%
          </div>
        </div>

        <div className="mt-6.25 flex items-center justify-between">
          <div className="text-base font-normal text-primary">
            <span className="block">
              {commun.usersCount}{" "}
              {String(
                t(commun.usersCount > 1 ? "directory.card.users" : "directory.card.user")
              )}
            </span>
            <span className="block">
              {commun.interestCount}{" "}
              {String(
                t(
                  commun.interestCount > 1
                    ? "directory.card.interested_other"
                    : "directory.card.interested_one"
                )
              )}
            </span>
          </div>

          {/* Raccourci du legacy vers la fiche, gardé au-dessus du lien étiré. */}
          <Link
            to={communPath(commun.id)}
            // Le nom du commun EST le libellé : une grille de 30 cartes
            // exposerait sinon 30 liens identiques dans la liste de liens d'un
            // lecteur d'écran, sans contexte programmatique pour les distinguer
            // (le conteneur est une grille d'`<article>` sans `aria-label`).
            aria-label={String(
              t("directory.card.viewDetail", undefined, {
                name: commun.hasTitle ? commun.title : String(t("directory.card.untitled")),
              })
            )}
            className="relative z-10 flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border-4 border-primary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
          >
            {/* Flèche courbe du legacy, reprise telle quelle : aucune icône Lucide
                ne correspond à ce tracé (viewBox 24, pivoté de 180°). */}
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              className="rotate-180"
              aria-hidden="true"
            >
              <g
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              >
                <path d="m8 5l-5 5l5 5" />
                <path d="M3 10h8c5.523 0 10 4.477 10 10v1" />
              </g>
            </svg>
          </Link>
        </div>
      </div>
    </article>
  );
}

export default AacCommunCard;

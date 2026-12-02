/**
 * Deux fenêtres côte à côte à partir de `xl` (36rem + 1rem + 42rem, centrées) : une liste et
 * l'éditeur d'une de ses lignes. En dessous, l'éditeur passe simplement par-dessus la liste.
 */
export const DOCKED_LIST = "xl:left-[calc(50%-21.5rem)] xl:z-[51] xl:w-[36rem]";
export const DOCKED_EDITOR = "max-h-[85dvh] xl:left-[calc(50%+18.5rem)] xl:w-[42rem] xl:max-w-none";

/**
 * « Ma journée » et « Ajouter à ma journée », à partir de `lg` : la journée à gauche, le
 * sélecteur (24rem) à droite, l'ensemble centré sur 79rem au plus — on glisse de l'un à l'autre.
 */
export const DOCKED_DAY =
  "lg:left-[max(1rem,calc(50%_-_39.5rem))] lg:z-[51] lg:w-[calc(min(79rem,100vw_-_2rem)_-_25rem)] lg:translate-x-0";
export const DOCKED_PICKER = "lg:left-auto lg:right-[max(1rem,calc(50%_-_39.5rem))] lg:w-[24rem] lg:translate-x-0";

/**
 * Un calendrier (« Ma journée », celui de l'équipe) et l'éditeur du créneau cliqué, à partir de
 * `xl` : l'éditeur (40rem) à droite, le calendrier prend le reste, l'ensemble centré sur 100rem
 * au plus. Les deux fenêtres ont la même hauteur que le calendrier (85dvh pour la journée,
 * 90dvh pour l'équipe) : mêmes bords haut et bas, un seul espace de travail. En dessous,
 * l'éditeur passe par-dessus, plafonné à la même hauteur.
 */
export const DOCKED_CALENDAR =
  "xl:left-[max(1rem,calc(50%_-_50rem))] xl:z-[51] xl:w-[calc(min(100rem,100vw_-_2rem)_-_41rem)] xl:translate-x-0";
const CALENDAR_EDITOR =
  "content-start xl:left-auto xl:right-[max(1rem,calc(50%_-_50rem))] xl:w-[40rem] xl:max-w-none xl:translate-x-0";
export const DOCKED_DAY_EDITOR = `max-h-[85dvh] xl:h-[85dvh] ${CALENDAR_EDITOR}`;
export const DOCKED_CALENDAR_EDITOR = `max-h-[90dvh] xl:h-[90dvh] ${CALENDAR_EDITOR}`;

/**
 * « Coûts et financement » avec les actions d'un jalon à sa droite (deux cartes d'une même
 * fenêtre), et l'éditeur d'une de ces actions encore à droite, à partir de `2xl` : l'éditeur
 * (36rem) d'un côté, la fenêtre prend le reste, l'ensemble centré sur 112rem au plus, les trois
 * cartes à la même hauteur (comme le legacy). En dessous, l'éditeur passe par-dessus.
 */
export const DOCKED_FINANCE =
  "2xl:left-[max(1rem,calc(50%_-_56rem))] 2xl:z-[51] 2xl:h-[88dvh] 2xl:w-[calc(min(112rem,100vw_-_2rem)_-_37rem)] 2xl:translate-x-0";
export const DOCKED_FINANCE_EDITOR =
  "max-h-[88dvh] content-start 2xl:h-[88dvh] 2xl:left-auto 2xl:right-[max(1rem,calc(50%_-_56rem))] 2xl:w-[36rem] 2xl:max-w-none 2xl:translate-x-0";

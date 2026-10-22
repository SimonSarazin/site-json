import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 1280px)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * Écran `xl` (≥ 1280 px) : seule taille où les colonnes se replient. En
 * dessous, la grille s'empile et un repli mémorisé ne doit pas masquer un
 * panneau. Faux côté serveur.
 */
export function useIsXl(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}

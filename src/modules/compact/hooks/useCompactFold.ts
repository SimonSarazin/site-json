import { useRef, useState } from "react";

/** Colonnes repliables : Actualités, Projets/Communauté, Jalons/Heures. */
export type FoldColumn = "news" | "side" | "mid";
export type FoldState = Record<FoldColumn, boolean>;

/** `news`/`side` : mêmes clés que le legacy — un repli choisi survit au rechargement. */
const FOLD_COLUMNS: readonly FoldColumn[] = ["news", "side", "mid"];
const STORAGE_KEYS: Record<FoldColumn, string> = {
  news: "compactNewsPanelCollapsed",
  side: "compactSidePanelsCollapsed",
  mid: "compactMidPanelsCollapsed",
};

function read(): FoldState {
  const state: FoldState = { news: false, side: false, mid: false };
  if (typeof window === "undefined") return state;
  for (const column of FOLD_COLUMNS) {
    try {
      state[column] = window.localStorage.getItem(STORAGE_KEYS[column]) === "1";
    } catch {
      // Stockage indisponible (navigation privée…) : on démarre déplié.
    }
  }
  return state;
}

/**
 * Repli des colonnes du tableau de bord.
 *
 * Deux origines : le bouton du panneau (choix de la personne, mémorisé) et la
 * sélection d'un contexte dans une colonne (projet ou personne → Projets/
 * Communauté, jalon → Jalons/Heures), qui la replie pour rendre la place.
 * Ce repli automatique n'est pas mémorisé, et il s'annule quand le contexte
 * qui l'a provoqué disparaît — sauf si la personne a entre-temps choisi
 * elle-même.
 */
export function useCompactFold() {
  const [fold, setFold] = useState<FoldState>(read);
  const auto = useRef<Record<FoldColumn, boolean>>({ news: false, side: false, mid: false });

  const toggle = (column: FoldColumn) => {
    auto.current[column] = false;
    const collapsed = !fold[column];
    setFold((f) => ({ ...f, [column]: collapsed }));
    try {
      window.localStorage.setItem(STORAGE_KEYS[column], collapsed ? "1" : "0");
    } catch {
      // Sans stockage, le repli vaut pour la session : rien à faire.
    }
  };

  const autoCollapse = (column: FoldColumn) => {
    if (fold[column]) return;
    auto.current[column] = true;
    setFold((f) => ({ ...f, [column]: true }));
  };

  const releaseAuto = (column: FoldColumn) => {
    if (!auto.current[column]) return;
    auto.current[column] = false;
    setFold((f) => ({ ...f, [column]: false }));
  };

  return { fold, toggle, autoCollapse, releaseAuto };
}

import { useState } from "react";

/**
 * Projets dépliés d'une fenêtre. Comme le legacy : tout est replié dès qu'il y
 * a plusieurs projets ; un projet seul reste ouvert (le replier ne laisserait
 * rien d'utile). L'état repart de zéro à chaque ouverture, la fenêtre étant
 * démontée à la fermeture.
 */
export function useOpenGroups(count: number) {
  const [opened, setOpened] = useState<Set<string>>(new Set());
  return {
    collapsible: count > 1,
    isOpen: (key: string) => count <= 1 || opened.has(key),
    toggle: (key: string) =>
      setOpened((current) => {
        const next = new Set(current);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
  };
}

/**
 * Lecture complète d'une liste paginée du SDK (`PaginatorPage` : `results`, `hasNext`, `next()`).
 *
 * Une seule page de 100 laissait de côté, sans le dire, les organisations au-delà de la
 * centième. On suit donc `next()` jusqu'au bout. Le plafond `maxPages` protège d'un backend qui
 * répondrait `hasNext` sans fin ; s'il est atteint, on le signale au lieu de tronquer en silence.
 */
export interface Page<T> {
  results?: T[];
  hasNext?: boolean;
  next?: () => Promise<Page<T>>;
}

export async function allPages<T>(first: Page<T>, maxPages = 20): Promise<T[]> {
  const items = [...(first.results ?? [])];
  let page = first;
  for (let read = 1; page.hasNext && page.next; read++) {
    if (read >= maxPages) {
      console.warn(`[mytime] liste paginée tronquée après ${maxPages} pages (${items.length} éléments)`);
      break;
    }
    page = await page.next();
    items.push(...(page.results ?? []));
  }
  return items;
}

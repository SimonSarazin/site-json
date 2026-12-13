/**
 * Site installable (PWA) vu du rendu : ce que `Seo` pose dans le `<head>` à partir de `meta.pwa`.
 *
 * La config n'est pas revalidée par Zod à l'exécution : un bloc `meta.pwa` incomplet (sans
 * `icons`, icône mal formée) arrive tel quel. Lire `pwa.icons.filter(…)` sans garde faisait
 * alors tomber le SSR de TOUTES les pages, puisque `Seo` est rendu partout.
 *
 * Même règle que le serveur (`buildWebManifest`, server/lib/webmanifest.js) : sans au moins une
 * icône, `/manifest.webmanifest` répond 404. Le lien du manifeste et les métas iOS ne sont
 * donc posés que si le manifeste sera servi — sinon le navigateur suivrait un lien mort.
 */
export interface PwaIcon {
  src: string;
  sizes: string;
  purpose?: string;
}

export interface InstallablePwa {
  /** Libellé sous l'icône ; à défaut le titre du site, comme `short_name` du manifeste. */
  shortName: string;
  icons: PwaIcon[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Icône utilisable : `src` et `sizes` sont des chaînes (le reste est ignoré, pas fatal). */
function toIcon(value: unknown): PwaIcon | null {
  if (!isRecord(value) || typeof value.src !== "string" || typeof value.sizes !== "string") return null;
  return { src: value.src, sizes: value.sizes, ...(typeof value.purpose === "string" ? { purpose: value.purpose } : {}) };
}

/** Le site est installable (le manifeste sera servi), ou `null`. */
export function installablePwa(pwa: unknown, siteTitle: string): InstallablePwa | null {
  if (!isRecord(pwa) || !Array.isArray(pwa.icons)) return null;
  const icons = pwa.icons.map(toIcon).filter((i): i is PwaIcon => i !== null);
  if (icons.length === 0) return null;
  const shortName = typeof pwa.shortName === "string" && pwa.shortName ? pwa.shortName : siteTitle;
  return { shortName, icons };
}

/**
 * Icône d'écran d'accueil iOS : la plus petite icône `any` d'au moins 180 px (iOS ignore le
 * manifeste pour l'icône et ne sait pas recadrer une icône `maskable`).
 */
export function appleTouchIcon(icons: readonly PwaIcon[]): string | undefined {
  const side = (i: PwaIcon) => Number.parseInt(i.sizes, 10);
  return icons
    .filter((i) => i.purpose !== "maskable" && side(i) >= 180)
    .sort((a, b) => side(a) - side(b))[0]?.src;
}

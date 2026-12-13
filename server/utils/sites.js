import fs from "fs";
import path from "path";

/**
 * Lecture de `sites.json` — la table slug → { config, css, images } du dépôt.
 *
 * Ces fonctions sont PURES : elles ne mutent pas `process.env`. C'est important
 * parce que dev-server.js, lui, DOIT muter `process.env.SITE_CONFIG_PATH` après
 * la résolution (son watcher de config et la sauvegarde de l'AdminPanel relisent
 * cette variable plus tard). Cet effet de bord reste chez l'appelant, il ne
 * descend pas ici — prod-server n'en a aucun usage et le subir brouillerait sa
 * précédence.
 *
 * Renvoie `[]` quand `sites.json` est absent : c'est le cas normal dans l'image
 * Docker, dont l'étape runner ne copie que `dist/` et `server/`.
 */
export function loadSitesJson(root = process.cwd()) {
  const sitesPath = path.resolve(root, "sites.json");
  if (!fs.existsSync(sitesPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(sitesPath, "utf-8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.warn(`[sites.json] illisible (${e.message})`);
    return [];
  }
}

/** L'entrée correspondant au slug, ou `null` — jamais d'exception. */
export function findSiteBySlug(slug, root = process.cwd()) {
  if (!slug) return null;
  return loadSitesJson(root).find((s) => s.slug === slug) || null;
}

/**
 * Le slug à exposer au rendu (`VITE_SLUG` du client) : vide pour une entrée de `sites.json`
 * marquée `carrier: false` (site sans entité porteuse, ex. MyTime seul), comme le fait le
 * déploiement (`buildVars`) — sinon le client chercherait une entité « myTime » qui n'existe
 * pas et estampillerait ce costum. Ne dépend QUE du slug : la config peut venir d'ailleurs
 * (`SITE_CONFIG_PATH`, `SITE_CONFIG_JSON`), la règle vaut quand même.
 */
export function renderSlug(slug, root = process.cwd()) {
  if (!slug) return "";
  return findSiteBySlug(slug, root)?.carrier === false ? "" : slug;
}

/** Les slugs connus, pour les messages d'erreur. */
export function knownSlugs(root = process.cwd()) {
  return loadSitesJson(root).map((s) => s.slug);
}

/**
 * Le DOSSIER de `public/images/` d'un slug : le champ `images` de `sites.json` (le 1er si tableau),
 * sinon le slug lui-même. Le dossier d'images est DÉCOUPLÉ du slug (8 sites sur 17 diffèrent —
 * ex. `navigatorDesTierslieux` → `tiersLieux`) : le préflight `site-assets` lit ce champ, pas le
 * slug. Utilisé par le middleware d'upload pour écrire dans le dossier réellement servi (et non un
 * dossier fantôme `public/images/<slug>/`). `sites.json` absent (image Docker) → fallback slug =
 * comportement historique, aucune régression.
 */
export function imageFolderForSlug(slug, root = process.cwd()) {
  const images = findSiteBySlug(slug, root)?.images;
  const folder = Array.isArray(images) ? images[0] : images;
  return typeof folder === "string" && folder.trim() ? folder.trim() : slug || "default";
}

/**
 * Manifeste d'application web (PWA), généré depuis `config.meta.pwa`.
 *
 * Un dépôt, plusieurs déploiements : le manifeste ne peut pas être un fichier
 * statique de `public/` (il porterait le même nom et les mêmes icônes pour tous
 * les sites). Il est donc servi par le serveur, comme robots.txt et sitemap.xml,
 * et seulement pour un site qui le déclare — les autres répondent 404.
 *
 * Logique pure → testée dans server/__tests__/webmanifest.test.ts.
 */

const pickLang = (value, lang) => {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  return value[lang] || value.fr || value.en || Object.values(value)[0] || "";
};

/** Icône utilisable : `src` et `sizes` sont des chaînes. Même règle que `src/lib/pwa.ts`. */
const isIcon = (i) => !!i && typeof i === "object" && typeof i.src === "string" && typeof i.sizes === "string";

/**
 * Le manifeste du site, ou `null` si la config ne déclare pas de bloc `meta.pwa` avec au moins
 * une icône valide. `Seo` applique la même règle (`installablePwa`, src/lib/pwa.ts) pour ne poser
 * le lien du manifeste que s'il est servi : les deux doivent rester alignés.
 * @param {object} config config du site (normalisée ou non : les défauts du schéma sont réappliqués ici)
 */
export function buildWebManifest(config) {
  const meta = config?.meta;
  const pwa = meta?.pwa;
  const icons = Array.isArray(pwa?.icons) ? pwa.icons.filter(isIcon) : [];
  if (icons.length === 0) return null;
  const lang = meta.defaultLang || "fr";
  const name = pickLang(meta.title, lang);
  return {
    name,
    short_name: pwa.shortName || name,
    ...(meta.description ? { description: pickLang(meta.description, lang) } : {}),
    lang,
    start_url: pwa.startUrl || "/",
    scope: "/",
    display: pwa.display || "standalone",
    ...(meta.themeColor ? { theme_color: meta.themeColor } : {}),
    ...(pwa.backgroundColor || meta.themeColor ? { background_color: pwa.backgroundColor || meta.themeColor } : {}),
    icons: icons.map((i) => ({
      src: i.src,
      sizes: i.sizes,
      type: i.type || "image/png",
      ...(i.purpose ? { purpose: i.purpose } : {}),
    })),
  };
}

/**
 * Route `/manifest.webmanifest`, à brancher AVANT le fallback SSR.
 * @param {import("express").Express} app
 * @param {() => object} getConfig config COURANTE (rechargée par le watcher en dev)
 */
export function registerManifestRoute(app, getConfig) {
  app.get("/manifest.webmanifest", (_req, res) => {
    const manifest = buildWebManifest(getConfig());
    if (!manifest) return res.status(404).type("text/plain").send("Not found");
    res.type("application/manifest+json; charset=utf-8").setHeader("Cache-Control", "public, max-age=3600");
    res.send(JSON.stringify(manifest));
  });
}

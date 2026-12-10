/**
 * Contenu de `window.__ENV__` en dev : les clés `VITE_*` dont le serveur connaît une valeur.
 *
 * `readEnv` (src/lib/constant/common.ts) lit `window.__ENV__` puis `import.meta.env` avec `??` :
 * une chaîne vide posée ici ARRÊTE la recherche et donne le repli en dur (ex.
 * `http://localhost:3000`). En dev, `import.meta.env` porte pourtant les valeurs de `.env.local`,
 * que Vite lit et que `dotenv.config()` ne lit pas. Une clé vide est donc omise, pour laisser
 * le client retomber sur `import.meta.env`.
 *
 * Exception : `VITE_SLUG` vide mais DÉFINI. C'est le slug qu'un site `carrier: false` vient de
 * vider (`renderSlug`, server/utils/sites.js). L'omettre ferait relire au client le slug figé
 * par Vite au démarrage (« myTime »), et il chercherait une entité porteuse qui n'existe pas.
 * Non défini (aucun slug nulle part), il est omis comme les autres.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {Record<string, string>}
 */
export function clientEnv(env) {
  return Object.fromEntries(
    Object.entries(env).filter(([key, value]) => typeof value === "string" && (value !== "" || key === "VITE_SLUG")),
  );
}

import { useState } from "react";

/** Un SVG chargé peut avoir une largeur naturelle nulle : seul `onError` le juge. */
const SVG_PATH = /\.svg(?:[?#]|$)/i;

/**
 * Visuel d'un commun ; rien quand l'URL est absente ou que le chargement échoue (le conteneur
 * garde son aplat). Le `ref` rattrape une erreur survenue avant l'hydratation.
 */
export function CommunImage({ src }: { src: string | null }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) return null;

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="size-full object-cover"
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0 && !SVG_PATH.test(src)) setFailedSrc(src);
      }}
      onError={() => setFailedSrc(src)}
    />
  );
}

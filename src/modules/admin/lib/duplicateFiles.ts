/** Nom de secours dérivé du dernier segment du chemin, si la galerie ne porte pas de `name`. */
function filenameFromPath(path: string): string {
  const clean = path.split("?")[0].split("#")[0];
  const last = clean.split("/").pop();
  return last && last.length > 0 ? last : "fichier";
}

/**
 * Réenveloppe un `Blob` téléchargé (`fetch(...).blob()`) en `File` nommé — sans ça, le SDK
 * (`_validateUploadInput`) réenveloppe lui-même le `Blob` mais avec un nom horodaté
 * (`${Date.now()}.${ext}`), et la recopie de galerie d'une entité dupliquée perd le nom d'origine
 * du fichier. Le type MIME reste celui du `Blob` (déjà posé par le serveur de fichiers via
 * `Content-Type`) : la liste blanche du SDK (images : jpeg/png/jpg ; fichiers : pdf/plain/csv)
 * continue de s'appliquer identiquement, ce changement ne l'élargit pas.
 */
export function blobToNamedFile(blob: Blob, path: string, name?: string): File {
  const filename = name && name.trim() ? name.trim() : filenameFromPath(path);
  return new File([blob], filename, { type: blob.type });
}

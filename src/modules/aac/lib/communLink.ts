/**
 * Lien externe d'un commun (`config.aac.detail.link`) — fonction PURE.
 *
 * La valeur est saisie par le déposant : seule une adresse `http(s)` avec un nom de domaine fait
 * un lien, tout le reste (autre schéma, texte libre) est ignoré.
 */
import { normalizeToolHref } from "@/modules/toolsCatalog/utils/toolHref";
import { readField } from "./parseAacAnswer";
import { parseFieldPath } from "./resolveAacCardFields";

export interface CommunLink {
  href: string;
  /** L'adresse sans schéma, sans `www.` ni `/` final. */
  label: string;
}

export function readCommunLink(answer: unknown, path: string | null): CommunLink | null {
  const ref = parseFieldPath(path);
  if (!ref) return null;
  const raw = readField(answer, ref);
  if (typeof raw !== "string") return null;

  // Le serveur stocke « & » encodé.
  const value = raw.trim().replace(/&amp;/g, "&");
  if (!value || /\s/.test(value) || value.startsWith("/") || value.startsWith("#")) return null;

  const href = normalizeToolHref(value);
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || !/[^.]\.[^.]/.test(url.hostname)) return null;

  return {
    href,
    label: href.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, ""),
  };
}

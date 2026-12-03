import type { ToolCatalogItem } from "@communecter/cocolight-api-client";
import { isCommunLink } from "./communLink";
import { normalizeToolHref } from "./toolHref";

export interface ToolLinks {
  /** Le site de l'outil, `""` s'il n'en a pas. */
  site: string;
  /** La fiche du commun lié, `""` sans commun. */
  commun: string;
}

/**
 * Les deux liens d'un outil : son site et la fiche de son commun.
 *
 * `tool.url` est une fusion du serveur (`url ?: urlTool`) : seule, elle masque le commun dès que
 * l'outil a son propre site. La fiche s'ouvre par le gabarit du site (`communUrlTemplate`), à défaut
 * par le lien enregistré.
 */
export function toolLinks(
  tool: Pick<ToolCatalogItem, "url" | "urlTool" | "communId">,
  communUrlTemplate?: string,
): ToolLinks {
  const site = isCommunLink(tool.url) ? "" : normalizeToolHref(tool.url);
  if (!tool.communId) return { site, commun: "" };

  const commun =
    communUrlTemplate?.replace("{communId}", tool.communId) ??
    [tool.urlTool, tool.url].find((url) => isCommunLink(url));
  return { site, commun: normalizeToolHref(commun) };
}

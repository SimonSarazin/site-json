import type MarkdownIt from "markdown-it";
import { classifyHref } from "@/lib/linkKind";

/**
 * Pose la règle « lien externe → nouvel onglet » (`target="_blank" rel="noopener noreferrer"`) sur
 * une instance `markdown-it`. Un lien externe cité dans du markdown (ex. un PDF) faisait sinon
 * quitter le site en pleine page. `classifyHref` (seul point de vérité du genre d'un lien, cf.
 * `NavLink`/`CTASection`/`CardsSection`) couvre aussi le protocole-relatif (`//cdn…`), qu'une regex
 * `^https?://` locale manquerait.
 *
 * Mute l'instance passée — à appeler une fois par instance (chaque `new MarkdownIt()` a ses propres
 * règles). La sortie doit ensuite passer par `sanitizeAllowingTarget`/`sanitizeProseAllowingTarget`
 * (`@/lib/sanitize`) : DOMPurify retire `target` par défaut, cette règle serait sinon sans effet.
 */
export function applyExternalLinkTargetRule(md: MarkdownIt): void {
  const defaultLinkOpen =
    md.renderer.rules.link_open ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = tokens[idx].attrGet("href");
    if (classifyHref(href) === "external") {
      tokens[idx].attrSet("target", "_blank");
      tokens[idx].attrSet("rel", "noopener noreferrer");
    }
    return defaultLinkOpen(tokens, idx, options, env, self);
  };
}

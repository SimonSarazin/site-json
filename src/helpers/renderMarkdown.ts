import { sanitizeAllowingTarget } from "@/lib/sanitize";
import { applyExternalLinkTargetRule } from "@/lib/markdownExternalLinks";
import MarkdownIt from "markdown-it";

const md = new MarkdownIt();
// Même règle « lien externe → nouvel onglet » que ContentSection/MarkdownSection/ProseContent.
applyExternalLinkTargetRule(md);

export const renderMarkdown = (text: string, section: { markdownEnabled?: boolean }) => {
  if (section.markdownEnabled !== false) {
    const html = md.render(text);
    return sanitizeAllowingTarget(html);
  }
  return text;
};
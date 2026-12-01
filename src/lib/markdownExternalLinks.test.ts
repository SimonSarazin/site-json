import { describe, it, expect } from "vitest";
import MarkdownIt from "markdown-it";
import { applyExternalLinkTargetRule } from "./markdownExternalLinks";

function renderWith(href: string): string {
  const md = new MarkdownIt();
  applyExternalLinkTargetRule(md);
  return md.render(`[texte](${href})`);
}

describe("applyExternalLinkTargetRule", () => {
  it("ouvre un lien externe https en nouvel onglet", () => {
    const html = renderWith("https://exemple.org/doc.pdf");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("ouvre un lien protocole-relatif en nouvel onglet", () => {
    const html = renderWith("//cdn.exemple.org/doc.pdf");
    expect(html).toContain('target="_blank"');
  });

  it("laisse un lien interne inchangé", () => {
    const html = renderWith("/reseau");
    expect(html).not.toContain("target=");
  });

  it("ne mute qu'une seule instance : une 2ᵉ instance sans la règle n'ouvre rien", () => {
    const md = new MarkdownIt();
    const html = md.render("[texte](https://exemple.org)");
    expect(html).not.toContain("target=");
  });
});

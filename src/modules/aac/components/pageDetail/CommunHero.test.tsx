// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => {} }));
vi.mock("../../hooks/useAacDirectoryContext", () => ({
  useAacDirectoryContext: () => ({ fields: { tags: null, description: { stepKey: "aapStep1", id: "resume" } } }),
}));
vi.mock("@/components/shared/ProseContent", () => ({ ProseContent: ({ text }: { text: string }) => <p>{text}</p> }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const { CommunHero } = await import("./CommunHero");

const props = {
  formData: { id: "f1" } as never,
  answerData: { aapStep1: { titre: "OPAGA", resume: "Logiciel libre" } } as never,
  aacConfig: null,
};

describe("CommunHero — l'adresse externe du commun", () => {
  it("se place entre le nom et le résumé, et s'ouvre dans un nouvel onglet", () => {
    render(<CommunHero {...props} externalLink={{ href: "https://opaga.fr", label: "opaga.fr" }} />);
    const link = screen.getByRole("link", { name: /opaga\.fr/ });

    expect(link.getAttribute("href")).toBe("https://opaga.fr");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("OPAGA");
    expect(title.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.compareDocumentPosition(screen.getByText("Logiciel libre")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sans adresse, aucun lien", () => {
    render(<CommunHero {...props} externalLink={null} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Logiciel libre")).toBeTruthy();
  });
});

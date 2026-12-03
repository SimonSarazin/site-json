// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { CommunInfo } from "@communecter/cocolight-api-client";

const etat = vi.hoisted(() => ({ commun: null as unknown, isPending: false, error: null as Error | null }));

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("../hooks/useCommunInfo", () => ({ useCommunInfo: () => etat }));

const { CommunInfoSection } = await import("./CommunInfoSection");

const COMMUN = "658071a663f1f114cd75c397";
const FICHE = `/aac/commun/${COMMUN}`;
const VIDE = { email: "", channelUrl: "", toolUrl: "", tags: [], description: "", postes: [] };
const POSTES = [{ label: "Connecteur", target: 3000, collected: 0 }];

function afficher(over: Partial<CommunInfo>, communHref?: string) {
  etat.commun = { ...VIDE, ...over };
  const { container } = render(
    <MemoryRouter>
      <CommunInfoSection communId={COMMUN} communFormId="f1" communHref={communHref} />
    </MemoryRouter>,
  );
  return container.querySelector("section");
}
const lien = () => screen.queryByRole("link", { name: "detail.openCommun" });

afterEach(cleanup);

describe("CommunInfoSection — rappel du lien du commun", () => {
  it("dernière ligne du bloc, après les besoins financiers", () => {
    const bloc = afficher({ description: "Un commun", postes: POSTES as CommunInfo["postes"] }, FICHE);
    expect(bloc?.lastElementChild?.contains(lien())).toBe(true);
    expect(bloc?.lastElementChild?.textContent).not.toContain("commun.fundingTitle");
    const financement = screen.getByText("commun.fundingTitle");
    expect(financement.compareDocumentPosition(lien()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sans besoin financier : le lien reste en fin de bloc", () => {
    const bloc = afficher({ description: "Un commun" }, FICHE);
    expect(screen.queryByText("commun.fundingTitle")).toBeNull();
    expect(bloc?.lastElementChild?.contains(lien())).toBe(true);
  });

  it("fiche de ce site : onglet courant ; autre site : nouvel onglet", () => {
    afficher({ description: "Un commun" }, FICHE);
    expect(lien()?.getAttribute("href")).toBe(FICHE);
    expect(lien()?.getAttribute("target")).toBeNull();
    cleanup();
    const ancre = `https://lescommuns.tiers-lieux.org/#detail-un-commun.communId.${COMMUN}`;
    afficher({ description: "Un commun" }, ancre);
    expect(lien()?.getAttribute("href")).toBe(ancre);
    expect(lien()?.getAttribute("target")).toBe("_blank");
  });

  it("sans lien de commun : pas de rappel", () => {
    expect(afficher({ description: "Un commun" })).not.toBeNull();
    expect(lien()).toBeNull();
    cleanup();
    afficher({ description: "Un commun" }, "");
    expect(lien()).toBeNull();
  });

  it("bloc sans contenu : ni bandeau ni rappel", () => {
    expect(afficher({}, FICHE)).toBeNull();
    expect(lien()).toBeNull();
  });
});

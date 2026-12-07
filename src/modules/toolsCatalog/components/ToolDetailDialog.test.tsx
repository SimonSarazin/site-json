// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { ToolCatalogItem } from "@communecter/cocolight-api-client";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ entity: null }) }));
vi.mock("../hooks/useToolDetail", () => ({ useToolDetail: () => ({ users: [], isPending: false, error: null }) }));
vi.mock("./CommunInfoSection", () => ({
  CommunInfoSection: ({ communHref }: { communHref?: string }) => <p data-testid="bloc-commun">{communHref}</p>,
}));
vi.mock("./ToolEditDialog", () => ({ ToolEditDialog: () => null }));
vi.mock("./ToolImage", () => ({ ToolImage: () => null }));

const { ToolDetailDialog } = await import("./ToolDetailDialog");

const COMMUN = "658071a663f1f114cd75c397";
const ANCRE = `https://communs.les-cae.coop/#detail-un-commun.communId.${COMMUN}`;

function ouvrir(over: Partial<ToolCatalogItem>) {
  const tool = { title: "Loot", normalizedName: "loot", criteriaIds: ["c1"], url: "", urlTool: "", communId: "", ...over };
  render(
    <MemoryRouter>
      <ToolDetailDialog
        tool={tool as ToolCatalogItem}
        formId="f1"
        step="s1"
        finderPath="answers.s1.finder"
        communUrlTemplate="/aac/commun/{communId}"
        showCommunInfo
        onClose={() => {}}
      />
    </MemoryRouter>
  );
}
const commun = () => screen.queryByRole("link", { name: "detail.openCommun" });
const site = () => screen.queryByRole("link", { name: "openLink" });

afterEach(cleanup);

describe("ToolDetailDialog — liens de l'outil", () => {
  it("URL et commun : la fiche dans l'onglet courant, le site dans un nouveau", () => {
    ouvrir({ url: "https://loot.org/", urlTool: ANCRE, communId: COMMUN });
    expect(commun()?.getAttribute("href")).toBe(`/aac/commun/${COMMUN}`);
    expect(commun()?.getAttribute("target")).toBeNull();
    expect(site()?.getAttribute("href")).toBe("https://loot.org/");
    expect(site()?.getAttribute("target")).toBe("_blank");
  });

  it("le bloc du commun, en bas, reçoit le même lien que la ligne du haut", () => {
    ouvrir({ url: "https://loot.org/", urlTool: ANCRE, communId: COMMUN });
    expect(screen.getByTestId("bloc-commun").textContent).toBe(commun()?.getAttribute("href"));
  });

  it("commun seul : pas de ligne « Lien de l'outil »", () => {
    ouvrir({ url: ANCRE, urlTool: ANCRE, communId: COMMUN });
    expect(commun()).not.toBeNull();
    expect(site()).toBeNull();
    expect(screen.queryByText("detail.noLink")).toBeNull();
  });

  it("URL seule : pas de fiche", () => {
    ouvrir({ url: "https://loot.org/" });
    expect(commun()).toBeNull();
    expect(site()).not.toBeNull();
  });

  it("ni l'un ni l'autre : « Aucun lien »", () => {
    ouvrir({});
    expect(commun()).toBeNull();
    expect(site()).toBeNull();
    expect(screen.getByText("detail.noLink")).toBeTruthy();
  });
});

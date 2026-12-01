// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { HelmetProvider, type HelmetDataContext } from "@dr.pogodin/react-helmet";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";

/**
 * Le SEO des pages du module kanban. Les balises sont lues dans le CONTEXTE serveur de Helmet — ce
 * qu'`entry-server.tsx` injecte dans le `<head>` — et non dans le DOM de jsdom : c'est la sortie SSR
 * qui était vide (titre de document vide mesuré sur `/kanban`, review MR 126).
 */

vi.mock("@/hooks/useSite", () => ({
  useSite: () => ({ config: { meta: { title: { fr: "Sport Santé Bien-être", en: "Sport Health Wellbeing" } } } }),
}));

const { KanbanSeo } = await import("./KanbanSeo");

function renderSeo(ui: React.ReactElement): HelmetDataContext {
  const ctx: HelmetDataContext = {};
  render(
    <HelmetProvider context={ctx}>
      <LocalizationProvider>{ui}</LocalizationProvider>
    </HelmetProvider>,
  );
  return ctx;
}

describe("KanbanSeo", () => {
  it("titre « page — site », noindex/nofollow, og:title et og:locale", () => {
    const ctx = renderSeo(<KanbanSeo title="Rôles" />);
    const title = String(ctx.helmet?.title);
    const meta = String(ctx.helmet?.meta);
    expect(title).toContain("Rôles — Sport Santé Bien-être");
    expect(meta).toContain('name="robots" content="noindex, nofollow"');
    expect(meta).toContain('property="og:title" content="Rôles — Sport Santé Bien-être"');
    expect(meta).toMatch(/property="og:locale" content="[a-z]{2}"/);
  });
});

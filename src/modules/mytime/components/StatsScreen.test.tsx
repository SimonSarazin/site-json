// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StatsScreen from "./StatsScreen";

// Les paramètres sont rendus pour lire la portée annoncée en tête d'écran.
vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _fallback?: string, params?: Record<string, string>) => (params ? `${key} ${Object.values(params).join(" ")}` : key),
}));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("../hooks/useMyTime", () => ({
  useMyPeriod: () => ({ data: { actions: [] }, isLoading: false }),
  useMyActions: () => ({ data: [], isLoading: false }),
}));

const ORG = { id: "o1", name: "Asso" };
const PROJECT = { id: "p1", name: "Jardin" };
let context: { org: typeof ORG | null; project: typeof PROJECT | null; scope: Set<string> | null };
vi.mock("../contexts/MyTimeContext", () => ({ useMyTimeContext: () => context }));

beforeEach(() => {
  context = { org: null, project: null, scope: null };
});

describe("StatsScreen — portée", () => {
  it("sans projet choisi, ne propose pas le projet et compte tout le contexte", () => {
    render(<StatsScreen />);
    expect(screen.queryByRole("radiogroup", { name: "stats.scope" })).toBeNull();
    expect(screen.queryByRole("radio", { checked: true, name: PROJECT.name })).toBeNull();
    expect(screen.getByText("stats.overview header.allContexts")).toBeTruthy();
  });

  it("avec un projet, le propose coché par défaut et permet de passer au contexte", () => {
    context = { org: ORG, project: PROJECT, scope: new Set([ORG.id, PROJECT.id]) };
    render(<StatsScreen />);
    expect(screen.getByRole("radio", { name: PROJECT.name }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText(`stats.overview ${PROJECT.name}`)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: ORG.name }));
    expect(screen.getByRole("radio", { name: ORG.name }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText(`stats.overview ${ORG.name}`)).toBeTruthy();
  });
});

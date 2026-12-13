// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { AuthModalContext } from "@/modules/auth/context/AuthModalContext";
import { MyTimeApp } from "./MyTimeApp";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ me: null, loading: false }) }));

/** Visiteur déconnecté : l'écran d'accueil de MyTime et son bouton de connexion. */
describe("MyTimeApp — déconnecté", () => {
  it("ouvre la modale de connexion globale, sur place", async () => {
    const openLogin = vi.fn();
    render(
      <MemoryRouter initialEntries={["/mytime"]}>
        <AuthModalContext.Provider value={{ isOpen: false, openLogin, close: vi.fn() }}>
          <MyTimeApp />
        </AuthModalContext.Provider>
      </MemoryRouter>,
    );
    const button = await screen.findByRole("button", { name: "login.button" });
    fireEvent.click(button);
    expect(openLogin).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("link", { name: "login.button" })).toBeNull();
  });

  it("renvoie à la page de connexion hors du fournisseur de la modale", async () => {
    render(
      <MemoryRouter initialEntries={["/mytime"]}>
        <MyTimeApp />
      </MemoryRouter>,
    );
    const link = await screen.findByRole("link", { name: "login.button" });
    expect(link.getAttribute("href")).toBe("/login");
  });
});

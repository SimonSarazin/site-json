// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import DiscourseGroupsSection from "./DiscourseGroupsSection";

vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ t: (value: { fr: string }) => value.fr }) }));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => {} }));
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));

afterEach(() => vi.unstubAllGlobals());

function renderSection() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><DiscourseGroupsSection props={{ title: { fr: "Groupes" } }} /></QueryClientProvider>);
}

describe("annuaire des groupes Discourse", () => {
  it("affiche les modalités de chaque groupe et filtre par nom", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ groups: [
      { id: 1, name: "ouvert", full_name: "Groupe ouvert", bio_excerpt: null, user_count: 2, public_admission: true, allow_membership_requests: false },
      { id: 2, name: "demande", full_name: "Groupe sur demande", bio_excerpt: null, user_count: 1, public_admission: false, allow_membership_requests: true },
      { id: 3, name: "ferme", full_name: "Groupe fermé", bio_excerpt: null, user_count: 0, public_admission: false, allow_membership_requests: false },
    ] })));
    renderSection();
    const opened = await screen.findByRole("heading", { name: "Groupe ouvert" });
    expect(within(opened.closest("article")!).getByRole("link", { name: /groups.join/ })).toHaveAttribute("href", "https://agora.les-cae.coop/g/ouvert");
    expect(screen.getByRole("link", { name: /groups.request/ })).toHaveAttribute("href", "https://agora.les-cae.coop/g/demande");
    expect(screen.getByRole("link", { name: /groups.view/ })).toHaveAttribute("href", "https://agora.les-cae.coop/g/ferme");
    fireEvent.change(screen.getByLabelText("groups.search"), { target: { value: "demande" } });
    expect(screen.queryByText("Groupe ouvert")).not.toBeInTheDocument();
    expect(screen.getByText("Groupe sur demande")).toBeInTheDocument();
  });

  it("affiche une erreur et conserve le lien vers le forum", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 502 })));
    renderSection();
    expect(await screen.findByRole("alert")).toHaveTextContent("groups.error");
    expect(screen.getByRole("link", { name: /groups.forum/ })).toHaveAttribute("href", "https://agora.les-cae.coop/g");
  });

  it("combine les filtres de type, d'adhésion, de nombre et la recherche, puis les réinitialise", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ groups: [
      { id: 1, name: "1-GT-Numerique", full_name: "GT numérique", bio_excerpt: null, user_count: 25, public_admission: false, allow_membership_requests: true },
      { id: 2, name: "GT-Faciliation-numerique", full_name: "GT facilitation numérique", bio_excerpt: null, user_count: 7, public_admission: true, allow_membership_requests: false },
      { id: 3, name: "Commission_Communication", full_name: "Commission communication", bio_excerpt: null, user_count: 40, public_admission: false, allow_membership_requests: true },
      { id: 4, name: "Inconnu", full_name: "Autre groupe", bio_excerpt: null, user_count: 0, public_admission: false, allow_membership_requests: false },
    ] })));
    renderSection();
    await screen.findByText("GT numérique");
    fireEvent.change(screen.getByLabelText("groups.type"), { target: { value: "working" } });
    expect(screen.queryByText("Commission communication")).not.toBeInTheDocument();
    expect(screen.getByText("GT facilitation numérique")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("groups.admission"), { target: { value: "request" } });
    expect(screen.queryByText("GT facilitation numérique")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("groups.minMembers"), { target: { value: "25" } });
    expect(screen.getByText("GT numérique")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("groups.minMembers"), { target: { value: "26" } });
    expect(screen.getByText("groups.empty")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("groups.minMembers"), { target: { value: "-1" } });
    expect(screen.getByRole("alert")).toHaveTextContent("groups.invalidMinMembers");
    fireEvent.click(screen.getByRole("button", { name: "groups.reset" }));
    fireEvent.change(screen.getByLabelText("groups.type"), { target: { value: "other" } });
    fireEvent.change(screen.getByLabelText("groups.admission"), { target: { value: "closed" } });
    expect(screen.getByText("Autre groupe")).toBeInTheDocument();
    expect(screen.queryByText("GT numérique")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "groups.reset" }));
    expect(screen.getByText("GT numérique")).toBeInTheDocument();
    expect(screen.getByText("Commission communication")).toBeInTheDocument();
    expect(screen.getByLabelText("groups.minMembers")).toHaveValue(null);
  });
});

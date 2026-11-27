// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const getMyPayments = vi.fn();
const validateMyPayment = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string, _f?: string, p?: Record<string, unknown>) => (p ? `${key} ${JSON.stringify(p)}` : key) }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("@/hooks/useCocolight", () => ({
  useCocolight: () => ({ api: { endpointApi: { getMyPayments, validateMyPayment } }, loading: false, me: { id: "u1" }, contextId: "org1" }),
}));
vi.mock("sonner", () => ({ toast }));

import { CreditsDialog } from "./CreditsDialog";

const payment = (over: Record<string, unknown>) => ({
  actionId: "a1",
  actionName: "Action",
  financerName: "F",
  amount: 40,
  type: "manual",
  dateFormatted: "01/11/2026 10:00",
  ...over,
});

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CreditsDialog open onOpenChange={() => {}} credits={100} />
    </QueryClientProvider>,
  );

describe("CreditsDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMyPayments.mockResolvedValue({
      result: true,
      count: 3,
      total: 120,
      totalPending: 80,
      totalConfirmed: 40,
      payments: [
        payment({ invoiceId: "inv1", confirmation: "pending" }),
        payment({ actionId: "a2", invoiceId: null, confirmation: "pending" }),
        payment({ actionId: "a3", invoiceId: "inv3", confirmation: "validated" }),
      ],
    });
  });

  it("ne propose la validation que pour un paiement en attente qui a une facture", async () => {
    mount();
    await screen.findAllByText("credits.statusPending");
    expect(screen.getAllByRole("button", { name: /credits.validateLabel/ })).toHaveLength(1);
  });

  it("valide après confirmation, sur le portefeuille du contexte", async () => {
    validateMyPayment.mockResolvedValue({ result: true, confirmation: "validated", creditsDeducted: 40 });
    mount();
    fireEvent.click(await screen.findByRole("button", { name: /credits.validateLabel/ }));
    expect(validateMyPayment).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /credits.confirm/ }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('credits.validatedDeducted {"credits":40}'));
    expect(validateMyPayment).toHaveBeenCalledWith({ actionId: "a1", invoiceId: "inv1", costumId: "org1" });
  });

  it("signale un refus du backend et revient au bouton", async () => {
    validateMyPayment.mockResolvedValue({ result: false, msg: "payment not found or not yours" });
    mount();
    fireEvent.click(await screen.findByRole("button", { name: /credits.validateLabel/ }));
    fireEvent.click(screen.getByRole("button", { name: /credits.confirm/ }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("credits.validateFailed", { description: "payment not found or not yours" }),
    );
    expect(screen.getByRole("button", { name: /credits.validateLabel/ })).toBeTruthy();
  });
});

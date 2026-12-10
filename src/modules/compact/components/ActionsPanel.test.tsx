// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CompactAction } from "../types";
import { ActionsPanel } from "./ActionsPanel";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));

const action = (over: Partial<CompactAction>): CompactAction => ({
  id: "a",
  name: "Action",
  status: "todo",
  parentId: "p",
  parentType: "projects",
  parentName: null,
  startDate: null,
  endDate: null,
  created: null,
  importance: null,
  tags: [],
  milestoneId: null,
  credits: 0,
  paid: 0,
  paymentStatus: null,
  timeSpentMinutes: 0,
  contributorIds: [],
  ...over,
});

const mount = (actions: CompactAction[]) =>
  render(<ActionsPanel actions={actions} loading={false} filter="all" onFilterChange={vi.fn()} />);
const urgentButton = () => screen.getByRole("button", { name: "actions.urgent" });

describe("ActionsPanel — compteur « urgentes »", () => {
  it("enfoncé, ne garde que les urgentes ; relâché, tout revient", () => {
    mount([action({ id: "1", name: "Réparer le toit", importance: "urgent" }), action({ id: "2", name: "Ranger" })]);

    fireEvent.click(urgentButton());
    expect(urgentButton().getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Réparer le toit")).toBeTruthy();
    expect(screen.queryByText("Ranger")).toBeNull();

    fireEvent.click(urgentButton());
    expect(urgentButton().getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("Ranger")).toBeTruthy();
  });

  it("sans action urgente, le compteur ne filtre pas", () => {
    mount([action({ id: "2", name: "Ranger" })]);
    expect(urgentButton()).toHaveProperty("disabled", true);
  });
});

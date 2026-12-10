// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CompactSlot } from "@/modules/compact/types";
import type { MyTimeSlotTarget } from "../types";
import SlotPicker from "./SlotPicker";

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _fallback?: string, params?: Record<string, string>) => (params ? `${key} ${Object.values(params).join(" ")}` : key),
}));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("../contexts/MyTimeContext", () => ({ useMyTimeContext: () => ({ org: null, orgs: [] }) }));

const mutate = vi.fn();
let daySlots: CompactSlot[] = [];
vi.mock("../hooks/useMyTime", () => ({
  useMySlots: () => ({ data: daySlots, isLoading: false }),
  useSetMySlot: () => ({ mutate, isPending: false }),
}));

const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).getTime() / 1000;
const TARGET: MyTimeSlotTarget = { actionId: "a1", taskId: "t1", name: "Relire", context: "Action", parentId: "p1", parentType: "projects", minutes: 60 };
const slot = (over: Partial<CompactSlot>): CompactSlot => ({
  actionId: "a1",
  taskId: "t1",
  kind: "task",
  name: "Relire",
  actionName: "Action",
  projectId: "p1",
  parentType: "projects",
  projectName: "Projet",
  milestoneName: "",
  startAt: at(23, 9),
  endAt: at(23, 10),
  status: "todo",
  isDone: false,
  hasTasks: false,
  ...over,
});

beforeEach(() => {
  // jsdom ne fait pas défiler : la journée s'amène à l'heure du créneau par `scrollTo`.
  Element.prototype.scrollTo = () => {};
  mutate.mockReset();
  daySlots = [];
});

describe("SlotPicker — journée hors de 6 h–22 h", () => {
  it("rouvre un créneau de 22 h 30 sans le raccourcir, et enregistre sa durée entière", () => {
    const placement = slot({ startAt: at(23, 22, 30), endAt: at(23, 23, 30) });
    daySlots = [placement];
    render(<SlotPicker edit={{ target: TARGET, placement }} onClose={() => {}} />);

    expect(screen.getByText("22:30 → 23:30")).toBeTruthy();
    // La journée s'étend jusqu'à minuit : la demi-heure de 23 h 30 se choisit.
    expect(screen.getByRole("button", { name: "slot.startAt 23:30" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "slot.save" }));
    expect(mutate).toHaveBeenCalledWith(expect.objectContaining({ startAt: at(23, 22, 30), endAt: at(23, 23, 30) }), expect.anything());
  });

  it("montre un autre créneau du jour posé avant 6 h", () => {
    const placement = slot({ startAt: at(23, 9), endAt: at(23, 10) });
    daySlots = [placement, slot({ actionId: "a2", taskId: "", name: "Aube", startAt: at(23, 5), endAt: at(23, 5, 30) })];
    render(<SlotPicker edit={{ target: TARGET, placement }} onClose={() => {}} />);

    expect(screen.getByText("Aube")).toBeTruthy();
    expect(screen.getByRole("button", { name: "slot.startAt 5:00" })).toBeTruthy();
  });

  it("refuse un créneau rouvert qui passe minuit, sans le raccourcir, jusqu'à ce qu'il tienne", () => {
    const placement = slot({ startAt: at(23, 23, 30), endAt: at(24, 1, 30) });
    daySlots = [placement];
    render(<SlotPicker edit={{ target: TARGET, placement }} onClose={() => {}} />);

    expect(screen.getAllByText(/23:30 → 1:30/).length).toBeGreaterThan(0);
    expect(screen.getByRole("alert").textContent).toContain("slot.pastMidnight");
    const save = screen.getByRole("button", { name: "slot.save" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(save);
    expect(mutate).not.toHaveBeenCalled();

    // Raccourcir le ramène à minuit : il tient, l'enregistrement repart.
    fireEvent.click(screen.getByRole("button", { name: "slot.less" }));
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "slot.save" }));
    expect(mutate).toHaveBeenCalledWith(expect.objectContaining({ startAt: at(23, 23, 30), endAt: at(24, 0) }), expect.anything());
  });

  it("garde 6 h–22 h quand rien n'en sort", () => {
    const placement = slot({ startAt: at(23, 9), endAt: at(23, 10) });
    daySlots = [placement];
    render(<SlotPicker edit={{ target: TARGET, placement }} onClose={() => {}} />);

    expect(screen.getByRole("button", { name: "slot.startAt 6:00" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "slot.startAt 5:30" })).toBeNull();
    expect(screen.queryByRole("button", { name: "slot.startAt 22:00" })).toBeNull();
  });
});

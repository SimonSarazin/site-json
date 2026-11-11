// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const access = vi.hoisted(() => ({ canCreate: true }));
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("@/modules/cagnotte/components/editors", () => ({
  useProjectActionPermissions: () => ({ perms: { canCreateActionInProject: access.canCreate }, isLoading: false }),
}));

import { CompactModalContext } from "../contexts/CompactModalContext";
import type { CompactModal } from "../types";
import { SlotRangeMenu, type SlotRangeMenuProps } from "./SlotRangeMenu";

const projects = [
  { id: "p1", name: "Corner Dev" },
  { id: "p2", name: "Open Atlas" },
];
const future = Math.round(Date.now() / 1000) + 3600;

const mount = (open: (modal: CompactModal) => void, props: Partial<SlotRangeMenuProps> = {}) => {
  const onClose = vi.fn();
  render(
    <CompactModalContext.Provider value={open}>
      <SlotRangeMenu startAt={future} endAt={future + 5400} projects={projects} dock="day" personId="u0" onClose={onClose} {...props} />
    </CompactModalContext.Provider>,
  );
  return onClose;
};

describe("SlotRangeMenu", () => {
  beforeEach(() => {
    access.canCreate = true;
  });

  it("« Nouvelle action » ouvre la création datée de la plage, à droite du calendrier", () => {
    const open = vi.fn();
    const onClose = mount(open);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "p2" } });
    fireEvent.click(screen.getByRole("button", { name: /slotMenu.create/ }));
    expect(open).toHaveBeenCalledWith({
      kind: "createAction",
      projectId: "p2",
      milestoneId: null,
      personId: "u0",
      startAt: future,
      endAt: future + 5400,
      timeSpent: undefined,
      status: "next",
      dock: "day",
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("dans « Ma journée », une plage écoulée se crée « À tester », sa durée en temps passé", () => {
    const open = vi.fn();
    mount(open, { startAt: future - 7 * 3600, endAt: future - 6 * 3600 + 900 });
    expect(screen.getByText("slotMenu.rule_past_day")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /slotMenu.create/ }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ timeSpent: 75, status: "totest" }));
  });

  it("une plage qui contient maintenant se crée « En cours »", () => {
    const open = vi.fn();
    mount(open, { startAt: future - 2 * 3600, endAt: future });
    expect(screen.getByText("slotMenu.rule_now")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /slotMenu.create/ }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ status: "tracking", timeSpent: undefined }));
  });

  it("sur le calendrier de l'équipe, une plage écoulée se crée « À tester », sans temps passé", () => {
    const open = vi.fn();
    mount(open, { dock: "calendar", personId: null, startAt: future - 7 * 3600, endAt: future - 6 * 3600 });
    expect(screen.getByText("slotMenu.rule_past")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /slotMenu.create/ }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ timeSpent: undefined, status: "totest", dock: "calendar" }));
  });

  it("ne crée pas sans le droit sur le projet", () => {
    access.canCreate = false;
    mount(vi.fn());
    expect((screen.getByRole("button", { name: /slotMenu.create/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import type { CompactModal, CompactPerson } from "../types";

/**
 * Props transmises par compact à la modale d'action : avatars en URL absolue, valeurs proposées à
 * la création, garde de clôture, section visée, et « Terminé » par `/costum/compact/done`.
 */

const mocks = vi.hoisted(() => ({ actionEditor: vi.fn(), complete: vi.fn(), toastSuccess: vi.fn() }));

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _fallback?: string, params?: Record<string, unknown>) =>
    params ? `${key} ${JSON.stringify(params)}` : key,
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess } }));
vi.mock("@/lib/constant/common", () => ({ getBaseUrl: () => "https://api.test" }));
vi.mock("../hooks/useCompactDashboard", () => ({
  useCompleteAction: () => ({ mutateAsync: mocks.complete }),
}));
vi.mock("@/modules/cagnotte/components/editors", () => ({
  featuresFromFields: (fields: string[]) => Object.fromEntries(fields.map((field) => [field, true])),
  ActionEditorDialog: (props: { open: boolean }) => {
    if (props.open) mocks.actionEditor(props);
    return null;
  },
  MilestoneEditorDialog: () => null,
}));

const { CompactActionDialogs } = await import("./CompactActionDialogs");

const PEOPLE: CompactPerson[] = [
  { id: "u1", name: "Tibor", image: "/upload/communecter/citoyens/u1/avatar.png", username: "tibor" },
  { id: "u2", name: "Mona", image: null, username: "mona" },
];

const lastProps = () => mocks.actionEditor.mock.lastCall?.[0] as Record<string, unknown>;

function renderDialogs(modal: CompactModal, closingGuard?: boolean) {
  return render(
    <CompactActionDialogs
      modal={modal}
      onClose={() => {}}
      fields={["contributors"]}
      people={PEOPLE}
      closingGuard={closingGuard}
    />,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("CompactActionDialogs", () => {
  it("transmet les avatars en URL absolue, sur la base de l'API", () => {
    renderDialogs({ kind: "editAction", projectId: "p1", actionId: "a1" });

    expect(lastProps().people).toEqual({
      u1: { name: "Tibor", image: "https://api.test/upload/communecter/citoyens/u1/avatar.png" },
      u2: { name: "Mona", image: undefined },
    });
  });

  it("propose à la création le jalon et la personne filtrés", () => {
    renderDialogs({ kind: "createAction", projectId: "p1", milestoneId: "m1", personId: "u2" });

    expect(lastProps()).toMatchObject({
      actionId: null,
      defaultMilestoneId: "m1",
      defaultContributors: [{ id: "u2", type: "citoyens", name: "Mona", username: "mona" }],
    });
  });

  it("compact relu une fois, à la fermeture de l'éditeur d'action, pas à chaque geste", () => {
    renderDialogs({ kind: "editAction", projectId: "p1", actionId: "a1" });

    expect(lastProps().closeInvalidate).toEqual([["compact"]]);
    expect(lastProps().extraInvalidate).toBeUndefined();
  });

  it("transmet la garde de clôture et la vue « Avancement »", () => {
    renderDialogs({ kind: "editAction", projectId: "p1", actionId: "a1", view: "progress" }, true);

    expect(lastProps()).toMatchObject({ closingGuard: true, initialView: "progress" });
  });

  it("« Terminé » passe par la clôture de compact : crédits reçus annoncés", async () => {
    mocks.complete.mockResolvedValue({ credits: { u1: 3 }, myShare: 3 });
    renderDialogs({ kind: "editAction", projectId: "p1", actionId: "a1" });

    await (lastProps().completeAction as (id: string, options?: { at?: number }) => Promise<void>)("a1", { at: 1762678800 });

    expect(mocks.complete).toHaveBeenCalledWith({ actionId: "a1", at: 1762678800 });
    expect(lastProps().statusSource).toBe("compact");
    expect(mocks.toastSuccess).toHaveBeenCalledWith('actions.creditsReceived {"credits":3}');
  });

  it("un refus connu remonte avec son message traduit", async () => {
    mocks.complete.mockRejectedValue(Object.assign(new Error("No time declared"), { code: "noTime" }));
    renderDialogs({ kind: "editAction", projectId: "p1", actionId: "a1" });

    await expect((lastProps().completeAction as (id: string) => Promise<void>)("a1")).rejects.toThrow(
      "actions.error_noTime",
    );
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });
});

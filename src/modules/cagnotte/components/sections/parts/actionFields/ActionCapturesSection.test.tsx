// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Action } from "@communecter/cocolight-api-client";

/**
 * Section « Captures » : vignettes ouvertes dans un nouvel onglet, retrait confirmé, et ajout par
 * collage dans la modale (pas hors d'elle, ni dans le fil de commentaires, ni un collage déjà pris
 * en charge), dépôt ou sélection. Lecture et écritures simulées ; la préparation de l'image aussi (canvas).
 */

const mocks = vi.hoisted(() => ({
  captures: [] as Array<{ docId: string; url: string; name: string }>,
  add: vi.fn(),
  remove: vi.fn(),
  prepare: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _fallback?: string, params?: Record<string, unknown>) =>
    params ? `${key} ${JSON.stringify(params)}` : key,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess, warning: mocks.toastWarning } }));
vi.mock("@/modules/cagnotte/hooks/useActionCaptures", () => ({
  useActionCaptures: () => ({ data: mocks.captures, isLoading: false }),
}));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useAddActionCapture: () => ({ mutateAsync: mocks.add }),
  useDeleteActionCapture: () => ({ mutate: mocks.remove, isPending: false }),
}));
vi.mock("@/modules/cagnotte/lib/imageCapture", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/modules/cagnotte/lib/imageCapture")>()),
  prepareCapture: mocks.prepare,
}));
vi.mock("@/components/shared/ConfirmDialog", () => ({
  ConfirmDialog: ({ open, onConfirm }: { open: boolean; onConfirm: () => void }) =>
    open ? (
      <button type="button" onClick={onConfirm}>
        confirm-remove
      </button>
    ) : null,
}));

const { ActionCapturesSection } = await import("./ActionCapturesSection");

const action = { id: "a1" } as unknown as Action;
const png = () => new File(["x"], "capture.png", { type: "image/png" });

/** Rendue dans une modale, comme dans l'éditeur ; `inside` : un élément de la modale hors section. */
function renderSection(canEdit = true, onChanged?: () => void) {
  const view = render(
    <div role="dialog">
      <p data-testid="inside">Libellé</p>
      <ActionCapturesSection idPrefix="edit-action" captures={{ action, canEdit }} onChanged={onChanged} />
    </div>,
  );
  return { ...view, inside: screen.getByTestId("inside") };
}

function paste(target: EventTarget, files: File[], prevented = false) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { files } });
  if (prevented) event.preventDefault();
  target.dispatchEvent(event);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.captures = [{ docId: "d1", url: "https://co.test/upload/communecter/actions/a1/capture.png", name: "capture.png" }];
  mocks.prepare.mockImplementation(async (file: File) => ({ dataUrl: "data:image/png;base64,eA==", name: file.name }));
  mocks.add.mockResolvedValue(undefined);
});

describe("ActionCapturesSection", () => {
  it("vignettes ouvertes dans un nouvel onglet ; compte dans l'en-tête", () => {
    renderSection();
    const link = screen.getByRole("link", { name: 'ActionFields.captures.open {"name":"capture.png"}' });
    expect(link.getAttribute("href")).toBe(mocks.captures[0].url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.getByText("1")).toBeTruthy();
  });

  it("lecture seule : ni zone d'ajout ni retrait", () => {
    renderSection(false);
    expect(screen.queryByText("ActionFields.captures.drop")).toBeNull();
    expect(screen.queryByLabelText("ActionFields.captures.remove")).toBeNull();
  });

  it("retirer : après confirmation, par son id", () => {
    renderSection();
    fireEvent.click(screen.getByLabelText("ActionFields.captures.remove"));
    fireEvent.click(screen.getByText("confirm-remove"));
    expect(mocks.remove).toHaveBeenCalledWith("d1", expect.anything());
  });

  it("une image collée dans la modale est envoyée, préparée", async () => {
    const { inside } = renderSection();
    paste(inside, [png()]);
    await waitFor(() => expect(mocks.add).toHaveBeenCalledWith({ dataUrl: "data:image/png;base64,eA==", name: "capture.png" }));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('ActionFields.captures.toasts.added {"count":1}'));
  });

  it("collage ignoré dans le fil de commentaires, déjà pris en charge, ou sans image", () => {
    const { inside } = renderSection();
    const comments = document.createElement("div");
    comments.setAttribute("data-action-comments", "");
    inside.parentElement!.appendChild(comments);

    paste(comments, [png()]);
    paste(inside, [png()], true);
    paste(inside, [new File(["x"], "note.txt", { type: "text/plain" })]);

    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("collage hors de la modale (fenêtre voisine de l'éditeur accosté) : ignoré, laissé à sa cible", () => {
    renderSection();
    const neighbour = document.createElement("div");
    neighbour.setAttribute("role", "dialog");
    document.body.appendChild(neighbour);
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { files: [png()] } });

    neighbour.dispatchEvent(event);
    paste(document.body, [png()]);

    expect(event.defaultPrevented).toBe(false);
    expect(mocks.prepare).not.toHaveBeenCalled();
    neighbour.remove();
  });

  it("fichier choisi : les formats refusés sont signalés", async () => {
    const { container } = renderSection();
    const input = container.querySelector('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File(["x"], "plan.pdf", { type: "application/pdf" })] } });
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("ActionFields.captures.unsupported"));
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("dépôt mêlé : les images partent, les autres fichiers sont signalés", async () => {
    renderSection();
    const files = [png(), new File(["x"], "plan.pdf", { type: "application/pdf" })];
    fireEvent.drop(screen.getByText("ActionFields.captures.drop"), { dataTransfer: { files } });
    await waitFor(() => expect(mocks.add).toHaveBeenCalledTimes(1));
    expect(mocks.toastWarning).toHaveBeenCalledWith('ActionFields.captures.skipped {"count":1}');
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("ajout ou retrait réussi : signalé à la modale ; un échec, non", async () => {
    const onChanged = vi.fn();
    const { inside } = renderSection(true, onChanged);

    mocks.add.mockRejectedValueOnce(new Error("refus"));
    paste(inside, [png()]);
    await waitFor(() => expect(mocks.add).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByLabelText("ActionFields.captures.uploading")).toBeNull());
    expect(onChanged).not.toHaveBeenCalled();

    paste(inside, [png()]);
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));

    mocks.remove.mockImplementation((_id: string, options: { onSuccess: () => void }) => options.onSuccess());
    fireEvent.click(screen.getByLabelText("ActionFields.captures.remove"));
    fireEvent.click(screen.getByText("confirm-remove"));
    expect(onChanged).toHaveBeenCalledTimes(2);
  });

  it("sans droit : le collage n'est pas écouté", () => {
    const { inside } = renderSection(false);
    paste(inside, [png()]);
    expect(mocks.prepare).not.toHaveBeenCalled();
  });
});

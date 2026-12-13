// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { DurationEdit } from "./parts";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

/**
 * Chromium émet un blur quand le champ focalisé est retiré du DOM, et l'écouteur délégué de
 * React le reçoit alors que le nœud est encore attaché. jsdom ne le fait pas : on rejoue cet
 * ordre — la touche, puis le blur avant le re-rendu — dans un seul `act`.
 */
function pressThenBlur(key: string) {
  const field = screen.getByRole("textbox");
  act(() => {
    fireEvent.keyDown(field, { key });
    fireEvent.blur(field);
  });
}

function startEditing(typed: string, onCommit = vi.fn()) {
  render(<DurationEdit minutes={30} onCommit={onCommit} />);
  fireEvent.click(screen.getByRole("button"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: typed } });
  return onCommit;
}

describe("DurationEdit", () => {
  it("Échap abandonne la saisie, même suivi du blur du champ retiré", () => {
    const onCommit = startEditing("1h30");
    pressThenBlur("Escape");
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("Entrée enregistre une seule fois, malgré le blur qui suit", () => {
    const onCommit = startEditing("1h30");
    pressThenBlur("Enter");
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(90);
  });

  it("une saisie illisible n'alerte qu'une fois", () => {
    vi.mocked(toast.error).mockClear();
    const onCommit = startEditing("abc");
    pressThenBlur("Enter");
    expect(onCommit).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it("quitter le champ (blur seul) enregistre, et une nouvelle édition peut enregistrer à nouveau", () => {
    const onCommit = startEditing("45");
    fireEvent.blur(screen.getByRole("textbox"));
    expect(onCommit).toHaveBeenCalledWith(45);

    fireEvent.click(screen.getByRole("button"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "2h" } });
    pressThenBlur("Enter");
    expect(onCommit).toHaveBeenCalledTimes(2);
    expect(onCommit).toHaveBeenLastCalledWith(120);
  });
});

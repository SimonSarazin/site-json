// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

/** Champ de tags : saisie et retrait, ou lecture seule. */

vi.mock("./TagSuggestions", () => ({ TagSuggestions: () => null }));

const { TagsInput } = await import("./TagsInput");

describe("TagsInput", () => {
  it("par défaut : saisie et retrait", () => {
    const onTagsChange = vi.fn();
    render(<TagsInput tags={["atelier"]} onTagsChange={onTagsChange} />);

    expect((screen.getByRole("textbox") as HTMLInputElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole("button"));
    expect(onTagsChange).toHaveBeenCalledWith([]);
  });

  it("lecture seule : champ désactivé, aucun retrait", () => {
    render(<TagsInput tags={["atelier"]} onTagsChange={vi.fn()} disabled />);

    expect((screen.getByRole("textbox") as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("#atelier")).toBeTruthy();
  });
});

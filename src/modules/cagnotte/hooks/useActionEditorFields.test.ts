// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

let actionFields: string[] | undefined;
let actionClosingGuard: boolean | undefined;
vi.mock("@/hooks/useSite", () => ({
  useSite: () => ({
    config: { cagnotteModuleConfig: actionFields || actionClosingGuard !== undefined ? { actionFields, actionClosingGuard } : undefined },
  }),
}));

const { useActionClosingGuard, useActionEditorFields } = await import("./useActionEditorFields");

describe("useActionEditorFields", () => {
  it("sans `actionFields` : les champs de l'ancienne modale", () => {
    actionFields = undefined;
    const { result } = renderHook(() => useActionEditorFields());

    expect(result.current).toEqual({ contributors: true, tags: true, dates: true, status: true });
  });

  it("avec `actionFields` : exactement ces champs", () => {
    actionFields = ["dates", "subtasks", "candidatures"];
    const { result } = renderHook(() => useActionEditorFields());

    expect(result.current).toEqual({ dates: true, subtasks: true, candidatures: true });
  });
});

describe("useActionClosingGuard", () => {
  it("désactivée par défaut, activée par `actionClosingGuard`", () => {
    actionFields = undefined;
    actionClosingGuard = undefined;
    expect(renderHook(() => useActionClosingGuard()).result.current).toBe(false);

    actionClosingGuard = true;
    expect(renderHook(() => useActionClosingGuard()).result.current).toBe(true);
    actionClosingGuard = undefined;
  });
});

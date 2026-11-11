// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { ACTION_EDITOR_FIELDS } from "@/modules/cagnotte/types";
import { ACTION_EDITOR_FIELD_VALUES } from "@/modules/compact/schema";
import { CAGNOTTE_ACTION_FIELD_VALUES } from "@/types/site-schema";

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

describe("vocabulaire des champs", () => {
  it("la config cagnotte et celle de compact acceptent les mêmes champs que la modale", () => {
    expect([...CAGNOTTE_ACTION_FIELD_VALUES].sort()).toEqual([...ACTION_EDITOR_FIELDS].sort());
    expect([...ACTION_EDITOR_FIELD_VALUES].sort()).toEqual([...ACTION_EDITOR_FIELDS].sort());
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

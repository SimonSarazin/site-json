import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import { COMPACT_QUERY_KEYS } from "../constants/queryKeys";
import { invalidateActionWrite } from "./invalidateAction";

describe("invalidateActionWrite", () => {
  it("périme tout compact et l'entité de cette action seulement", () => {
    const queryClient = new QueryClient();
    const keys = {
      dashboard: COMPACT_QUERY_KEYS.DASHBOARD("u1", "ctx"),
      day: COMPACT_QUERY_KEYS.DAY("u1", "u1", 0),
      entity: CAGNOTTE_QUERY_KEYS.ACTION_ENTITY("act-1", "u1"),
      other: CAGNOTTE_QUERY_KEYS.ACTION_ENTITY("act-2", "u1"),
    };
    for (const key of Object.values(keys)) queryClient.setQueryData(key, {});

    invalidateActionWrite(queryClient, "act-1");

    const stale = (key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;
    expect(stale(keys.dashboard)).toBe(true);
    expect(stale(keys.day)).toBe(true);
    expect(stale(keys.entity)).toBe(true);
    expect(stale(keys.other)).toBe(false);
  });
});

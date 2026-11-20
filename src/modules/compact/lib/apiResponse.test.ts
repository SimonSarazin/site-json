import { describe, expect, it } from "vitest";
import { aapRecord, field, isRecord, okRecord, records, refusal, textField } from "./apiResponse";

describe("apiResponse", () => {
  it("isRecord : un objet, ni tableau ni null", () => {
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
    expect(isRecord("x")).toBe(false);
  });

  it("records garde les lignes objet et écarte le reste", () => {
    expect(records([{ a: 1 }, null, "x", [1], { b: 2 }])).toEqual([{ a: 1 }, { b: 2 }]);
    expect(records({ a: 1 })).toEqual([]);
    expect(records(undefined)).toEqual([]);
  });

  it("field et textField lisent un champ sans planter hors objet", () => {
    expect(field({ a: 1 }, "a")).toBe(1);
    expect(field(null, "a")).toBeUndefined();
    expect(textField({ a: "x" }, "a")).toBe("x");
    expect(textField({ a: 1 }, "a")).toBeUndefined();
  });

  it("refusal prend msg, puis error, puis le message par défaut", () => {
    expect(refusal({ msg: "m", error: "e" }, "f")).toBe("m");
    expect(refusal({ msg: "", error: "e" }, "f")).toBe("e");
    expect(refusal({ error: 42 }, "f")).toBe("f");
    expect(refusal(null, "f")).toBe("f");
  });

  it("okRecord et aapRecord ne gardent que les réponses acceptées", () => {
    expect(okRecord({ result: true, n: 1 })).toEqual({ result: true, n: 1 });
    expect(okRecord({ result: false })).toBeNull();
    expect(okRecord({ result: "true" })).toBeNull();
    expect(aapRecord({ success: 1 })).toEqual({ success: 1 });
    expect(aapRecord({ success: 0, msg: "non" })).toBeNull();
    expect(aapRecord(undefined)).toBeNull();
  });
});

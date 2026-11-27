import { describe, expect, it } from "vitest";
import Cocolight from "@communecter/cocolight-api-client";
import {
  aapRecord,
  accessRefusal,
  CompactAccessError,
  field,
  isRecord,
  okRecord,
  records,
  refusal,
  settle,
  toNumber,
  toText,
  toTimestamp,
  textField,
} from "./apiResponse";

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

describe("settle", () => {
  it("rend la réponse acceptée telle quelle", async () => {
    await expect(settle(Promise.resolve({ result: true }))).resolves.toEqual({ result: true });
  });

  it("un refus levé par le SDK (`{result:false}` en 200) rend son enveloppe, code compris", async () => {
    const body = { result: false, error: "Action non terminée", code: "noTime" };
    const sdkError = new Cocolight.error.ApiResponseError("Erreur inconnue", 200, body);

    await expect(settle(Promise.reject(sdkError))).resolves.toBe(body);
  });

  it("toute autre erreur (réseau, bug) remonte", async () => {
    await expect(settle(Promise.reject(new Error("Network Error")))).rejects.toThrow("Network Error");
  });
});

describe("accessRefusal", () => {
  it("non membre et non connecté : un refus d'accès, avec sa raison", () => {
    const notMember = accessRefusal({ result: false, error: "You are not a member of this element." });
    expect(notMember).toBeInstanceOf(CompactAccessError);
    expect(notMember?.reason).toBe("notMember");
    expect(accessRefusal({ result: false, error: "Authentication required." })?.reason).toBe("authRequired");
  });

  it("un autre refus n'en est pas un", () => {
    expect(accessRefusal({ result: false, error: "Invalid contextId." })).toBeNull();
    expect(accessRefusal({ result: false })).toBeNull();
    expect(accessRefusal(null)).toBeNull();
  });
});

describe("toNumber / toText / toTimestamp", () => {
  it("nombre : fini (texte numérique compris), sinon 0", () => {
    expect(toNumber(3)).toBe(3);
    expect(toNumber("2.5")).toBe(2.5);
    expect(toNumber("abc")).toBe(0);
    expect(toNumber(undefined)).toBe(0);
    expect(toNumber(Infinity)).toBe(0);
  });

  it("texte : chaîne telle quelle, nombre écrit en texte, le reste vide", () => {
    expect(toText("abc")).toBe("abc");
    expect(toText(42)).toBe("42");
    expect(toText(null)).toBe("");
    expect(toText({ $id: "x" })).toBe("");
    expect(toText(true)).toBe("");
    expect(toText(NaN)).toBe("");
  });

  it("horodatage : nombre non nul, sinon null", () => {
    expect(toTimestamp(1700000000)).toBe(1700000000);
    expect(toTimestamp("1700000000")).toBe(1700000000);
    expect(toTimestamp(0)).toBeNull();
    expect(toTimestamp("")).toBeNull();
    expect(toTimestamp(null)).toBeNull();
    expect(toTimestamp("demain")).toBeNull();
  });
});

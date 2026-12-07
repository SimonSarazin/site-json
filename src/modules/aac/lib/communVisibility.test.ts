import { describe, expect, it } from "vitest";
import cocolightApiClient from "@communecter/cocolight-api-client";
import { isCommunAccessDenied, isPrivateCommun, PRIVATE_COMMUN_REASON } from "./communVisibility";

const { ApiClientError, ApiResponseError } = cocolightApiClient.error;

describe("isPrivateCommun", () => {
  it("vrai pour preferences.private booléen ou chaîne", () => {
    expect(isPrivateCommun({ preferences: { private: true } })).toBe(true);
    expect(isPrivateCommun({ preferences: { private: "true" } })).toBe(true);
  });

  it("faux sinon", () => {
    expect(isPrivateCommun({ preferences: { private: false } })).toBe(false);
    expect(isPrivateCommun({ preferences: { private: "false" } })).toBe(false);
    expect(isPrivateCommun({ preferences: {} })).toBe(false);
    expect(isPrivateCommun({})).toBe(false);
    expect(isPrivateCommun(null)).toBe(false);
  });
});

describe("isCommunAccessDenied", () => {
  it("vrai pour le 403 de findanswered sur un commun privé", () => {
    const error = new ApiClientError("refus", 403, { result: false, reason: PRIVATE_COMMUN_REASON });
    expect(isCommunAccessDenied(error)).toBe(true);
  });

  it("vrai aussi quand la raison arrive dans le corps de la réponse (`ApiResponseError`)", () => {
    const error = new ApiResponseError("refus", 403, { result: false, reason: PRIVATE_COMMUN_REASON });
    expect(isCommunAccessDenied(error)).toBe(true);
  });

  it("faux pour un autre refus, un autre statut ou une autre erreur", () => {
    expect(isCommunAccessDenied(new ApiClientError("refus", 403, { result: false }))).toBe(false);
    expect(isCommunAccessDenied(new ApiClientError("absent", 404, { reason: PRIVATE_COMMUN_REASON }))).toBe(false);
    expect(isCommunAccessDenied(new Error("réseau"))).toBe(false);
    expect(isCommunAccessDenied(null)).toBe(false);
  });
});

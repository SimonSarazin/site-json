import { describe, expect, it } from "vitest";
import { clientEnv } from "../utils/clientEnv.js";

describe("clientEnv", () => {
  it("omet les clés vides ou absentes, pour laisser le client lire import.meta.env (.env.local)", () => {
    expect(clientEnv({ VITE_SLUG: "site", VITE_BASE_URL_BACKEND: "", VITE_SERVER_URL: undefined, VITE_ROCKETCHAT_URL: "https://chat" })).toEqual({
      VITE_SLUG: "site",
      VITE_ROCKETCHAT_URL: "https://chat",
    });
  });

  it("garde un VITE_SLUG vidé exprès (site carrier: false)", () => {
    expect(clientEnv({ VITE_SLUG: "", VITE_BASE_URL_BACKEND: "https://api" })).toEqual({ VITE_SLUG: "", VITE_BASE_URL_BACKEND: "https://api" });
  });

  it("omet VITE_SLUG quand aucun slug n'est défini", () => {
    expect(clientEnv({ VITE_SLUG: undefined, VITE_BASE_URL_BACKEND: "https://api" })).toEqual({ VITE_BASE_URL_BACKEND: "https://api" });
  });
});

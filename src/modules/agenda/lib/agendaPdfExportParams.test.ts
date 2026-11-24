import { describe, it, expect } from "vitest";
import { buildAgendaPdfExportParams } from "./agendaPdfExportParams";

describe("buildAgendaPdfExportParams", () => {
  it("n'émet aucune clé sans filtre", () => {
    expect(buildAgendaPdfExportParams()).toEqual({});
    expect(buildAgendaPdfExportParams({})).toEqual({});
  });

  it("joint les valeurs d'un champ en CSV", () => {
    expect(buildAgendaPdfExportParams({ fields: { territoires: ["Arrageois", "Artois"] } })).toEqual({
      territoires: "Arrageois,Artois",
    });
  });

  it("n'émet pas de clé pour un champ vide", () => {
    expect(buildAgendaPdfExportParams({ fields: { territoires: [] } })).toEqual({});
  });

  it("combine plusieurs champs", () => {
    expect(
      buildAgendaPdfExportParams({ fields: { territoires: ["Calaisis"], publics: ["Familles"] } }),
    ).toEqual({
      territoires: "Calaisis",
      publics: "Familles",
    });
  });

  it("passe startDate tel quel", () => {
    expect(buildAgendaPdfExportParams({ startDate: "2026-12-01" })).toEqual({ startDate: "2026-12-01" });
  });

  it("n'émet pas startDate vide", () => {
    expect(buildAgendaPdfExportParams({ startDate: "" })).toEqual({});
  });

  it("combine champs et startDate", () => {
    expect(
      buildAgendaPdfExportParams({ fields: { territoires: ["Calaisis"] }, startDate: "2026-01-01" }),
    ).toEqual({
      territoires: "Calaisis",
      startDate: "2026-01-01",
    });
  });

  it("route un champ nested (ex. Villes) vers `filter`, pas vers un paramètre top-level", () => {
    expect(
      buildAgendaPdfExportParams({ nestedFields: { "address.addressLocality": ["Lille", "Arras"] } }),
    ).toEqual({
      filter: { "address.addressLocality": ["Lille", "Arras"] },
    });
  });

  it("n'émet pas de clé `filter` pour un champ nested vide", () => {
    expect(buildAgendaPdfExportParams({ nestedFields: { "address.addressLocality": [] } })).toEqual({});
  });

  it("route `labels` en `filterLabels`", () => {
    expect(
      buildAgendaPdfExportParams({
        fields: { territoires: ["Calaisis"] },
        labels: { territoires: "Territoires" },
      }),
    ).toEqual({
      territoires: "Calaisis",
      filterLabels: { territoires: "Territoires" },
    });
  });

  it("n'émet pas de clé `filterLabels` sans libellé", () => {
    expect(buildAgendaPdfExportParams({ fields: { territoires: ["Calaisis"] }, labels: {} })).toEqual({
      territoires: "Calaisis",
    });
  });

  it("combine champs top-level, champ nested et startDate", () => {
    expect(
      buildAgendaPdfExportParams({
        fields: { territoires: ["Calaisis"] },
        nestedFields: { "address.addressLocality": ["Lille"] },
        startDate: "2026-01-01",
      }),
    ).toEqual({
      territoires: "Calaisis",
      filter: { "address.addressLocality": ["Lille"] },
      startDate: "2026-01-01",
    });
  });
});

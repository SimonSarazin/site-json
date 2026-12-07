import { isValidElement } from "react";
import { describe, expect, it } from "vitest";
import { SEARCH_DUPLICATES_PREFIX, SEARCH_QUERY_KEYS } from "@/modules/search/constants";
import { loadCostumForm } from "./costum/__fixtures__/configCostum";
import { addEventConfig, addOrganizationConfig, addPoiConfig, addProjectConfig } from "./configs/addStandard";
import { ORGANIZATION_DUPLICATE_CHECK } from "./organizationDuplicateCheck";
import { specToConfig } from "./resolveModalSpec";

/**
 * Toute création d'organisation cherche les homonymes : le formulaire standard, et ceux des sites qui
 * ne déclarent pas leur propre contrôle. Un formulaire qui perdrait le sien créerait des doublons sans
 * que rien ne le dise.
 */

const anchors = (sectionId: string) => {
  const { descriptor } = addOrganizationConfig;
  if (typeof descriptor === "function") throw new Error("descripteur statique attendu");
  return descriptor.sections.find((section) => section.id === sectionId)?.groups?.flatMap((group) => group.fields) ?? [];
};

describe("formulaire standard « Ajouter une organisation »", () => {
  it("cherche dans tout le réseau, et demande confirmation à l'envoi", () => {
    expect(addOrganizationConfig.duplicateCheck).toEqual({
      nameField: "name",
      postalCodeField: "postalCode",
      confirmOnSubmit: true,
      search: { types: ["organizations"], notSourceKey: true },
    });
  });

  it("alerte sous le nom et sous l'adresse", () => {
    expect(anchors("info").slice(0, 2)).toEqual(["name", "$slot:duplicates"]);
    expect(anchors("location")).toEqual(["address", "$slot:duplicates", "addressLocality"]);
  });

  it("l'alerte est rendue en création, pas en édition", () => {
    expect(isValidElement(addOrganizationConfig.slots?.({ mode: "add" }).duplicates)).toBe(true);
    expect(addOrganizationConfig.slots?.({ mode: "edit" }).duplicates).toBeNull();
  });

  it("une organisation créée est signalée dès la saisie suivante : la recherche de doublons est relue", () => {
    expect(addOrganizationConfig.buildSpec({ mode: "add" }).invalidateQueries)
      .toContainEqual(SEARCH_QUERY_KEYS.RESULTS_PREFIX(SEARCH_DUPLICATES_PREFIX));
  });

  it("les autres formulaires standard ne changent pas", () => {
    for (const config of [addPoiConfig, addProjectConfig, addEventConfig]) {
      expect(config.duplicateCheck).toBeUndefined();
      expect(config.slots?.({ mode: "add" })).not.toHaveProperty("duplicates");
    }
    const { descriptor } = addProjectConfig;
    if (typeof descriptor === "function") throw new Error("descripteur statique attendu");
    expect(JSON.stringify(descriptor.sections)).not.toContain("$slot:duplicates");
  });
});

describe("formulaires de site", () => {
  it.each(["rezo-sante-acteur", "rezo-sante-lieu", "institut-bleu-acteur", "structure", "sport-sante-bienetre-organizations"])(
    "%s (organisation, sans bloc) : contrôle par défaut",
    (id) => {
      const { spec } = loadCostumForm(id);
      expect(spec.duplicateCheck).toBeUndefined();
      expect(specToConfig(spec).duplicateCheck).toBe(ORGANIZATION_DUPLICATE_CHECK);
    },
  );

  it("un bloc déclaré par le site l'emporte", () => {
    const { spec } = loadCostumForm("tiers-lieux");
    expect(specToConfig(spec).duplicateCheck).toBe(spec.duplicateCheck);
    expect(spec.duplicateCheck).not.toEqual(ORGANIZATION_DUPLICATE_CHECK);
  });

  it.each(["rezo-sante-projet", "parent62-event", "equipements-sportifs", "ekilibre-citoyen"])("%s (pas une organisation) : aucun contrôle", (id) => {
    expect(specToConfig(loadCostumForm(id).spec).duplicateCheck).toBeUndefined();
  });
});

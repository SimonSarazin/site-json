/**
 * Préflight — bloc `duplicateCheck` des `config.costumForms` (détection de doublons à la création).
 *
 * Le zod du document vérifie ce qu'il peut voir SEUL (champs déclarés, slot ancré). Reste ce qui
 * dépend du SITE : la référence `search.from` doit résoudre une section de recherche de la même
 * config, sinon la détection ne cherche rien — sans erreur, sans log en production. Aucun autre
 * gate ne le voit : ni `config:validate`, ni la fixture `effective-config` (qui ne lit pas les
 * costumForms).
 *
 * Et un formulaire d'organisation SANS bloc reçoit la vérification par défaut (`specToConfig`) : elle
 * lit des champs que ce formulaire doit porter, sans quoi elle ne dirait rien.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { buildDuplicateBaseParams, type DuplicateSiteConfig } from "@/modules/profil/lib/duplicateSearch";
import type { DuplicateCheckSpec } from "@/modules/profil/forms/entityModalSpec";
import { ORGANIZATION_DUPLICATE_CHECK } from "@/modules/profil/forms/organizationDuplicateCheck";

const ROOT = path.resolve(__dirname, "../..");

interface FormDoc {
  fields?: Record<string, unknown>;
  mutation?: { entityType?: string };
  duplicateCheck?: DuplicateCheckSpec;
}
interface ConfigWithForms {
  pages?: unknown;
  costumForms?: Record<string, FormDoc>;
}

const forms = fs
  .readdirSync(ROOT)
  .filter((f) => /^config\.prod.*\.json$/.test(f))
  .sort()
  .flatMap((file) => {
    const config = JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")) as ConfigWithForms;
    return Object.entries(config.costumForms ?? {}).map(([id, doc]) => ({ file, id, doc, config: config as DuplicateSiteConfig }));
  });
const cases = forms
  .filter(({ doc }) => doc.duplicateCheck)
  .map(({ doc, ...form }) => ({ ...form, check: doc.duplicateCheck as DuplicateCheckSpec }));
const organizationForms = forms.filter(({ doc }) => doc.mutation?.entityType === "organizations");

describe("preflight — duplicateCheck (détection de doublons à la création)", () => {
  it("sentinelle d'énumération : au moins un formulaire du parc déclare duplicateCheck", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  for (const { file, id, check, config } of cases) {
    it(`${file} · costumForms.${id} — le périmètre de recherche se résout`, () => {
      const baseParams = buildDuplicateBaseParams(check.search, config, check.fetchLimit);
      expect(
        baseParams,
        `search.from ${JSON.stringify(check.search.from)} ne désigne aucune section de recherche exploitable de ${file}`,
      ).not.toBeNull();
      expect(baseParams?.searchBy).toEqual(["name"]);
      // Un périmètre vide chercherait dans toute la base : il doit porter au moins un filtre ou une provenance.
      const bounded = Boolean(baseParams?.defaultFilters) || Boolean(baseParams?.sourceKey?.length) || Boolean(baseParams?.defaultTags?.length);
      expect(bounded, "périmètre non borné (ni filtre, ni provenance, ni tag)").toBe(true);
    });
  }
});

describe("preflight — vérification des homonymes à la création d'une organisation", () => {
  it("sentinelle d'énumération : des formulaires d'organisation sont sans bloc, d'autres en ont un", () => {
    expect(organizationForms.some(({ doc }) => !doc.duplicateCheck)).toBe(true);
    expect(organizationForms.some(({ doc }) => doc.duplicateCheck)).toBe(true);
  });

  for (const { file, id, doc } of organizationForms) {
    it(`${file} · costumForms.${id} — vérifié à l'envoi, sur des champs que le formulaire porte`, () => {
      const check = doc.duplicateCheck ?? ORGANIZATION_DUPLICATE_CHECK;
      expect(check.confirmOnSubmit).toBe(true);
      // `addressLocality` : commune du doublon exact, lue par la garde (`useDuplicateSubmitGuard`).
      for (const field of [check.nameField, check.postalCodeField, "addressLocality"]) {
        expect(Object.keys(doc.fields ?? {})).toContain(field);
      }
    });
  }
});

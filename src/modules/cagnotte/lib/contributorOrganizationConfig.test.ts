import { isValidElement } from "react";
import { describe, expect, it } from "vitest";
import type { EntityTypes } from "@communecter/cocolight-api-client";
import "@/modules/profil/forms/registerSpecFns";
import { addOrganizationConfig } from "@/modules/profil/forms/configs/addStandard";
import { runEntityMutation } from "@/modules/profil/hooks/useEntityMutation";
import { contributorOrganizationConfig } from "./contributorOrganizationConfig";

/**
 * Ce qui est verrouillé ici, pour une organisation créée depuis la cagnotte :
 *  - son créateur en est toujours admin — sinon le serveur refuse qu'il finance en son nom ;
 *  - elle naît hors du costum du site, donc hors de ses annuaires ;
 *  - les homonymes sont vérifiés comme dans le formulaire standard.
 * Vrai cœur de mutation (`runEntityMutation`) et vraie config ; le SDK est une doublure.
 */

type Creation = { scope: string; payload: Record<string, unknown> };

function sdk() {
  const creations: Creation[] = [];
  const cible = (scope: string) => ({
    organization: async (payload: Record<string, unknown>) => {
      creations.push({ scope, payload });
      return { id: "org-new", slug: "fondation", serverData: {}, save: async () => undefined };
    },
  });
  const me = { ...cible("me"), id: "u1", slug: "alice", costum: async () => cible("costum") };
  return { creations, me: me as unknown as EntityTypes };
}

const SITE = { id: "host", slug: "federationDesCae", serverData: { slug: "federationDesCae" } } as unknown as EntityTypes;
const SAISIE = { name: "Fondation Nouvelle", type: "NGO", shortDescription: "", email: "", url: "", tags: [] };

async function creer(saisie: Record<string, unknown> = SAISIE) {
  const { creations, me } = sdk();
  const spec = contributorOrganizationConfig.buildSpec({ mode: "add", me, carrier: SITE });
  await runEntityMutation(spec, saisie, { me, contextEntity: SITE });
  return { creation: creations[0], spec };
}

const descriptor = () => {
  const d = contributorOrganizationConfig.descriptor;
  if (typeof d === "function") throw new Error("descripteur statique attendu");
  return d;
};
const champs = (sectionId: string) =>
  descriptor().sections.find((section) => section.id === sectionId)?.groups?.flatMap((group) => group.fields) ?? [];

describe("contributorOrganizationConfig — création", () => {
  it("le créateur est admin, quel que soit le rôle présent dans la saisie", async () => {
    expect((await creer()).creation.payload.role).toBe("admin");
    expect((await creer({ ...SAISIE, role: "member" })).creation.payload.role).toBe("admin");
  });

  it("naît sur `me`, jamais dans le costum du site", async () => {
    expect((await creer()).creation.scope).toBe("me");
  });

  it("témoin : le formulaire standard, lui, crée dans le costum du site", async () => {
    const { creations, me } = sdk();
    await runEntityMutation(addOrganizationConfig.buildSpec({ mode: "add", me, carrier: SITE }), SAISIE, { me, contextEntity: SITE });
    expect(creations[0].scope).toBe("costum");
  });

  it("relit les organisations de l'utilisateur, et n'envoie pas d'e-mail vide", async () => {
    const { creation, spec } = await creer();
    expect(spec.invalidateQueries).toContainEqual(["user-organizations", "alice"]);
    expect(creation.payload).not.toHaveProperty("email");
  });
});

describe("contributorOrganizationConfig — formulaire", () => {
  it("ne propose pas de choisir son rôle", () => {
    expect(descriptor().fields).not.toHaveProperty("role");
    expect(champs("info")).not.toContain("role");
  });

  it("garde les autres champs du formulaire standard", () => {
    expect(champs("info")).toEqual(["name", "$slot:duplicates", "type", "shortDescription", "email", "url", "tags"]);
    expect(champs("location")).toEqual(["address", "$slot:duplicates", "addressLocality"]);
  });

  it("le formulaire standard n'est pas modifié", () => {
    const standard = addOrganizationConfig.descriptor;
    if (typeof standard === "function") throw new Error("descripteur statique attendu");
    expect(standard.fields).toHaveProperty("role");
    expect(standard.sections.flatMap((s) => s.groups?.flatMap((g) => g.fields) ?? [])).toContain("role");
  });

  it("vérifie les homonymes de tout le réseau, pendant la saisie et à l'envoi", () => {
    expect(isValidElement(contributorOrganizationConfig.slots?.({ mode: "add" }).duplicates)).toBe(true);
    expect(contributorOrganizationConfig.duplicateCheck).toMatchObject({
      confirmOnSubmit: true,
      search: { types: ["organizations"], notSourceKey: true },
    });
  });
});

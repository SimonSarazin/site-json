import { describe, it, expect } from "vitest";
import {
  levelSatisfies,
  resolveAdminAccessLevel,
  isAdminEntryVisible,
  isRocketChatEntryVisible,
  resolveKanbanEntry,
} from "./adminEntry";

type Config = Parameters<typeof isAdminEntryVisible>[0];
type KanbanConfig = Parameters<typeof resolveKanbanEntry>[0];
type RocketChatConfig = Parameters<typeof isRocketChatEntryVisible>[0];

/** Config minimale — cast : enabled/access sont posés par les défauts zod à la validation. */
function cfg(admin: Record<string, unknown> | undefined): Config {
  return { admin } as unknown as Config;
}

// Doublons minimaux des objets lib (User / carrier) — aucune vraie lib réseau.
const superAdmin = { isSuperAdmin: () => true };
const adminPlatform = { isAdminPlatform: () => true };
const lambda = { isSuperAdmin: () => false, isAdminPlatform: () => false };
const carrierAdmin = { isAdmin: () => true };
const carrierNotAdmin = { isAdmin: () => false };

describe("levelSatisfies — hiérarchie superAdmin > siteAdmin > entityAdmin", () => {
  it("superAdmin satisfait tous les niveaux", () => {
    expect(levelSatisfies("superAdmin", "superAdmin")).toBe(true);
    expect(levelSatisfies("superAdmin", "siteAdmin")).toBe(true);
    expect(levelSatisfies("superAdmin", "entityAdmin")).toBe(true);
  });

  it("siteAdmin satisfait siteAdmin et entityAdmin, pas superAdmin", () => {
    expect(levelSatisfies("siteAdmin", "superAdmin")).toBe(false);
    expect(levelSatisfies("siteAdmin", "siteAdmin")).toBe(true);
    expect(levelSatisfies("siteAdmin", "entityAdmin")).toBe(true);
  });

  it("entityAdmin ne satisfait que entityAdmin", () => {
    expect(levelSatisfies("entityAdmin", "superAdmin")).toBe(false);
    expect(levelSatisfies("entityAdmin", "siteAdmin")).toBe(false);
    expect(levelSatisfies("entityAdmin", "entityAdmin")).toBe(true);
  });

  it("null ne satisfait rien", () => {
    expect(levelSatisfies(null, "entityAdmin")).toBe(false);
    expect(levelSatisfies(null, "superAdmin")).toBe(false);
  });
});

describe("resolveAdminAccessLevel — superAdmin (plateforme) > siteAdmin (admin du carrier)", () => {
  it("isSuperAdmin() → superAdmin", () => {
    expect(resolveAdminAccessLevel(superAdmin, null)).toBe("superAdmin");
  });

  it("isAdminPlatform() → superAdmin", () => {
    expect(resolveAdminAccessLevel(adminPlatform, null)).toBe("superAdmin");
  });

  it("superAdmin prime sur l'admin du carrier", () => {
    expect(resolveAdminAccessLevel(superAdmin, carrierAdmin)).toBe("superAdmin");
  });

  it("admin du carrier (sans droits plateforme) → siteAdmin", () => {
    expect(resolveAdminAccessLevel(lambda, carrierAdmin)).toBe("siteAdmin");
    expect(resolveAdminAccessLevel(null, carrierAdmin)).toBe("siteAdmin");
  });

  it("ni plateforme ni carrier → null", () => {
    expect(resolveAdminAccessLevel(lambda, carrierNotAdmin)).toBeNull();
    expect(resolveAdminAccessLevel(null, null)).toBeNull();
    expect(resolveAdminAccessLevel(undefined, undefined)).toBeNull();
  });

  it("objets sans les méthodes (optionnelles) → null, sans lever", () => {
    expect(resolveAdminAccessLevel({}, {})).toBeNull();
  });
});

describe("isAdminEntryVisible — même gate que la page /admin", () => {
  it("pas de config ou pas de bloc admin → invisible", () => {
    expect(isAdminEntryVisible(null, superAdmin, carrierAdmin)).toBe(false);
    expect(isAdminEntryVisible(undefined, superAdmin, carrierAdmin)).toBe(false);
    expect(isAdminEntryVisible(cfg(undefined), superAdmin, carrierAdmin)).toBe(false);
  });

  it("admin.enabled:false → invisible même pour un superAdmin", () => {
    expect(isAdminEntryVisible(cfg({ enabled: false }), superAdmin, carrierAdmin)).toBe(false);
  });

  it("défaut access.min = siteAdmin : admin du carrier visible, visiteur lambda non", () => {
    expect(isAdminEntryVisible(cfg({ enabled: true }), lambda, carrierAdmin)).toBe(true);
    expect(isAdminEntryVisible(cfg({ enabled: true }), lambda, carrierNotAdmin)).toBe(false);
    expect(isAdminEntryVisible(cfg({ enabled: true }), null, null)).toBe(false);
  });

  it("access absent → défaut siteAdmin appliqué", () => {
    expect(isAdminEntryVisible(cfg({}), lambda, carrierAdmin)).toBe(true);
  });

  it("min superAdmin : siteAdmin refusé, plateforme acceptée", () => {
    const config = cfg({ enabled: true, access: { min: "superAdmin" } });
    expect(isAdminEntryVisible(config, lambda, carrierAdmin)).toBe(false);
    expect(isAdminEntryVisible(config, superAdmin, null)).toBe(true);
  });

  it("min entityAdmin : siteAdmin suffit (hiérarchie)", () => {
    const config = cfg({ enabled: true, access: { min: "entityAdmin" } });
    expect(isAdminEntryVisible(config, lambda, carrierAdmin)).toBe(true);
  });
});

/** Config kanban minimale : `menu` = `auth.menu.kanban`, `module` = `config.kanban` (absents par défaut). */
function kanbanCfg({ menu, module }: { menu?: boolean; module?: boolean | object } = {}): KanbanConfig {
  return { ...(menu === undefined ? {} : { auth: { menu: { kanban: menu } } }), ...(module === undefined ? {} : { kanban: module }) } as KanbanConfig;
}

const SERVER = "https://www.communecter.org/";
const PLATFORM = { kind: "platform", href: "https://www.communecter.org/#@tiersLieux.view.actions" };
const MODULE = { kind: "module", to: "/kanban" };
const context = (contextType: string | null, costumSlug: string | null = "tiersLieux") => ({ costumSlug, contextType, serverUrl: SERVER });

const orgMember = { isAdmin: () => false, isMember: () => true };
const projectContributor = { isAdmin: () => false, isContributor: () => true };
const outsider = { isAdmin: () => false, isMember: () => false, isContributor: () => false };

describe("resolveKanbanEntry — sans le module : le lien vers la plateforme, OPT-IN, admins du costum", () => {
  it("rien en config → aucune entrée, même pour un superAdmin (tiers-lieux sans la clé = rien)", () => {
    expect(resolveKanbanEntry({}, superAdmin, carrierAdmin, context("projects"))).toBeNull();
    expect(resolveKanbanEntry(null, superAdmin, carrierAdmin, context("projects"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg(), superAdmin, carrierAdmin, context("organizations"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ module: false }), superAdmin, carrierAdmin, context("projects"))).toBeNull();
  });

  it("`auth.menu.kanban: true` → le lien plateforme, indépendant du back-office (aucun bloc `admin`)", () => {
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), lambda, carrierAdmin, context("organizations"))).toEqual(PLATFORM);
    expect(resolveKanbanEntry(kanbanCfg({ menu: true, module: false }), lambda, carrierAdmin, context("organizations"))).toEqual(PLATFORM);
  });

  it("`auth.menu.kanban: false` → rien", () => {
    expect(resolveKanbanEntry(kanbanCfg({ menu: false }), superAdmin, carrierAdmin, context("projects"))).toBeNull();
  });

  it("sans slug de carrier résolu → aucune entrée (jamais de lien cassé)", () => {
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), superAdmin, carrierAdmin, context("projects", ""))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), superAdmin, carrierAdmin, context("projects", null))).toBeNull();
  });

  it("niveau requis siteAdmin : admin du carrier et superAdmin, ni membre ni lambda", () => {
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), superAdmin, null, context("projects"))).toEqual(PLATFORM);
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), adminPlatform, null, context("projects"))).toEqual(PLATFORM);
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), lambda, orgMember, context("organizations"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), lambda, carrierNotAdmin, context("projects"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ menu: true }), null, null, context("projects"))).toBeNull();
  });
});

describe("resolveKanbanEntry — module `kanban` activé : la page /kanban du site, sans autre clé", () => {
  it("`\"kanban\": {}`, `true` ou des réglages, sans `auth.menu.kanban` : /kanban pour membre, contributeur, admin, superAdmin", () => {
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), lambda, orgMember, context("organizations"))).toEqual(MODULE);
    expect(resolveKanbanEntry(kanbanCfg({ module: true }), lambda, projectContributor, context("projects"))).toEqual(MODULE);
    expect(resolveKanbanEntry(kanbanCfg({ module: { boards: ["actions"] } }), lambda, carrierAdmin, context("projects"))).toEqual(MODULE);
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), superAdmin, null, context("organizations"))).toEqual(MODULE);
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), adminPlatform, null, context("projects"))).toEqual(MODULE);
  });

  it("`auth.menu.kanban: true` est redondant (SSBE), `false` masque l'entrée sans couper les routes", () => {
    expect(resolveKanbanEntry(kanbanCfg({ menu: true, module: {} }), lambda, orgMember, context("organizations"))).toEqual(MODULE);
    expect(resolveKanbanEntry(kanbanCfg({ menu: false, module: {} }), superAdmin, carrierAdmin, context("projects"))).toBeNull();
  });

  it("le lien de la plateforme n'est pas proposé quand le module est là, même à un admin", () => {
    expect(resolveKanbanEntry(kanbanCfg({ menu: true, module: {} }), superAdmin, carrierAdmin, context("projects"))).toEqual(MODULE);
  });

  it("ni membre, ni contributeur, ni admin → aucune entrée (la page le refuserait)", () => {
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), lambda, outsider, context("organizations"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), lambda, carrierNotAdmin, context("projects"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), null, null, context("projects"))).toBeNull();
    // La règle du TYPE : un membre d'organisation n'est pas contributeur d'un projet.
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), lambda, orgMember, context("projects"))).toBeNull();
  });

  it("porteur sans kanban (ni organisation ni projet) → aucune entrée, même pour un superAdmin", () => {
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), superAdmin, carrierAdmin, context("citoyens"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), superAdmin, carrierAdmin, context("events"))).toBeNull();
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), superAdmin, carrierAdmin, context(null))).toBeNull();
  });

  it("le slug du carrier ne compte pas : la page est sur le site", () => {
    expect(resolveKanbanEntry(kanbanCfg({ module: {} }), lambda, orgMember, context("organizations", null))).toEqual(MODULE);
  });
});

/** Config chat minimale — typée telle quelle (tous les champs d'AuthConfig sont optionnels). */
function rocketChatCfg(rocketChat?: boolean): RocketChatConfig {
  return { auth: { menu: { rocketChat } } };
}

describe("isRocketChatEntryVisible — ACTIF PAR DÉFAUT (contrairement au lien plateforme de kanban), admins du costum", () => {
  it("opt-in absent ou config absente → visible par défaut pour un admin", () => {
    expect(isRocketChatEntryVisible(rocketChatCfg(undefined), lambda, carrierAdmin)).toBe(true);
    expect(isRocketChatEntryVisible({}, lambda, carrierAdmin)).toBe(true);
    expect(isRocketChatEntryVisible(null, lambda, carrierAdmin)).toBe(true);
    expect(isRocketChatEntryVisible(undefined, lambda, carrierAdmin)).toBe(true);
  });

  it("false explicite → invisible même pour un superAdmin", () => {
    expect(isRocketChatEntryVisible(rocketChatCfg(false), superAdmin, carrierAdmin)).toBe(false);
  });

  it("indépendant du back-office : visible même si admin.enabled est explicitement false", () => {
    // `isRocketChatEntryVisible` type son paramètre `Pick<SiteConfig, "auth">` : un bloc `admin` ne
    // passerait pas la vérif TS. On le force ici (cast) pour prouver au RUNTIME que l'implémentation
    // ne lit bien QUE `auth.menu.rocketChat`, pas une lecture qu'un simple typage suffirait à garantir.
    const cfg = { ...rocketChatCfg(undefined), admin: { enabled: false } } as unknown as RocketChatConfig;
    expect(isRocketChatEntryVisible(cfg, lambda, carrierAdmin)).toBe(true);
  });

  it("aucun slug de carrier requis (lien générique, pas de salon par costum)", () => {
    expect(isRocketChatEntryVisible(rocketChatCfg(undefined), superAdmin, null)).toBe(true);
  });

  it("niveau requis siteAdmin : admin du carrier et superAdmin visibles, lambda non", () => {
    expect(isRocketChatEntryVisible(rocketChatCfg(undefined), lambda, carrierAdmin)).toBe(true);
    expect(isRocketChatEntryVisible(rocketChatCfg(undefined), superAdmin, null)).toBe(true);
    expect(isRocketChatEntryVisible(rocketChatCfg(undefined), adminPlatform, null)).toBe(true);
    expect(isRocketChatEntryVisible(rocketChatCfg(undefined), lambda, carrierNotAdmin)).toBe(false);
    expect(isRocketChatEntryVisible(rocketChatCfg(undefined), null, null)).toBe(false);
  });
});

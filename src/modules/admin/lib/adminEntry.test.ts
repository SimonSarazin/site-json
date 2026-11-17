import { describe, it, expect } from "vitest";
import {
  levelSatisfies,
  resolveAdminAccessLevel,
  isAdminEntryVisible,
  isKanbanEntryVisible,
  isRocketChatEntryVisible,
} from "./adminEntry";

type Config = Parameters<typeof isAdminEntryVisible>[0];
type KanbanConfig = Parameters<typeof isKanbanEntryVisible>[0];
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

const orgMember = { isAdmin: () => false, isMember: () => true };
const projectContributor = { isAdmin: () => false, isContributor: () => true };
const outsider = { isAdmin: () => false, isMember: () => false, isContributor: () => false };

describe("isKanbanEntryVisible — affichée par défaut, `auth.menu.kanban: false` la masque", () => {
  it("rien en config : visible pour un membre, un contributeur, un admin ou un superAdmin", () => {
    expect(isKanbanEntryVisible({}, lambda, orgMember, "organizations")).toBe(true);
    expect(isKanbanEntryVisible(null, lambda, projectContributor, "projects")).toBe(true);
    expect(isKanbanEntryVisible(kanbanCfg(), lambda, carrierAdmin, "projects")).toBe(true);
    expect(isKanbanEntryVisible(kanbanCfg(), superAdmin, null, "organizations")).toBe(true);
    expect(isKanbanEntryVisible(kanbanCfg(), adminPlatform, null, "projects")).toBe(true);
  });

  it("`auth.menu.kanban: false` → masquée, même pour un superAdmin ; `true` = le défaut", () => {
    expect(isKanbanEntryVisible(kanbanCfg({ menu: false }), superAdmin, carrierAdmin, "projects")).toBe(false);
    expect(isKanbanEntryVisible(kanbanCfg({ menu: true }), lambda, orgMember, "organizations")).toBe(true);
  });

  it("module coupé (`\"kanban\": false`) → masquée : `/kanban` n'est pas montée", () => {
    expect(isKanbanEntryVisible(kanbanCfg({ module: false }), superAdmin, carrierAdmin, "projects")).toBe(false);
    expect(isKanbanEntryVisible(kanbanCfg({ menu: true, module: false }), superAdmin, carrierAdmin, "projects")).toBe(false);
    // Des réglages du module ne le coupent pas.
    expect(isKanbanEntryVisible(kanbanCfg({ module: { boards: ["actions"] } }), lambda, orgMember, "organizations")).toBe(true);
  });

  it("indépendante du back-office : visible sans aucun bloc `admin` en config", () => {
    expect(isKanbanEntryVisible(kanbanCfg(), lambda, carrierAdmin, "organizations")).toBe(true);
  });

  it("ni membre, ni contributeur, ni admin → masquée (la page le refuserait)", () => {
    expect(isKanbanEntryVisible(kanbanCfg(), lambda, outsider, "organizations")).toBe(false);
    expect(isKanbanEntryVisible(kanbanCfg(), lambda, carrierNotAdmin, "projects")).toBe(false);
    expect(isKanbanEntryVisible(kanbanCfg(), null, null, "projects")).toBe(false);
    // La règle du TYPE : un membre d'organisation n'est pas contributeur d'un projet.
    expect(isKanbanEntryVisible(kanbanCfg(), lambda, orgMember, "projects")).toBe(false);
  });

  it("porteur sans kanban (ni organisation ni projet) → masquée, même pour un superAdmin", () => {
    expect(isKanbanEntryVisible(kanbanCfg(), superAdmin, carrierAdmin, "citoyens")).toBe(false);
    expect(isKanbanEntryVisible(kanbanCfg(), superAdmin, carrierAdmin, "events")).toBe(false);
    expect(isKanbanEntryVisible(kanbanCfg(), superAdmin, carrierAdmin, null)).toBe(false);
  });
});

/** Config rocketChat minimale — typée telle quelle (tous les champs d'AuthConfig sont optionnels). */
function rocketChatCfg(rocketChat?: boolean): RocketChatConfig {
  return { auth: { menu: { rocketChat } } };
}

describe("isRocketChatEntryVisible — ACTIF PAR DÉFAUT (comme kanban), admins du costum", () => {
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

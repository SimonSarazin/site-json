import type { AdminAccessLevel } from "../schema";
import type { SiteConfig } from "@/types/site-schema";
import { KANBAN_HOME_PATH } from "@/modules/kanban/lib/kanbanPaths";
import { resolveKanbanConfig } from "@/modules/kanban/schema";
import { platformKanbanUrl } from "./platformKanbanUrl";

const RANK: Record<AdminAccessLevel, number> = {
  entityAdmin: 1,
  siteAdmin: 2,
  superAdmin: 3,
};

/** Objets lib minimaux consommés par la résolution d'accès (User / entité carrier). */
interface MeLike { isSuperAdmin?: () => boolean; isAdminPlatform?: () => boolean }
interface CarrierLike { isAdmin?: () => boolean }

/**
 * Niveau d'accès admin — fonction PURE (partagée entre `useAdminAccess` et les contextes sans hook :
 * source de palette de commandes). superAdmin (plateforme) > siteAdmin (admin du carrier costum).
 * `entityAdmin` est résolu PAR-LIGNE dans les tables (pas ici).
 */
export function resolveAdminAccessLevel(me: MeLike | null | undefined, entity: CarrierLike | null | undefined): AdminAccessLevel | null {
  if (me?.isSuperAdmin?.() || me?.isAdminPlatform?.()) return "superAdmin";
  if (entity?.isAdmin?.()) return "siteAdmin";
  return null;
}

/** `level` satisfait-il `required` ? (hiérarchie RANK) */
export function levelSatisfies(level: AdminAccessLevel | null, required: AdminAccessLevel): boolean {
  return level != null && RANK[level] >= RANK[required];
}

/**
 * L'entrée « Administration » (menu avatar, palette Ctrl+K) doit-elle être visible ?
 * = admin activé en config ET l'utilisateur atteint `config.admin.access.min` (défaut siteAdmin) —
 * le MÊME gate que la page `/admin` (AdminPage) : jamais de lien vers une page qui refusera.
 */
export function isAdminEntryVisible(
  config: Pick<SiteConfig, "admin"> | null | undefined,
  me: MeLike | null | undefined,
  entity: CarrierLike | null | undefined,
): boolean {
  const admin = config?.admin;
  if (!admin || admin.enabled === false) return false;
  return levelSatisfies(resolveAdminAccessLevel(me, entity), admin.access?.min ?? "siteAdmin");
}

/** Carrier vu par l'entrée « Kanban » : admin, membre (organisation) ou contributeur (projet). */
interface CarrierMemberLike extends CarrierLike {
  isMember?: () => boolean;
  isContributor?: () => boolean;
}

/**
 * Cible de l'entrée « Kanban » du menu avatar : la page `/kanban` du module (même onglet), ou le
 * lien vers la vue actions de la plateforme (nouvel onglet).
 */
export type KanbanEntry = { kind: "module"; to: string } | { kind: "platform"; href: string };

export interface KanbanEntryContext {
  /** Slug du carrier (`entity.slug`) : sans lui, pas de lien vers la plateforme. */
  costumSlug: string | null | undefined;
  /** Type de l'élément porteur (`useCocolight().contextType`). */
  contextType: string | null | undefined;
  /** Base de la plateforme (`getServerUrl()`), pour le lien plateforme. */
  serverUrl: string;
}

/**
 * L'entrée « Kanban » du menu avatar, ou `null` si elle n'a pas lieu d'être. INDÉPENDANTE de
 * `admin.enabled`/`access.min` (le back-office peut rester désactivé). `"auth": { "menu":
 * { "kanban": false } }` la masque dans tous les cas. Sinon, deux situations, décidées par
 * `resolveKanbanConfig` (la seule lecture de `config.kanban`) :
 *
 * - **Module `kanban` activé** sur le site : l'entrée mène à `/kanban`, dans le même onglet, SANS
 *   autre clé à déclarer (`auth.menu.kanban: true` est alors redondant). Elle est montrée à qui le
 *   serveur ouvre le tableau : admins du porteur (superAdmin compris), membres d'une organisation,
 *   contributeurs d'un projet (RFC kanban, Q5). Seuls une organisation et un projet ont un kanban :
 *   ailleurs, rien.
 * - **Sans le module** : OPT-IN `auth.menu.kanban: true` → lien vers la vue actions de la plateforme
 *   (`<serverUrl>/#@<costumSlug>.view.actions`, nouvel onglet), réservé aux admins du costum, et
 *   jamais sans slug de carrier résolu (pas de lien cassé). C'est le cas de `tiers-lieux` et de la
 *   fédération des CAE, qui n'ont pas demandé le module.
 *
 * Le serveur reste juge : un membre que la page refuserait (lien en attente de validation) y lit
 * « Réservé aux membres ».
 */
export function resolveKanbanEntry(
  config: Pick<SiteConfig, "auth" | "kanban"> | null | undefined,
  me: MeLike | null | undefined,
  entity: CarrierMemberLike | null | undefined,
  { costumSlug, contextType, serverUrl }: KanbanEntryContext,
): KanbanEntry | null {
  const menu = config?.auth?.menu?.kanban;
  if (menu === false) return null;
  const isAdmin = levelSatisfies(resolveAdminAccessLevel(me, entity), "siteAdmin");
  if (resolveKanbanConfig(config?.kanban) !== null) {
    if (contextType !== "organizations" && contextType !== "projects") return null;
    const linked = contextType === "organizations" ? entity?.isMember?.() === true : entity?.isContributor?.() === true;
    return isAdmin || linked ? { kind: "module", to: KANBAN_HOME_PATH } : null;
  }
  if (menu !== true || !costumSlug || !isAdmin) return null;
  return { kind: "platform", href: platformKanbanUrl(serverUrl, costumSlug) };
}

/**
 * L'entrée « Chat » du menu avatar (lien externe, nouvel onglet, vers le chat de la plateforme)
 * doit-elle être visible ? ACTIF PAR DÉFAUT — contrairement au lien plateforme de `kanban`,
 * `config.auth.menu.rocketChat` n'a besoin d'AUCUNE clé pour être visible ; seul un `false`
 * explicite le désactive sur un site.
 * INDÉPENDANT de `admin.enabled`/`access.min` (le back-office peut rester désactivé), réservé aux
 * admins du costum (siteAdmin, superAdmin compris) — pas de slug de carrier requis (lien générique).
 */
export function isRocketChatEntryVisible(
  config: Pick<SiteConfig, "auth"> | null | undefined,
  me: MeLike | null | undefined,
  entity: CarrierLike | null | undefined,
): boolean {
  if (config?.auth?.menu?.rocketChat === false) return false;
  return levelSatisfies(resolveAdminAccessLevel(me, entity), "siteAdmin");
}

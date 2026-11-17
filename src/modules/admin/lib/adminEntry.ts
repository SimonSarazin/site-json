import type { AdminAccessLevel } from "../schema";
import type { SiteConfig } from "@/types/site-schema";
import { resolveKanbanConfig } from "@/modules/kanban/schema";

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
 * L'entrée « Kanban » du menu avatar (vers la page `/kanban` du site, même onglet) doit-elle être
 * visible ? Elle l'est PAR DÉFAUT, sans rien déclarer en config, INDÉPENDAMMENT de
 * `admin.enabled`/`access.min` :
 *
 * - `"auth": { "menu": { "kanban": false } }` la masque ; `"kanban": false` (module coupé) aussi,
 *   puisque `/kanban` n'est alors pas montée ;
 * - seuls une organisation et un projet ont un kanban : sur un autre porteur, rien ;
 * - elle est montrée à qui le serveur ouvre le tableau : admins du porteur (superAdmin compris),
 *   membres d'une organisation, contributeurs d'un projet (RFC kanban, Q5).
 *
 * Le serveur reste juge : un membre que la page refuserait (lien en attente de validation) y lit
 * « Réservé aux membres ».
 */
export function isKanbanEntryVisible(
  config: Pick<SiteConfig, "auth" | "kanban"> | null | undefined,
  me: MeLike | null | undefined,
  entity: CarrierMemberLike | null | undefined,
  contextType: string | null | undefined,
): boolean {
  if (config?.auth?.menu?.kanban === false || resolveKanbanConfig(config?.kanban) === null) return false;
  if (contextType !== "organizations" && contextType !== "projects") return false;
  if (levelSatisfies(resolveAdminAccessLevel(me, entity), "siteAdmin")) return true;
  return contextType === "organizations" ? entity?.isMember?.() === true : entity?.isContributor?.() === true;
}

/**
 * L'entrée « Chat » du menu avatar (lien externe, nouvel onglet, vers le chat de la plateforme)
 * doit-elle être visible ? ACTIF PAR DÉFAUT, comme `kanban` : `config.auth.menu.rocketChat` n'a
 * besoin d'AUCUNE clé pour être visible ; seul un `false` explicite le désactive sur un site.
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

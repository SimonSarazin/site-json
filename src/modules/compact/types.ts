/**
 * Réponses des endpoints compact (`/costum/compact/dashboard`,
 * `/costum/compact/actions`), mises en forme côté backend par
 * `CompactPayload` (costum) : ids en chaînes, dates ISO 8601.
 */

export interface CompactPerson {
  id: string;
  name: string;
  image: string | null;
  username: string | null;
}

export interface CompactRole {
  name: string;
  count: number;
  memberIds: string[];
}

export interface CompactProject {
  id: string;
  /** `projects`, ou `organizations` pour l'organisation porteuse. */
  type: string;
  name: string;
  slug: string;
  image: string | null;
  /** % d'actions terminées. */
  progression: number;
  /** `properties.avancement` du projet. */
  avancement: string | null;
  lastActionDate: string | null;
  financed: number;
  toPay: number;
  contributorsCount: number;
  activeUserIds: string[];
  isAdmin: boolean;
  isFavorite: boolean;
}

export interface CompactAction {
  id: string;
  name: string;
  status: string;
  parentId: string;
  parentType: string;
  parentName: string | null;
  startDate: string | null;
  endDate: string | null;
  created: string | null;
  importance: string | null;
  tags: string[];
  milestoneId: string | null;
  credits: number;
  paid: number;
  paymentStatus: string | null;
  timeSpentMinutes: number;
  contributorIds: string[];
}

export interface CompactDashboardData {
  context: { id: string; type: string; name: string; slug: string };
  /** Utilisateur connecté ; `credits` = son portefeuille dans le contexte. */
  me: { id: string; credits: number };
  community: {
    members: CompactPerson[];
    /** Contributeurs d'au moins une action sur la période. */
    activeUsers: CompactPerson[];
    roles: CompactRole[];
  };
  /** Projets actifs sur la période, favoris et organisation porteuse inclus. */
  projects: CompactProject[];
  /** Nombre total de projets du contexte, actifs ou non. */
  projectsTotal: number;
  projectStates: { state: string; count: number }[];
  favoriteProjectIds: string[];
  actions: CompactAction[];
  rangeDays: number;
}

/** Ce qui restreint la liste d'actions : rien, un projet ou une personne. */
export type CompactFocus =
  | { kind: "all" }
  | { kind: "project"; id: string }
  | { kind: "person"; id: string };

export type CompactActionFilter = "all" | "todo" | "done";

// ── En-tête : pastilles et rendez-vous (endpoints legacy co2/action/*) ──────

/** Promesse de financement à verser (getmypromises). */
export interface CompactPromise {
  answerId: string;
  projectId: string;
  projectName: string;
  financerName: string;
  poste: string;
  engaged: number;
  paid: number;
  remaining: number;
}

/** Action terminée restant à payer (getmypayables). */
export interface CompactPayable {
  actionId: string;
  actionName: string;
  projectName: string;
  doneAtFormatted: string;
  credits: number;
  paid: number;
  remaining: number;
}

/** Tâche en attente de test (gettotestactions). Dates en secondes. */
export interface CompactToTest {
  actionId: string;
  name: string;
  projectName: string;
  minutes: number;
  declaredBy: string;
  waitingSince: number;
}

/** Temps passé par projet sur la journée (gettodaytimespent). */
export interface CompactDayProject {
  projectId: string;
  projectName: string;
  minutes: number;
  actionsCount: number;
}

/** Rendez-vous à venir (getrv), date lue dans `startDateFormatted`. */
export interface CompactRendezVous {
  id: string;
  name: string;
  start: Date;
  startLabel: string;
}

export interface CompactHeaderData {
  promises: { totalRemaining: number; items: CompactPromise[] } | null;
  payables: { totalRemaining: number; days: number; items: CompactPayable[] } | null;
  toTest: { count: number; days: number; items: CompactToTest[] } | null;
  today: { totalMinutes: number; actionsCount: number; subtasksCount: number; projects: CompactDayProject[] } | null;
  rendezVous: CompactRendezVous[] | null;
  /** Message d'erreur par pastille dont la requête a échoué. */
  errors: Partial<Record<CompactHeaderWidget, string>>;
}

export type CompactHeaderWidget = "promises" | "payables" | "toTest" | "today" | "rendezVous";

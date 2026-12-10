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
  /** Images en vedette (showCase), pour le carrousel Showcase. */
  showcase: { image: string; name: string }[];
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
  /** Nombre de sous-tâches ; absent : inconnu. */
  subtaskCount?: number;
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

/**
 * Pile de filtres qui restreint le tableau de bord, comme le fil d'Ariane du
 * legacy : un projet (et l'un de ses jalons) et/ou une personne. Tout à null :
 * rien n'est sélectionné.
 */
export interface CompactFocus {
  projectId: string | null;
  /** N'a de sens qu'avec un projet. */
  milestoneId: string | null;
  personId: string | null;
}

export type CompactMilestoneStatus = "done" | "totest" | "tracking" | "next" | "discuter" | "todo";

/** Jalon non clos d'un projet (`/costum/compact/milestones`). */
export interface CompactMilestone {
  id: string;
  name: string;
  status: string | null;
  startDate: string | null;
  endDate: string | null;
  counts: Record<CompactMilestoneStatus | "total", number>;
}

export type CompactActionFilter = "all" | "todo" | "done";

/**
 * Modale d'action ou de jalon ouverte sur le tableau de bord. À la création : jalon et personne
 * filtrés au moment du clic.
 */
export type CompactModal =
  // `dock` : éditeur à droite de la fenêtre qui l'ouvre — une liste (« À payer »), « Ma
  // journée », le calendrier de l'équipe ou les actions d'un jalon dans « Coûts et
  // financement » — au lieu de par-dessus (cf. lib/dockedDialogs).
  // `view: "progress"` : la vue « Avancement de la tâche » plutôt que la fiche complète.
  | {
      kind: "editAction";
      projectId: string;
      actionId: string;
      dock?: "list" | "day" | "calendar" | "finance";
      view?: "progress";
    }
  // Création depuis une plage tracée sur un calendrier : dates proposées (secondes), temps
  // passé (minutes, plage écoulée de « Ma journée »), et la fenêtre s'ouvre à droite de ce
  // calendrier, comme l'édition d'un de ses créneaux.
  | {
      kind: "createAction";
      projectId: string;
      milestoneId: string | null;
      personId: string | null;
      startAt?: number;
      endAt?: number;
      timeSpent?: number;
      /** Statut proposé : « À tester », « En cours » ou « Next » selon la plage. */
      status?: "totest" | "tracking" | "next";
      dock?: "day" | "calendar";
    }
  // Action personnelle (son parent : soi) : la fiche d'action la charge par son projet, qu'elle
  // n'a pas ; une fiche dédiée l'édite par les mêmes routes que MyTime.
  | { kind: "personalAction"; actionId: string; dock?: "list" | "day" | "calendar" | "finance" }
  | { kind: "editMilestone"; projectId: string; milestoneId: string }
  | { kind: "createMilestone"; projectId: string }
  | { kind: "batchActions"; projectId: string; milestoneId: string; milestoneName: string };

// ── En-tête : pastilles et rendez-vous (endpoints legacy co2/action/*) ──────

/** Promesse de financement à verser (getmypromises). */
/** Où écrire un versement sur une promesse : sa ligne dans la réponse AAP (payFinancer). */
export interface FinancerTarget {
  answerId: string;
  depenseKey: string;
  finkey: string;
  finIndex: number | null;
}

export interface CompactPromise {
  answerId: string;
  /** Qui s'est engagé : soi, ou une organisation administrée. */
  financerId: string;
  target: FinancerTarget;
  projectId: string;
  projectName: string;
  financerName: string;
  poste: string;
  engaged: number;
  paid: number;
  /** Versements enregistrés, en attente de validation. */
  pending: number;
  remaining: number;
}

/** Action terminée restant à payer (getmypayables). */
export interface CompactPayable {
  actionId: string;
  actionName: string;
  projectId: string;
  projectName: string;
  /** "" : action hors jalon. */
  milestoneId: string;
  milestoneName: string;
  /** Fin de l'action (timestamp, secondes) ; formatée dans le fuseau du navigateur. */
  doneAt: number | null;
  credits: number;
  paid: number;
  pending: number;
  remaining: number;
  /** Ce qui est dû / déjà payé à chaque contributeur. */
  contributors: { id: string; name: string; due: number; paid: number }[];
}

/** Tâche en attente de test (gettotestactions). Dates en secondes. */
export interface CompactToTest {
  actionId: string;
  name: string;
  projectId: string;
  /** Type du parent (`projectType`) : projet ou organisation. */
  parentType: string;
  projectName: string;
  milestoneName: string;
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

/** Rendez-vous à venir (getrv) ; `start` est l'instant réel, à formater dans le fuseau du navigateur. */
export interface CompactRendezVous {
  id: string;
  name: string;
  start: Date;
}

export interface CompactHeaderData {
  promises: { totalRemaining: number; totalEngaged: number; totalPaid: number; items: CompactPromise[] } | null;
  payables: { totalRemaining: number; totalCredits: number; totalPaid: number; count: number; days: number; items: CompactPayable[] } | null;
  toTest: { count: number; days: number; items: CompactToTest[] } | null;
  today: { totalMinutes: number; actionsCount: number; subtasksCount: number; projects: CompactDayProject[] } | null;
  rendezVous: CompactRendezVous[] | null;
  /** Message d'erreur par pastille dont la requête a échoué. */
  errors: Partial<Record<CompactHeaderWidget, string>>;
}

export type CompactHeaderWidget = "promises" | "payables" | "toTest" | "today" | "rendezVous";

/** Ligne du panneau « Heures d'activité » : une personne (projet sélectionné) ou un projet (personne sélectionnée). */
export interface CompactHoursRow {
  id: string;
  name: string;
  image: string | null;
  totalHours: number;
  actionsCount: number;
}

// ── Actualités (`/costum/compact/news`) ─────────────────────────────────────

export interface CompactNewsAction {
  id: string;
  name: string;
  status: CompactMilestoneStatus;
  parentId: string;
  parentName: string | null;
  creator: { id: string; name: string; image: string | null } | null;
  contributorsCount: number;
  lastActivity: string | null;
}

export interface CompactNewsPayment {
  id: string;
  amount: number;
  from: string;
  to: string;
  confirmation: string;
  actionName: string;
  parentId: string;
  parentName: string | null;
  date: string | null;
}

export interface CompactNewsFunding {
  id: string;
  amount: number;
  financerName: string;
  poste: string;
  projectId: string;
  projectName: string | null;
  date: string | null;
}

export interface CompactNewsData {
  rangeDays: number;
  actions: CompactNewsAction[];
  payments: CompactNewsPayment[];
  fundings: CompactNewsFunding[];
}

/** Paiement reçu pour une contribution (getmypayments). */
export interface CompactMyPayment {
  actionId: string;
  actionName: string;
  financerName: string;
  amount: number;
  type: string;
  /** Référence du log de paiement : sans elle, pas de validation possible (comme le legacy). */
  invoiceId: string;
  /** « dd/mm/YYYY » : le backend formate l'heure dans SON fuseau, on ne garde que le jour. */
  day: string;
  pending: boolean;
}

export interface CompactMyPayments {
  count: number;
  total: number;
  totalPending: number;
  totalConfirmed: number;
  payments: CompactMyPayment[];
}

/** Une journée de travail (gettodaytimespent sur un jour donné). Timestamps en secondes. */
export interface CompactDay {
  totalMinutes: number;
  actionsCount: number;
  subtasksCount: number;
  projects: { projectId: string; projectName: string; projectImage: string | null; minutes: number }[];
  actions: {
    actionId: string;
    name: string;
    projectId: string;
    projectName: string;
    milestoneId: string;
    milestoneName: string;
    minutes: number;
    doneAt: number | null;
    subtasks: { label: string; minutes: number; checkedAt: number | null }[];
  }[];
  rendezvous: { actionId: string; name: string; projectName: string; milestoneName: string; startAt: number | null; isDone: boolean }[];
}

/** Créneau de la grille horaire (getdayslots). Timestamps en secondes. */
export interface CompactSlot {
  actionId: string;
  /** "" : le créneau est celui de l'action elle-même. */
  taskId: string;
  kind: "action" | "task";
  name: string;
  actionName: string;
  /** Parent de l'action (getdayslots `projectId`) : de quoi l'ouvrir ; seule une action de projet s'ouvre. */
  projectId: string;
  parentType: string;
  projectName: string;
  milestoneName: string;
  startAt: number;
  endAt: number;
  status: string;
  isDone: boolean;
  /** Action dont la durée se calcule depuis ses sous-tâches : déplaçable, pas redimensionnable. */
  hasTasks: boolean;
}

/** Action d'une file de « Ma journée » : en cours (tracking) ou à venir (next). */
export interface CompactQueueAction {
  actionId: string;
  name: string;
  parentId: string;
  parentType: string;
  parentName: string;
  milestoneName: string;
  minutes: number;
  subtasksTotal: number;
  subtasksDone: number;
}

/** Action, ou sous-tâche (`taskId`), glissée vers la grille horaire de « Ma journée » (files ou « Ajouter à ma journée »). */
export interface CompactDropItem {
  actionId: string;
  taskId?: string;
  name: string;
  parentName: string;
  /** Couleur du bloc posé : `tracking` (En cours) ou `todo` (Next). */
  status: string;
  /**
   * `queue` (files En cours / Next) : un quart d'heure. `picker` (« Ajouter à
   * ma journée ») : la durée de l'élément. Dans les deux cas, une action ne
   * reçoit que des dates, une sous-tâche le temps du créneau, et se coche sur
   * une heure passée (cf. `dropRequest`).
   */
  kind: "queue" | "picker";
  /** Durée du bloc posé, en minutes (défaut : un quart d'heure). */
  minutes?: number;
  /** Parent de l'action (`citoyens` : action personnelle, écrite dans le contexte personnel). */
  parentType?: string;
  /** Sous-tâche déjà cochée : la reposer ne la redéclare pas. */
  checked?: boolean;
}

/** Sous-tâche proposée par « Ajouter à ma journée ». */
export interface CompactPickerTask {
  taskId: string;
  name: string;
  checked: boolean;
  minutes: number;
}

/** Action ouverte de l'utilisateur, proposée par « Ajouter à ma journée ». */
export interface CompactPickerAction {
  actionId: string;
  name: string;
  parentId: string;
  parentName: string;
  milestoneName: string;
  minutes: number;
  tasks: CompactPickerTask[];
}

/** Un versement d'un financeur sur un jalon. */
export interface CompactFinanceLog {
  amount: number;
  /** ISO 8601, ou null sans date. */
  date: string | null;
  validated: boolean;
}

export interface CompactFinancer {
  id: string;
  name: string;
  engaged: number;
  paid: number;
  remaining: number;
  logs: CompactFinanceLog[];
  /** L'utilisateur connecté peut enregistrer un versement (droit calculé serveur). */
  canPay: boolean;
  /** Cible de la promesse dans la réponse AAP, pour enregistrer un versement. */
  target: FinancerTarget;
}

/** Un jalon budgétisé (non clôturé) : budget, promis, reçu, dépensé. */
export interface CompactFinanceMilestone {
  id: string;
  name: string;
  target: number;
  raised: number;
  paid: number;
  spent: number;
  reached: boolean;
  financers: CompactFinancer[];
  /** Réponse AAP du jalon ; vide : on ne peut pas y promettre. */
  answerId: string;
}

/** Modal « Coût & financement » d'un projet (co2/project/getprojectfinance). */
export interface CompactFinance {
  name: string;
  /** Promis (totalFinancement), sur le budget (totalDepense). */
  financed: number;
  budget: number;
  /** Versements validés (totalPaid) et paiements d'actions (totalSpent). */
  received: number;
  spent: number;
  milestones: CompactFinanceMilestone[];
  /** Jalons clôturés, masqués mais comptés dans les montants du projet. */
  closedCount: number;
  /** Une réponse AAP est rattachée : dépenses et promesses possibles. */
  financeActive: boolean;
  /** Sous quels noms l'utilisateur connecté peut promettre : lui-même, ses organisations. */
  identities: { id: string; name: string }[];
}

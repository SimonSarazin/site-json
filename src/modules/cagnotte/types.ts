/**
 * Types canoniques du module cagnotte.
 *
 * Source unique de vérité pour les structures dérivées de `useFundingEnvelope` et
 * consommées par tous les composants/hooks/parts du module. Avant cette
 * centralisation, des variantes proches (`Milestone`, `FundingMilestone`,
 * `ProjectMilestone`, `ProjectOcecoMilestone`) cohabitaient dans 4-5 fichiers,
 * créant des incompatibilités d'imports à chaque refactor.
 *
 * Les types `Funding*` sont les versions **enrichies** (incluent `description`,
 * `transactions`, `paymentMethods`, etc.). Si un composant n'a besoin que d'un
 * sous-ensemble, il peut typer ses props avec `Pick<FundingMilestone, "id" | "title">`
 * plutôt que de redéclarer une interface locale.
 */

import type { Action, ActionStatus } from "@communecter/cocolight-api-client";

/**
 * Sous-ensemble explicite des statuts SDK (`ActionStatus` = 8 valeurs) que le form
 * de cagnotte expose à l'utilisateur. Les autres statuts (`closed`, `disabled`,
 * `tracking`, `discuter`, `next`, `totest`) sont produits côté SDK par les méthodes
 * dédiées (`action.cancel()`, `action.archive()`, `action.updateStatus(...)`) et
 * ne transitent pas par les composants form.
 *
 * Utiliser `Extract<ActionStatus, ...>` plutôt qu'une union locale `"todo" | "done"` :
 *  - Source de vérité = SDK ; si une de ces 2 valeurs disparaissait du SDK, TS le détecte.
 *  - Lien explicite documenté avec le type SDK.
 */
export type FundingActionStatus = Extract<ActionStatus, "todo" | "done">;

/**
 * Statuts proposés par la modale d'action. `totest`, `next` et `discuter` sont stockés en
 * `todo` + tag, `tracking` en `todo` + `tracking: true` (cf. `readVisibleStatus`).
 */
export const ACTION_VISIBLE_STATUSES = [
  "todo",
  "totest",
  "tracking",
  "next",
  "discuter",
  "done",
] as const satisfies readonly ActionStatus[];

export type ActionVisibleStatus = (typeof ACTION_VISIBLE_STATUSES)[number];

/** Partage du temps passé : divisé entre les contributeurs (`split`) ou vécu par chacun (`each`). */
export type ActionTimeSharing = "split" | "each";

/** Tags libres d'une action, au plus (comme la fiche compact legacy). */
export const ACTION_MAX_TAGS = 30;

/** Priorités d'une action, de la plus basse à la plus haute. */
export const ACTION_IMPORTANCES = ["low", "medium", "urgent"] as const;

/**
 * Champs facultatifs de la modale d'action, choisis par l'hôte — même vocabulaire que la config
 * (`actionEditor.fields` de compact, `cagnotteModuleConfig.actionFields` de l'AAC et de la
 * cagnotte). Le titre et la récompense sont toujours affichés.
 */
export const ACTION_EDITOR_FIELDS = [
  "milestone",
  "dates",
  "status",
  "importance",
  "tags",
  "contributors",
  "max",
  "timeSpent",
  "subtasks",
  "candidatures",
  "captures",
  "comments",
] as const;

export type ActionEditorField = (typeof ACTION_EDITOR_FIELDS)[number];

/** Champs d'un hôte sans configuration (AAC, sections cagnotte). */
export const DEFAULT_ACTION_FIELDS: readonly ActionEditorField[] = ["contributors", "tags", "dates", "status"];

/** Champs activés d'une modale d'action (cf. `featuresFromFields`). */
export interface ActionDialogFeatures {
  /** Sélecteur de jalon, « Aucun » compris, au lieu du jalon fixé par l'hôte. */
  milestone?: boolean;
  /** Dates avec heure (ISO) ; renvoyées quand le statut change, `set_status` pouvant les effacer. */
  dates?: boolean;
  /** Les six statuts visibles. */
  status?: boolean;
  importance?: boolean;
  /** Tags libres ; les tags d'état (`totest`, `next`, `discuter`) restent au sélecteur de statut. */
  tags?: boolean;
  /** Assignation de contributeurs : à la création, puis à l'auteur et aux admins (`set_contributors`). */
  contributors?: boolean;
  /** Nombre maximum de contributeurs. */
  max?: boolean;
  /** Temps passé en minutes et partage du temps. */
  timeSpent?: boolean;
  subtasks?: boolean;
  candidatures?: boolean;
  /** Images rattachées à l'action (collées, déposées ou choisies), en édition. */
  captures?: boolean;
  /** Fil de commentaires de l'action (module comment), en édition. */
  comments?: boolean;
}

/** Les blocs d'une liste de champs de config, activés. */
export function featuresFromFields(fields: readonly ActionEditorField[]): ActionDialogFeatures {
  return Object.fromEntries(fields.map((field) => [field, true]));
}

/** Champs par défaut, activés. */
export const DEFAULT_ACTION_FEATURES: ActionDialogFeatures = featuresFromFields(DEFAULT_ACTION_FIELDS);

/** Jalon proposé par un sélecteur de modale d'action. */
export interface ActionMilestoneOption {
  milestoneId: string;
  name: string;
  description?: string;
  status?: FundingMilestoneStatus;
}

/**
 * Statut de paiement d'AFFICHAGE — le vocabulaire de l'UI, pas celui du document. À ne pas
 * confondre avec `financer.payment.status` (`unpaid | partial | payed`, sic) : la traduction
 * se fait dans `toDisplayPaymentStatus`, et nulle part ailleurs.
 */
export type FundingPaymentStatus = "pending" | "paid" | "partial" | "failed" | "refunded";
export type FundingMilestoneStatus = "open" | "done" | "close";

export type FundingContributor = {
  id: string;
  name: string;
  avatar?: string;
};

export type FundingTransaction = {
  id: string;
  financerName: string;
  financerId?: string;
  financerType?: string;
  financerAvatar?: string;
  amount: number;
  date: number;
  paymentStatus: FundingPaymentStatus;
  transactionId: string;
  fundingType?: string;
  fundingIndex?: number;
  /**
   * Clé stable de la ligne côté serveur : un versement se cible par elle, jamais par
   * `fundingIndex`, qu'une insertion concurrente décale. Absente des lignes antérieures.
   */
  finkey?: string;
  /** Clé de la dépense porteuse (≠ `depenseIndex`, cf. `lib/depenseKey.ts`). */
  depenseKey?: string;
  /** Montant encaissé ET validé (cf. `lib/financerPayment.ts`). */
  paidAmount?: number;
  /** Montant versé, en attente de validation du porteur. */
  pendingAmount?: number;
  /** Bloc `payment` brut de la ligne serveur — à lire via `readFinancerPaymentState`. */
  payment?: unknown;
};

export type FundingAction = {
  id: string;
  name: string;
  credits: number;
  status: FundingActionStatus;
  sourceIndex?: number;
  date_start?: number;
  date_end?: number;
  /**
   * Date de création telle que le backend l'envoie — timestamp ou chaîne selon
   * l'ancienneté du document. Lue par la colonne « date » de la liste d'actions
   * AAC ; elle n'était pas déclarée, et seul un `any` la laissait passer.
   */
  created?: string | number;
  tags: string[];
  contributors: FundingContributor[];
  authorId?: string;
  /** Maximum de contributeurs ; `null` sans limite. */
  max?: number | null;
  entity?: Action;
};

export type FundingMilestone = {
  id: string;
  title: string;
  description: string;
  status: FundingMilestoneStatus;
  date_start?: number;
  date_end?: number;
  targetAmount: number;
  transactions: FundingTransaction[];
  actions: FundingAction[];
  projectMilestoneIndex?: number;
  answerDepenseIndex?: number;
};

export type FundingPaymentMethods = {
  /** Moyens configurés pour l'entité, tels qu'annoncés par `getEnvelopeData`. */
  stripe?: boolean;
  helloasso?: boolean;
  /** Le backend facture et enregistre les paiements : requis pour le paiement en ligne. */
  serverSettlement?: boolean;
  stripePublicKey?: string;
  helloassoPublicKey?: string;
  helloAssoPublicKey?: string;
  helloassoClientId?: string;
  helloAssoClientId?: string;
  [key: string]: string | boolean | undefined;
};

export type FundingProject = {
  id: string;
  slug?: string;
  answerId?: string;
  name: string;
  description: string;
  tags: string[];
  totalCouts: number;
  totalFinancement: number;
  userFinancement: number;
  milestones: FundingMilestone[];
  paymentMethods?: FundingPaymentMethods;
};

export type FundingEnvelopeNormalizedData = {
  projects: FundingProject[];
  selectedProject: FundingProject | null;
  paymentMethods: FundingPaymentMethods | null;
  milestones: FundingMilestone[];
  contributors: FundingContributor[];
  funders: Array<{ id: string; name: string; amount: number; avatar?: string }>;
  finance: {
    totalCost: number;
    totalFunding: number;
    userFunding: number;
    remaining: number;
    totalSpent: number;
  };
  rawEnvelope: unknown;
};

/** Action ouverte en édition par la section `actions` ; `actionEntityId` : id MongoDB résolu sur l'enveloppe. */
export type EditActionContext = {
  milestoneId: string;
  action: FundingAction;
  actionEntityId: string;
};

/**
 * Action telle qu'une modale d'édition la reçoit — baseline du diff
 * (`calculateActionDiff`). Les champs facultatifs ne sont renseignés que par les
 * hôtes qui lisent l'action complète (`actionEntityToEditingContext`).
 */
export interface EditingActionContext {
  /** Jalon de l'action, `""` si elle n'en a pas. */
  milestoneId: string;
  /** ID MongoDB de l'action (envoyé à la mutation `useEditAction`). */
  actionEntityId: string;
  action: {
    name: string;
    credits: number;
    status: ActionVisibleStatus;
    tags: string[];
    contributors: Array<{ id: string; name?: string }>;
    date_start?: number;
    date_end?: number;
    importance?: string;
    max?: number | null;
    timeSpent?: number;
    timeSharing?: ActionTimeSharing;
    authorId?: string;
    /** Date de création (ms). */
    createdAt?: number;
  };
}

export type PendingDeleteActionContext = {
  milestoneId: string;
  action: FundingAction;
};

export type CagnotteType = "standard" | "aac" ;
export const DEFAULT_CAGNOTTE_TYPE: CagnotteType = "standard";
export type CagnotteTypeConfig = {
  selectorType: "proposition" | "project",
  financerTags: string[],
  defaultPredefinedAmounts: number[],
  context: string,
  showInfoText: boolean,
  allowPersonToFinance: boolean,
  allowContributionWithoutPaiement: boolean,
};

export const CAGNOTTE_TYPE_CONFIGS: Record<CagnotteType, CagnotteTypeConfig> = {
  standard: {
    selectorType: "project",
    financerTags: [],
    defaultPredefinedAmounts: [10, 20, 30, 50],
    context: '',
    showInfoText: true,
    allowPersonToFinance: true,
    allowContributionWithoutPaiement: true,
  },
  aac: {
    selectorType: "proposition",
    financerTags: ["financeur"],
    defaultPredefinedAmounts: [10, 20, 30, 50],
    context: '',
    showInfoText: false,
    allowPersonToFinance: true,
    allowContributionWithoutPaiement: true,
  }
};

// Représente un projet ou une proposition
export interface CagnotteResource {
  fromType: "project" | "proposition";
  id: string;
  name: string;
  image?: string;
  answerId?: string;
  projectId?: string;
  resourceTotalAmount: number;
  resourceFinancedAmount: number;
  items: CagnotteFundableItem[];
}

// Représente un Milestone ou une dépense
export interface CagnotteFundableItem {
  fromType: "milestone" | "depense";
  itemId: string;
  milestoneId: string;
  depenseIndex: number;
  /**
   * Clé du sous-document dépense, lue à la source par `buildResourceFromAnswer`. ≠ `depenseIndex`,
   * une POSITION : les deux ne coïncident que si `depense` est un vrai tableau.
   */
  depenseKey?: string;
  name: string;
  description?: string;
  price: number;
  status: string;
  actions: FundingAction[];
  funding: FundingTransaction[];
  currentFunding: number;
  unpaidFunding: number;
  userPledge: number;
  allFunding: Array<FundingTransaction & { method?: string; metadata?: unknown }>;
}

export interface DepenseFunding {
  itemId?: string;
  depenseIndex: number;
  amount: number;
  name?: string;
  price?: number;
  /**
   * Jalon de la dépense, à renseigner dès qu'il est connu : le serveur résout alors la clé
   * lui-même, au lieu de retomber sur la position (cf. `utils/depenseKey.ts`).
   */
  milestoneId?: string;
  /** Clé du sous-document dépense, quand elle est connue et qu'il n'y a pas de jalon. */
  depenseKey?: string;
}

export interface Pledge {
  id: string,
  financerId: string;
  resourceId?: string,
  resourceName: string,
  depenseIndex: number,
  depenseName: string,
  fundingIndex?: number,
  financerName?: string,
  fundingAmount: number,
  userPledge: number,
  userfundingPledge:  FundingTransaction[];
  /** Ciblage de la ligne : `finkey` fait foi, `fundingIndex` ne sert qu'aux lignes antérieures. */
  finkey?: string,
  /** Clé de la dépense porteuse, attendue par le serveur (≠ `depenseIndex`). */
  depenseKey?: string,
  /**
   * Reste dû : `fundingAmount` moins ce qui est déjà validé. Sans lui, « payer ma promesse »
   * surfacture une promesse partiellement réglée.
   */
  remainingAmount?: number,
  /** La ligne peut être retirée : finkey présente, aucun argent ni cofinancement (`isRetractablePledgeLine`). */
  retractable?: boolean,
  /** Paiement en cours (réservation d'un autre onglet, facture ouverte) : ni paiement ni retrait pour l'instant. */
  paymentInProgress?: boolean,
}

export interface Objective {
  target: number;
  label: string;
  description: string;
  icon: React.ElementType;
}

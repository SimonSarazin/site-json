/** Écrans de MyTime (barre du bas, plus Stats et la fiche projet). */
export type MyTimeTab = "track" | "projects" | "context" | "scrum" | "history" | "stats";

/** Organisation dont l'utilisateur est membre : un « contexte » de la maquette. */
export interface MyTimeOrg {
  id: string;
  name: string;
  image: string | null;
}

/** Projet proposé au sélecteur : projet d'une organisation, ou l'organisation elle-même. */
export interface MyTimeProject {
  id: string;
  /** `projects`, ou `organizations` pour une organisation porteuse d'actions. */
  type: string;
  name: string;
  image: string | null;
}

/** Sous-tâche d'une action ouverte (getmyinprogressactions `tasks`). */
export interface MyTimeTask {
  taskId: string;
  name: string;
  checked: boolean;
  minutes: number;
}

/** Action ouverte où l'utilisateur travaille (contributeur, auteur ou créateur). */
export interface MyTimeAction {
  actionId: string;
  name: string;
  parentId: string;
  parentType: string;
  parentName: string;
  milestoneId: string;
  milestoneName: string;
  /** Temps déclaré, en minutes. */
  minutes: number;
  tasks: MyTimeTask[];
}

/** Jalon non clos d'un projet (compact/milestones). */
export interface MyTimeMilestone {
  id: string;
  name: string;
}

/** Heures validées de l'utilisateur sur un projet (get-done-hours-by-user). */
export interface MyTimeProjectHours {
  id: string;
  name: string;
  image: string | null;
  totalHours: number;
  actionsCount: number;
}

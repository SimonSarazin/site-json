/**
 * Contexte de MyTime : sa forme, le contexte et son hook de lecture. Le provider est dans
 * `MyTimeProvider.tsx` — un fichier qui n'exporte que des composants, pour le Fast Refresh.
 */
import { createContext, useContext } from "react";
import type { CompactSlot } from "@/modules/compact/types";
import type { MyTimeMilestone, MyTimeOrg, MyTimeProject, MyTimeSlotTarget, MyTimeTab } from "../types";

export interface MyTimeContextValue {
  orgs: MyTimeOrg[];
  orgsLoading: boolean;
  org: MyTimeOrg | null;
  /** Organisation fixée par le site qui porte la section (celle du site, ou la parente de son projet). */
  orgLocked: boolean;
  /** Projet fixé par le site qui porte la section : ni autre projet ni « Sans projet ». */
  projectLocked: boolean;
  setOrgId: (id: string | null) => void;
  /** Projets de l'organisation choisie ; aucun sous « Tous les contextes ». */
  projects: MyTimeProject[];
  projectsLoading: boolean;
  /** Projet choisi ; null : toutes les actions sans organisation, celles de l'organisation hors projet sinon. */
  project: MyTimeProject | null;
  setProjectId: (id: string | null) => void;
  /** Jalons non clos du projet actif (vide sans projet ou sans jalon). */
  milestones: MyTimeMilestone[];
  milestonesLoading: boolean;
  /** Jalon choisi dans le projet actif ; null : tous. */
  milestone: MyTimeMilestone | null;
  setMilestoneId: (id: string | null) => void;
  /** Parents admis dans le contexte (organisation et ses projets) ; null : tous. */
  scope: Set<string> | null;
  tab: MyTimeTab;
  /** Fiche projet ouverte par-dessus l'écran courant. */
  detailId: string | null;
  navigate: (tab: MyTimeTab) => void;
  openProject: (id: string | null) => void;
  /** Panneau d'horaire ouvert sur cette tâche, avec son créneau actuel ; null : fermé. */
  slot: MyTimeSlotEdit | null;
  openSlot: (slot: MyTimeSlotEdit | null) => void;
}

export interface MyTimeSlotEdit {
  target: MyTimeSlotTarget;
  placement: CompactSlot | null;
}

export const MyTimeContext = createContext<MyTimeContextValue | null>(null);

export function useMyTimeContext() {
  const value = useContext(MyTimeContext);
  if (!value) throw new Error("useMyTimeContext must be used within MyTimeProvider");
  return value;
}

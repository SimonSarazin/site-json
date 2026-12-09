/**
 * Calendrier de MyTime (écran « Agenda ») : logique pure. Les créneaux viennent de
 * getdayslots (`toSlots` de compact) ; les périodes (jour, semaine du lundi, semaines
 * entières du mois) sont celles du calendrier de l'équipe de compact (`calendarRange`).
 */
import { canResize, hourSpan, minutesOfDay, packColumns, slotKey, type Placed } from "@/modules/compact/lib/dayGrid";
import type { CompactSlot } from "@/modules/compact/types";
import type { MyTimeSlotTarget } from "../types";

const DAY_MINUTES = 24 * 60;

/** Créneau rogné à un jour : minutes depuis minuit, bornées à [0, 24 h]. */
function clipped(slot: CompactSlot, day: Date): { item: CompactSlot; startMin: number; endMin: number } {
  return { item: slot, startMin: Math.max(0, minutesOfDay(slot.startAt, day)), endMin: Math.min(DAY_MINUTES, minutesOfDay(slot.endAt, day)) };
}

/**
 * Créneaux qui touchent `day`, rognés à ses bornes (un créneau sur minuit paraît sur les
 * deux jours), en colonnes quand ils se chevauchent, comme la grille de compact.
 */
export function dayLayout(slots: readonly CompactSlot[], day: Date): Placed<CompactSlot>[] {
  return packColumns(slots.map((s) => clipped(s, day)).filter((c) => c.endMin > c.startMin));
}

/**
 * Clé d'un bloc de créneau : la tâche (`slotKey`) et son début. Une même tâche peut avoir
 * plusieurs créneaux le même jour (cf. `latestPlacements`) ; avec `slotKey` seul, React les
 * confondait et perdait un bloc.
 */
export const slotBlockKey = (slot: CompactSlot): string => `${slotKey(slot)}-${slot.startAt}`;

/** Heures affichées par la grille : 6 h – 22 h, élargies à l'heure près pour tout montrer. */
export function gridHours(layouts: readonly Placed<CompactSlot>[][]): { start: number; end: number } {
  return hourSpan(layouts.flat().map((p) => ({ start: p.startMin, end: p.endMin })));
}

/** Minutes planifiées sur `day` : la part de chaque créneau qui tombe dans ce jour. */
export function plannedMinutes(slots: readonly CompactSlot[], day: Date): number {
  return slots.reduce((sum, s) => {
    const c = clipped(s, day);
    return sum + Math.max(0, c.endMin - c.startMin);
  }, 0);
}

/**
 * Résumé d'une période : les créneaux qui en touchent au moins un jour, et leurs minutes
 * rognées à ces jours. Compter et sommer sur la même règle : un créneau sur minuit reste « 1
 * créneau » sur deux jours, et celui qui déborde du mois précédent compte dans le suivant
 * (avec ses seules minutes du mois), au lieu d'un compte par jour de début.
 */
export function periodSummary(slots: readonly CompactSlot[], days: readonly Date[]): { count: number; minutes: number } {
  let count = 0;
  let minutes = 0;
  for (const s of slots) {
    const inPeriod = days.reduce((sum, d) => {
      const c = clipped(s, d);
      return sum + Math.max(0, c.endMin - c.startMin);
    }, 0);
    if (inPeriod > 0) {
      count += 1;
      minutes += inPeriod;
    }
  }
  return { count, minutes };
}

/**
 * Un créneau se réhoraire depuis le calendrier (panneau d'horaire) s'il n'est pas terminé et
 * porte sa propre durée : le créneau d'une action à sous-tâches suit leur somme, il se règle
 * tâche par tâche (comme sur « Track »).
 */
export const canRetime = (slot: CompactSlot): boolean => !slot.isDone && canResize(slot);

/** Cible du panneau d'horaire pour un créneau du calendrier : la tâche qu'il place. */
export function slotTarget(slot: CompactSlot, personalLabel: string): MyTimeSlotTarget {
  return {
    actionId: slot.actionId,
    taskId: slot.taskId || null,
    name: slot.name,
    context: slot.kind === "task" ? slot.actionName : slot.projectName || personalLabel,
    parentId: slot.projectId,
    parentType: slot.parentType,
    minutes: Math.round((slot.endAt - slot.startAt) / 60),
  };
}

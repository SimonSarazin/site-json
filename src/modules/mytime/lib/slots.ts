/**
 * Horaire d'une tâche (calendrier → heures) : logique pure du panneau `SlotPicker`.
 * Les créneaux viennent de getdayslots (`toSlots` de compact) ; minutes comptées depuis
 * minuit, jour local, comme la grille « Ma journée » de compact.
 */
import { closingDeclarationAt } from "@/modules/cagnotte/lib/actionClosingGuard";
import { hourSpan, minutesOfDay, SNAP_MIN, slotKey } from "@/modules/compact/lib/dayGrid";
import type { CompactSlot } from "@/modules/compact/types";
import { dayKey, shortWeekday } from "./format";

/** Une demi-heure : le pas des cases touchables de la journée. */
export const HALF_HOUR = 30;
/** Durée maximale d'un créneau acceptée par compact/slot (12 h). */
export const MAX_SLOT_MINUTES = 12 * 60;

const DAY_MINUTES = 24 * 60;

/**
 * Créneau qui finit après minuit : refusé. La journée affichée s'arrête à minuit et un créneau
 * se pose sur un seul jour ; plutôt que de le raccourcir en silence, on demande de le régler.
 */
export const crossesMidnight = (start: number, duration: number): boolean => start + duration > DAY_MINUTES;

/** Minutes depuis minuit → « 9:30 », « 14:05 ». */
export function clock(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

export const startOfDay = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const startOfMonth = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), 1);
export const addMonths = (month: Date, n: number): Date => new Date(month.getFullYear(), month.getMonth() + n, 1);
export const sameDay = (a: Date | null, b: Date | null): boolean => !!a && !!b && dayKey(a) === dayKey(b);

/** Jours lus en arrière pour l'horaire affiché sur les tâches : deux mois de travail daté. */
export const PLACEMENT_PAST_DAYS = 62;
/** Jours lus en avant : six mois, pour voir ce qui est planifié (« Demain », la semaine prochaine…). */
export const PLACEMENT_FUTURE_DAYS = 183;

/**
 * Bornes (secondes) des créneaux lus pour l'horaire des tâches : du début du jour, il y a
 * `PLACEMENT_PAST_DAYS - 1` jours, à la fin du jour, dans `PLACEMENT_FUTURE_DAYS` jours. Le
 * panneau place dans le passé comme dans l'avenir : une borne arrêtée à ce soir cachait tout
 * horaire planifié. Calées sur les jours : la clé de requête ne change qu'à minuit.
 */
export function placementBounds(now: Date = new Date()): { from: number; to: number } {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (PLACEMENT_PAST_DAYS - 1));
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + PLACEMENT_FUTURE_DAYS + 1);
  return { from: Math.floor(from.getTime() / 1000), to: Math.floor(end.getTime() / 1000) - 1 };
}

/** Bornes (secondes) d'un mois local entier. */
export function monthBounds(month: Date): { from: number; to: number } {
  const from = startOfMonth(month).getTime() / 1000;
  return { from, to: addMonths(month, 1).getTime() / 1000 - 1 };
}

/** Les 42 jours (6 semaines, lundi d'abord) affichés pour `month`. */
export function monthCells(month: Date): { date: Date; inMonth: boolean }[] {
  const first = startOfMonth(month);
  const offset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(first.getFullYear(), first.getMonth(), 1 - offset + i);
    return { date, inMonth: date.getMonth() === first.getMonth() };
  });
}

/** Jour local + minutes après minuit → timestamp en secondes (bornes envoyées à compact/slot). */
export const toTimestamp = (day: Date, minutes: number): number => Math.floor(startOfDay(day).getTime() / 1000) + minutes * 60;

/** Durée réglée par pas de 15 min, entre 15 min et la limite de compact/slot. */
export function clampDuration(minutes: number): number {
  const snapped = Math.round((Number.isFinite(minutes) ? minutes : 0) / SNAP_MIN) * SNAP_MIN;
  return Math.min(MAX_SLOT_MINUTES, Math.max(SNAP_MIN, snapped));
}

/**
 * Durée ramenée à ce qui tient dans `room` — la place entre le début choisi et le bout de la
 * journée affichée —, par pas de 15 min. Le bloc, son libellé et le créneau enregistré
 * partagent ainsi la même durée : une tâche de 2 h placée à 21 h 30 finit à 22 h, pas à 23 h 30.
 */
export function fitDuration(minutes: number, room: number): number {
  return Math.max(SNAP_MIN, Math.min(clampDuration(minutes), Math.floor(room / SNAP_MIN) * SNAP_MIN));
}

/** Durée après étirement du bloc : `base` allongée (ou raccourcie) de `delta` minutes, sans dépasser `room`. */
export function resizeDuration(base: number, delta: number, room: number): number {
  return fitDuration(base + delta, room);
}

/** Jours (`dayKey`) qui portent au moins un créneau : les points du calendrier. */
export function slotDays(slots: readonly CompactSlot[]): Set<string> {
  const days = new Set<string>();
  for (const s of slots) {
    for (let d = startOfDay(new Date(s.startAt * 1000)); d.getTime() < s.endAt * 1000; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.add(dayKey(d));
  }
  return days;
}

/** Créneau le plus récent de chaque action / sous-tâche (clé `slotKey`) : son horaire affiché. */
export function latestPlacements(slots: readonly CompactSlot[]): Map<string, CompactSlot> {
  const latest = new Map<string, CompactSlot>();
  for (const s of slots) {
    const key = slotKey(s);
    const known = latest.get(key);
    if (!known || s.startAt > known.startAt) latest.set(key, s);
  }
  return latest;
}

export interface DayBlock {
  key: string;
  name: string;
  /** Minutes depuis minuit, bornées au jour. */
  start: number;
  end: number;
}

/** Créneaux posés sur `day`, rognés au jour ; `excludeKey` : celui de la tâche qu'on place. */
export function dayBlocks(slots: readonly CompactSlot[], day: Date, excludeKey: string | null = null): DayBlock[] {
  return slots
    .filter((s) => slotKey(s) !== excludeKey)
    .map((s) => ({ key: slotKey(s), name: s.name, start: Math.max(0, minutesOfDay(s.startAt, day)), end: Math.min(DAY_MINUTES, minutesOfDay(s.endAt, day)) }))
    .filter((b) => b.end > b.start && b.end > 0 && b.start < DAY_MINUTES)
    .sort((a, b) => a.start - b.start);
}

/**
 * Plage affichée de la journée, en minutes : 6 h–22 h, étendue à l'heure pleine pour contenir
 * les créneaux du jour et celui qu'on rouvre (`hourSpan`, la règle de la grille de compact).
 * getdayslots rend aussi des créneaux hors de 6 h–22 h : bornée en dur, la journée ne les
 * montrait pas, et un créneau rouvert à 22 h 30 n'avait plus de place, sa durée retombait
 * à 15 min et « Enregistrer » écrivait ce raccourci.
 */
export function dayRange(bounds: readonly { start: number; end: number }[]): { first: number; last: number } {
  const { start, end } = hourSpan(bounds);
  return { first: start * 60, last: end * 60 };
}

/**
 * Date de clôture d'une action terminée depuis Track (`at` de `compact/done`, en secondes) : la
 * fin de son créneau s'il est passé (moins d'un an), sinon `undefined`, le serveur date à
 * maintenant. Même règle que la fiche d'action de compact (`closingDeclarationAt` sur la date
 * de fin, que `compact/slot` écrit) : une action placée hier et terminée aujourd'hui compte dans
 * les heures d'hier, dans MyTime comme dans compact.
 */
export function completionAt(placement: Pick<CompactSlot, "endAt"> | null | undefined, now = Date.now()): number | undefined {
  return placement ? closingDeclarationAt(placement.endAt * 1000, now) : undefined;
}

/** Premier créneau que chevaucherait la plage [start, start + duration[, sinon null. */
export function findOverlap(blocks: readonly DayBlock[], start: number, duration: number): DayBlock | null {
  return blocks.find((b) => start < b.end && start + duration > b.start) ?? null;
}

/** Horaire court d'un créneau : « lun 23 · 14:30 ». */
export function placementLabel(slot: Pick<CompactSlot, "startAt">, locale: string): string {
  const date = new Date(slot.startAt * 1000);
  return `${shortWeekday(date, locale)} ${date.getDate()} · ${clock(minutesOfDay(slot.startAt, date))}`;
}

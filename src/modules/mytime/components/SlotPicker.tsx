/**
 * Panneau d'horaire d'une tâche : un mois pour choisir le jour, puis la journée pour placer
 * la tâche sur une demi-heure, enregistrée par compact/slot. Chargé à la demande (ouvert
 * depuis une tâche) et monté seulement dans le navigateur, après un geste : « maintenant »
 * et « aujourd'hui » s'y lisent sans écart possible avec le SSR. Passé comme à venir se
 * placent : on date du travail fait ou on planifie.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { AlertTriangle, CalendarClock, ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { useLocalization } from "@/hooks/useLocalization";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { minutesOfDay, SNAP_MIN, slotKey } from "@/modules/compact/lib/dayGrid";
import { useMyTimeContext, type MyTimeSlotEdit } from "../contexts/MyTimeContext";
import { useMySlots, useSetMySlot } from "../hooks/useMyTime";
import { dayKey, formatDuration, shortWeekday } from "../lib/format";
import {
  addMonths,
  clampDuration,
  clock,
  crossesMidnight,
  dayBlocks,
  dayRange,
  findOverlap,
  fitDuration,
  HALF_HOUR,
  MAX_SLOT_MINUTES,
  monthBounds,
  monthCells,
  resizeDuration,
  sameDay,
  slotDays,
  startOfDay,
  startOfMonth,
  toTimestamp,
} from "../lib/slots";
import { Spinner } from "./parts";

/** Hauteur d'une heure dans la journée : une demi-heure touchable fait 24 px. */
const HOUR_PX = 48;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function SlotPicker({ edit, onClose }: { edit: MyTimeSlotEdit; onClose: () => void }) {
  const { target, placement } = edit;
  const t = useT("modules/mytime");
  const { currentLocale: locale } = useLocalization();
  const { org, orgs } = useMyTimeContext();

  // Instant d'ouverture : repère « aujourd'hui » et la ligne « maintenant ».
  const [now] = useState(() => new Date());
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const placedAt = placement ? new Date(placement.startAt * 1000) : null;

  // Une tâche déjà placée rouvre sur sa journée ; sinon on choisit d'abord le jour.
  const [view, setView] = useState<"month" | "day">(placedAt ? "day" : "month");
  const [month, setMonth] = useState(() => startOfMonth(placedAt ?? now));
  const [day, setDay] = useState<Date | null>(() => (placedAt ? startOfDay(placedAt) : null));
  const placed = placement && placedAt ? { start: minutesOfDay(placement.startAt, placedAt), end: minutesOfDay(placement.endAt, placedAt) } : null;
  const placedStart = placed?.start ?? null;
  const [start, setStart] = useState<number | null>(placedStart);
  // À chaque réglage, la durée tient dans la journée affichée (`fitDuration`) : bloc, libellé
  // et créneau enregistré disent la même. Un créneau rouvert garde la sienne : la journée de
  // sa date le contient (`dayRange`), et s'il passe minuit il est refusé, pas raccourci.
  const [duration, setDuration] = useState(() => clampDuration(placement ? (placement.endAt - placement.startAt) / 60 : target.minutes || 30));
  // Heure à amener en vue dans la journée ; un objet neuf à chaque jour choisi relance le défilement.
  const [anchor, setAnchor] = useState<{ minutes: number } | null>(() => (placedStart === null ? null : { minutes: placedStart }));

  const bounds = useMemo(() => monthBounds(month), [month]);
  const slots = useMySlots(bounds.from, bounds.to);
  const save = useSetMySlot(
    org?.id ?? null,
    orgs.map((o) => o.id),
  );

  const targetKey = slotKey({ actionId: target.actionId, taskId: target.taskId ?? "" });
  const cells = useMemo(() => monthCells(month), [month]);
  const marked = useMemo(() => slotDays(slots.data ?? []), [slots.data]);
  const blocks = useMemo(
    () => (day ? dayBlocks(slots.data ?? [], day, targetKey) : []),
    [slots.data, day, targetKey],
  );
  // Journée affichée : 6 h–22 h, étendue aux créneaux du jour et au créneau rouvert sur sa date.
  const { first, last } = dayRange(placed && sameDay(day, placedAt) ? [...blocks, placed] : blocks);
  const px = (minutes: number) => ((minutes - first) / 60) * HOUR_PX;
  const hours = Array.from({ length: (last - first) / 60 }, (_, i) => first / 60 + i);
  const halves = Array.from({ length: (last - first) / HALF_HOUR }, (_, i) => first + i * HALF_HOUR);

  const dialog = useRef<HTMLElement>(null);
  const timeline = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialog.current?.focus();
    // Type DOM : `KeyboardEvent` importé de React (pour la poignée) masque celui de `window`.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    // Recalé si la journée s'étend vers le matin (créneaux chargés) : l'heure visée a bougé.
    if (anchor) timeline.current?.scrollTo({ top: Math.max(0, ((anchor.minutes - first) / 60) * HOUR_PX - HOUR_PX) });
  }, [anchor, first]);

  const today = startOfDay(now);
  const isFuture = (date: Date) => date.getTime() > today.getTime();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  const pickDay = (date: Date) => {
    const kept = sameDay(date, day) ? start : null;
    setMonth(startOfMonth(date));
    setDay(startOfDay(date));
    setStart(kept);
    setView("day");
    setAnchor({ minutes: kept ?? (sameDay(date, now) ? nowMinutes - 90 : 8 * 60) });
  };

  const isToday = sameDay(day, now);
  const hasStart = start !== null;
  const overlap = hasStart ? findOverlap(blocks, start, duration) : null;
  const pastMidnight = hasStart && crossesMidnight(start, duration);
  const canSave = hasStart && !pastMidnight;
  const monthTitle = capitalize(month.toLocaleDateString(locale, { month: "long", year: "numeric" }));
  const dayTitle = day ? capitalize(day.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })) : "";
  // Fin ramenée sur 24 h : « 23:30 → 1:30 » plutôt que « 25:30 » pour un créneau refusé.
  const range = hasStart ? `${clock(start)} → ${clock((start + duration) % (24 * 60))}` : "";

  // Étirer le bloc par sa poignée : la durée suit le doigt, par pas de 15 min, jusqu'au bout de
  // la journée affichée. Le doigt est capturé, la liste ne défile pas pendant le geste.
  const resize = useRef<{ y: number; base: number } | null>(null);
  const [resizing, setResizing] = useState(false);
  const room = hasStart ? last - start : 0;
  const onResizeStart = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    resize.current = { y: e.clientY, base: duration };
    setResizing(true);
  };
  const onResizeMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!resize.current) return;
    const delta = ((e.clientY - resize.current.y) / HOUR_PX) * 60;
    setDuration(resizeDuration(resize.current.base, delta, room));
  };
  const onResizeEnd = () => {
    resize.current = null;
    setResizing(false);
  };
  const onResizeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    setDuration((d) => resizeDuration(d, e.key === "ArrowDown" ? SNAP_MIN : -SNAP_MIN, room));
  };

  const pickStart = (minutes: number) => {
    setStart(minutes);
    setDuration((d) => fitDuration(d, last - minutes));
  };
  const stepDuration = (delta: number) => setDuration((d) => (start === null ? clampDuration(d + delta) : fitDuration(d + delta, last - start)));

  const onSave = () => {
    if (!day || start === null || !canSave) return;
    const startAt = toTimestamp(day, start);
    save.mutate({ target, startAt, endAt: startAt + duration * 60 }, { onSuccess: onClose });
  };

  const closeButton = (
    <button
      type="button"
      onClick={onClose}
      aria-label={t("slot.close")}
      title={t("slot.close")}
      className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-[var(--mt-surface-elevated)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <X className="size-4" />
    </button>
  );

  return (
    <>
      <button type="button" tabIndex={-1} aria-label={t("slot.close")} onClick={onClose} className="mt-scrim fixed inset-0 z-[45] cursor-default" />
      <section
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t("slot.dialog", undefined, { name: target.name })}
        tabIndex={-1}
        className={cn(
          "mt-sheet fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-md flex-col gap-4 rounded-t-[28px] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2.5 outline-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-8",
          view === "day" ? "top-[max(3rem,env(safe-area-inset-top))] gap-3 px-4" : "max-h-[92dvh] overflow-y-auto",
        )}
      >
        <span aria-hidden className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[color-mix(in_oklab,var(--foreground)_18%,transparent)]" />

        {view === "month" ? (
          <>
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                <CalendarClock className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t("slot.question")}</p>
                <p className="truncate font-semibold">{target.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {target.context} · <span className="font-mono">{formatDuration(duration)}</span>
                </p>
              </div>
              {closeButton}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => pickDay(today)}
                className="h-9 rounded-full border border-primary/40 bg-primary/10 px-3.5 text-sm font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("slot.today")} · {shortWeekday(today, locale)} {today.getDate()}
              </button>
              <button
                type="button"
                onClick={() => pickDay(yesterday)}
                className="h-9 rounded-full border border-[var(--border)] px-3.5 text-sm font-medium outline-none hover:bg-[var(--mt-surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("slot.yesterday")} · {shortWeekday(yesterday, locale)} {yesterday.getDate()}
              </button>
              <button
                type="button"
                onClick={() => pickDay(tomorrow)}
                className="h-9 rounded-full border border-[var(--border)] px-3.5 text-sm font-medium outline-none hover:bg-[var(--mt-surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("slot.tomorrow")} · {shortWeekday(tomorrow, locale)} {tomorrow.getDate()}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  {monthTitle}
                  {slots.isFetching && <Spinner />}
                </h2>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setMonth(addMonths(month, -1))}
                    aria-label={t("slot.prevMonth")}
                    className="mt-elevated grid size-9 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMonth(addMonths(month, 1))}
                    aria-label={t("slot.nextMonth")}
                    className="mt-elevated grid size-9 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-35"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>
              <div aria-hidden className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground">
                {cells.slice(0, 7).map((c) => (
                  <span key={c.date.getDay()}>{c.date.toLocaleDateString(locale, { weekday: "narrow" })}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((c) => {
                  const future = isFuture(c.date);
                  const selected = sameDay(c.date, day);
                  const current = sameDay(c.date, today);
                  const hasSlots = c.inMonth && marked.has(dayKey(c.date));
                  const name = c.date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
                  return (
                    <button
                      key={dayKey(c.date)}
                      type="button"
                      onClick={() => pickDay(c.date)}
                      disabled={!c.inMonth}
                      aria-label={future ? t("slot.upcomingDay", undefined, { day: name }) : hasSlots ? t("slot.withSlots", undefined, { day: name }) : name}
                      aria-current={current ? "date" : undefined}
                      aria-pressed={selected}
                      className={cn(
                        "flex h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                        !c.inMonth ? "text-muted-foreground/30" : "hover:bg-[var(--mt-surface-elevated)]",
                        current && !selected && "font-semibold ring-[1.5px] ring-inset ring-primary",
                        selected && "mt-gradient font-bold",
                      )}
                    >
                      {c.date.getDate()}
                      <span aria-hidden className={cn("size-1 rounded-full", hasSlots ? (selected ? "bg-[var(--primary-foreground)]" : "bg-primary") : "bg-transparent")} />
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="flex items-center gap-4 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                {t("slot.legendTime")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-3 rounded ring-[1.5px] ring-inset ring-primary" />
                {t("slot.legendToday")}
              </span>
              {slots.error && <span className="text-destructive">{t("error.title")}</span>}
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setView("month")}
                aria-label={t("slot.backToMonth")}
                className="mt-elevated inline-flex h-9 shrink-0 items-center gap-0.5 rounded-full pl-1.5 pr-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeft className="size-4" />
                {capitalize(month.toLocaleDateString(locale, { month: "long" }))}
              </button>
              <h2 className="min-w-0 flex-1 truncate text-center font-semibold">{dayTitle}</h2>
              {closeButton}
            </div>

            <div className="mt-elevated flex items-center gap-2.5 rounded-2xl py-2.5 pl-3.5 pr-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{target.name}</p>
                <p className="truncate text-xs text-muted-foreground">{target.context}</p>
              </div>
              <div role="group" aria-label={t("slot.duration")} className="flex items-center gap-0.5 rounded-full bg-[var(--mt-surface)] p-1">
                <button
                  type="button"
                  onClick={() => stepDuration(-SNAP_MIN)}
                  aria-label={t("slot.less")}
                  className="grid size-8 place-items-center rounded-full outline-none hover:bg-[var(--mt-surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Minus className="size-3.5" />
                </button>
                <span className="min-w-11 text-center font-mono text-sm font-semibold tabular-nums">{formatDuration(duration)}</span>
                <button
                  type="button"
                  onClick={() => stepDuration(SNAP_MIN)}
                  aria-label={t("slot.more")}
                  className="grid size-8 place-items-center rounded-full outline-none hover:bg-[var(--mt-surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="size-3.5" />
                </button>
              </div>
            </div>

            <div ref={timeline} className="relative min-h-0 flex-1 overflow-y-auto rounded-2xl bg-[var(--background)] ring-1 ring-[var(--border)]">
              {slots.isLoading && (
                <p role="status" className="sticky top-0 z-30 flex items-center justify-end gap-1.5 px-3 py-2 text-xs text-muted-foreground">
                  <Spinner /> {t("slot.loading")}
                </p>
              )}
              <div className="relative my-2.5" style={{ height: px(last) }}>
                {hours.map((h) => (
                  <div key={h} aria-hidden className="absolute inset-x-0 flex items-start" style={{ top: px(h * 60) }}>
                    <span className="w-11 shrink-0 -translate-y-1.5 pr-2 text-right font-mono text-[10px] text-muted-foreground">{clock(h * 60)}</span>
                    <span className="flex-1 border-t border-[var(--border)]" />
                  </div>
                ))}

                {isToday && nowMinutes < last && (
                  <div aria-hidden className="mt-hatch pointer-events-none absolute bottom-0 left-12 right-1.5 flex justify-end rounded-b-xl px-2.5 pt-2.5" style={{ top: px(Math.max(first, nowMinutes)) }}>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">{t("slot.upcoming")}</span>
                  </div>
                )}

                {blocks.map((b) => (
                  <div
                    key={`${b.key}-${b.start}`}
                    className="absolute left-[52px] right-2.5 flex items-center gap-2 overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--mt-surface-elevated)] px-2.5 text-[11px] text-muted-foreground"
                    style={{ top: px(b.start), height: Math.max(((b.end - b.start) / 60) * HOUR_PX - 2, 18) }}
                  >
                    <span className="truncate font-semibold text-foreground/85">{b.name}</span>
                    <span className="shrink-0 font-mono">
                      {clock(b.start)} – {clock(b.end)}
                    </span>
                  </div>
                ))}

                {halves.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => pickStart(m)}
                    aria-label={t("slot.startAt", undefined, { time: clock(m) })}
                    aria-pressed={start === m}
                    className="absolute left-12 right-1.5 h-6 rounded-lg outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ top: px(m) }}
                  />
                ))}

                {isToday && nowMinutes >= first && nowMinutes < last && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: px(nowMinutes) - 4 }}>
                    <span className="ml-10 size-2 shrink-0 rounded-full bg-[var(--mt-success)]" />
                    <span className="h-0.5 flex-1 bg-[var(--mt-success)]" />
                  </div>
                )}

                {hasStart && (
                  <div
                    className="pointer-events-none absolute left-[52px] right-2.5 z-20"
                    style={{ top: px(start), height: Math.max((Math.min(duration, last - start) / 60) * HOUR_PX - 2, 22) }}
                  >
                    <div
                      className={cn(
                        "mt-gradient flex size-full items-start justify-between gap-2 overflow-hidden rounded-[10px] px-2.5 pt-1 text-xs shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_22%,transparent),var(--mt-shadow-glow)] transition-shadow",
                        resizing && "shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_40%,transparent),var(--mt-shadow-glow)]",
                      )}
                    >
                      <span className="truncate font-bold">{target.name}</span>
                      <span className="shrink-0 font-mono font-semibold">{range}</span>
                    </div>
                    {/* Poignée d'étirement : zone de 28 px à cheval sur le bas du bloc, assez
                        grande pour le pouce ; flèches haut/bas au clavier. */}
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label={t("slot.resize")}
                      aria-valuemin={SNAP_MIN}
                      aria-valuemax={Math.min(MAX_SLOT_MINUTES, Math.max(SNAP_MIN, room))}
                      aria-valuenow={duration}
                      aria-valuetext={formatDuration(duration)}
                      title={t("slot.resize")}
                      onPointerDown={onResizeStart}
                      onPointerMove={onResizeMove}
                      onPointerUp={onResizeEnd}
                      onPointerCancel={onResizeEnd}
                      onKeyDown={onResizeKey}
                      className="group pointer-events-auto absolute inset-x-0 -bottom-3.5 flex h-7 cursor-ns-resize touch-none items-center justify-center outline-none"
                    >
                      <span
                        className={cn(
                          "h-1.5 w-10 rounded-full bg-primary-foreground/70 ring-2 ring-[var(--background)] transition-[width,background-color] group-hover:w-14 group-focus-visible:w-14 group-focus-visible:ring-ring",
                          resizing && "w-14 bg-primary-foreground",
                        )}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              {pastMidnight && (
                <p role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {t("slot.pastMidnight")}
                </p>
              )}
              {overlap && (
                <p className="flex items-center gap-1.5 text-xs text-amber-300">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {t("slot.overlap", undefined, { name: overlap.name, range: `${clock(overlap.start)} – ${clock(overlap.end)}` })}
                </p>
              )}
              <p className="text-center text-sm text-muted-foreground">{hasStart ? `${dayTitle} · ${range}` : t("slot.hint")}</p>
              <button
                type="button"
                onClick={onSave}
                disabled={!canSave || save.isPending}
                className={cn(
                  "flex h-13 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-bold outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]",
                  canSave ? "mt-gradient mt-glow" : "mt-elevated text-muted-foreground",
                )}
              >
                {save.isPending && <Spinner className="text-current" />}
                {t("slot.save")}
              </button>
              <p className="text-center text-[11px] text-muted-foreground">{t("slot.durationNote")}</p>
            </div>
          </>
        )}
      </section>
    </>
  );
}

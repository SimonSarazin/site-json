/**
 * Écran « Agenda » : mes créneaux au jour, à la semaine ou au mois — le calendrier de
 * l'équipe de compact, ramené à l'utilisateur et pensé pour le téléphone. Jour : la grille
 * horaire ; semaine : un agenda, une ligne par jour (sept colonnes horaires ne laissaient que
 * quelques lettres par créneau) ; mois : une case par jour. La jauge des heures planifiées
 * (pleine à 8 h) est la même partout ; toucher un jour l'ouvre. Toucher un créneau ouvre le
 * panneau d'horaire pour le déplacer ; un glissement horizontal change de période.
 *
 * Mêmes créneaux que « Track » et le panneau d'horaire (`useMySlots`) : un horaire posé
 * ailleurs paraît ici, et inversement. Filtrés par le contexte choisi, comme l'historique.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type TouchEvent } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/hooks/useLocalization";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { periodBounds, periodDays, shiftPeriod, type CalendarView } from "@/modules/compact/lib/calendarRange";
import { slotKey, statusClass } from "@/modules/compact/lib/dayGrid";
import type { CompactSlot } from "@/modules/compact/types";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { useMySlots } from "../hooks/useMyTime";
import { canRetime, dayLayout, gridHours, plannedMinutes, slotTarget } from "../lib/calendar";
import { dayKey, formatDuration, shortWeekday } from "../lib/format";
import { inScope } from "../lib/selection";
import { clock } from "../lib/slots";
import { Shimmer } from "./parts";

const VIEWS: readonly CalendarView[] = ["day", "week", "month"];
/** Hauteur d'une heure dans la journée : une demi-heure (30 px) tient l'heure et le titre. */
const HOUR_PX = 60;
/** Hauteur minimale d'un créneau, pour qu'un quart d'heure se lise et se touche encore. */
const MIN_BLOCK_PX = 26;
/** La jauge d'une case du mois est pleine à 8 h planifiées. */
const FULL_DAY_MIN = 8 * 60;
// Mêmes seuils que le changement de projet de la coquille.
const SWIPE_MIN = 60;
const SWIPE_MAX_DRIFT = 60;
const SWIPE_MAX_MS = 600;

/** L'instant présent, relu chaque minute : la ligne « maintenant » et le repère du jour. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export default function CalendarScreen() {
  const t = useT("modules/mytime");
  const { currentLocale: locale } = useLocalization();
  const { scope, openSlot } = useMyTimeContext();
  const [view, setView] = useState<CalendarView>("week");
  const [date, setDate] = useState(() => new Date());
  const now = useNow();
  const swipe = useRef<{ x: number; y: number; at: number } | null>(null);

  const days = useMemo(() => periodDays(view, date), [view, date]);
  const bounds = useMemo(() => periodBounds(view, date), [view, date]);
  const query = useMySlots(bounds.from, bounds.to, { keepPrevious: true });
  // La liste de la période précédente reste servie le temps de lire la nouvelle : on ne garde
  // que ce qui tombe dans la période affichée.
  const slots = useMemo(
    () => (query.data ?? []).filter((s) => inScope(scope, s.projectId) && s.endAt > bounds.from && s.startAt <= bounds.to),
    [query.data, scope, bounds],
  );

  // En vue mois, les jours des mois voisins ne comptent pas dans le total.
  const counted = view === "month" ? days.filter((d) => d.getMonth() === date.getMonth()) : days;
  const countedKeys = new Set(counted.map(dayKey));
  const count = slots.filter((s) => countedKeys.has(dayKey(new Date(s.startAt * 1000)))).length;
  const total = counted.reduce((sum, d) => sum + plannedMinutes(slots, d), 0);
  const showsToday = counted.some((d) => dayKey(d) === dayKey(now));

  const short = { day: "numeric", month: "short" } as const;
  const label =
    view === "day"
      ? date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })
      : view === "week"
        ? `${days[0].toLocaleDateString(locale, short)} – ${days[6].toLocaleDateString(locale, { ...short, year: "numeric" })}`
        : date.toLocaleDateString(locale, { month: "long", year: "numeric" });

  const shift = (dir: 1 | -1) => setDate((d) => shiftPeriod(view, d, dir));
  const openDay = (day: Date) => {
    setDate(day);
    setView("day");
  };
  const open = (slot: CompactSlot) => openSlot({ target: slotTarget(slot, t("track.personal")), placement: slot });

  const onTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0];
    swipe.current = { x: touch.clientX, y: touch.clientY, at: Date.now() };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = swipe.current;
    swipe.current = null;
    if (!from || Date.now() - from.at > SWIPE_MAX_MS) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - from.x;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(touch.clientY - from.y) > SWIPE_MAX_DRIFT) return;
    shift(dx < 0 ? 1 : -1);
  };

  return (
    <div className="space-y-4 pb-6">
      <header className="pt-2">
        <h1 className="text-3xl font-bold">{t("calendar.title")}</h1>
        <p className="text-sm text-muted-foreground first-letter:uppercase">{label}</p>
      </header>

      <div role="group" aria-label={t("calendar.views")} className="mt-glass grid grid-cols-3 gap-1 rounded-2xl p-1">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            aria-pressed={view === v}
            className={cn(
              "rounded-xl py-2 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              view === v ? "mt-gradient" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`calendar.${v}`)}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <NavButton label={t(`calendar.previous.${view}`)} onClick={() => shift(-1)}>
          <ChevronLeft className="size-4" />
        </NavButton>
        <button
          type="button"
          onClick={() => setDate(new Date())}
          disabled={showsToday}
          className="mt-elevated rounded-xl px-3 py-2 text-xs font-semibold outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
        >
          {t("calendar.today")}
        </button>
        <p className="min-w-0 flex-1 truncate text-right font-mono text-xs tabular-nums text-muted-foreground" aria-live="polite">
          {query.data ? t("calendar.summary", undefined, { count, duration: formatDuration(total) }) : ""}
        </p>
        <NavButton label={t(`calendar.next.${view}`)} onClick={() => shift(1)}>
          <ChevronRight className="size-4" />
        </NavButton>
      </div>

      <section
        aria-label={t("calendar.title")}
        aria-busy={query.isFetching || undefined}
        // Le glissement change de période ici, pas de projet comme ailleurs dans l'app.
        data-no-swipe
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="space-y-3"
      >
        {query.error ? (
          <p className="mt-glass rounded-2xl p-4 text-sm text-destructive">{t("error.title")}</p>
        ) : !query.data ? (
          <div role="status" aria-label={t("loading.data")}>
            <Shimmer className="h-[28rem] w-full rounded-3xl" />
          </div>
        ) : (
          <>
            {count === 0 && (
              <p className="mt-glass rounded-2xl px-4 py-3 text-center text-sm text-muted-foreground">
                {t(`calendar.empty.${view}`)} {t("calendar.emptyHint")}
              </p>
            )}
            {view === "month" ? (
              <MonthView month={date} days={days} slots={slots} now={now} onPickDay={openDay} />
            ) : view === "week" ? (
              <WeekAgenda days={days} slots={slots} now={now} onPickDay={openDay} onOpen={open} />
            ) : (
              <DayTimeline day={days[0]} slots={slots} now={now} onOpen={open} />
            )}
          </>
        )}
      </section>
    </div>
  );
}

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="mt-elevated grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground outline-none transition-[transform,color] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
    >
      {children}
    </button>
  );
}

/**
 * Jauge d'une journée : monte du bas à hauteur des heures planifiées (pleine à 8 h). Même
 * langage dans la semaine (barre au bord de chaque jour) et le mois (fond de chaque case).
 */
function DayGauge({ minutes, className }: { minutes: number; className?: string }) {
  const fill = Math.min(1, minutes / FULL_DAY_MIN);
  if (fill <= 0) return null;
  return <span aria-hidden className={cn("mt-gradient absolute bottom-0", className)} style={{ height: `${fill * 100}%` }} />;
}

/** Nom long d'un jour, pour les libellés accessibles. */
const longDay = (day: Date, locale: string) => day.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });

/**
 * Un créneau, à la couleur de son statut (comme compact) : bouton qui ouvre le panneau
 * d'horaire s'il se réhoraire (`canRetime`), simple bloc sinon (terminé, ou action à
 * sous-actions dont la durée suit leur somme).
 */
function SlotShell({
  slot,
  range,
  onOpen,
  className,
  style,
  children,
}: {
  slot: CompactSlot;
  range: string;
  onOpen: (slot: CompactSlot) => void;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const t = useT("modules/mytime");
  const classes = cn("border-l-[3px] text-left", statusClass(slot), slot.isDone && "opacity-70", className);
  if (!canRetime(slot)) {
    return (
      <div style={style} className={classes}>
        {children}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(slot)}
      aria-label={t("slot.changeFor", undefined, { name: slot.name, when: range })}
      style={style}
      className={cn(classes, "outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]")}
    >
      {children}
    </button>
  );
}

const contextOf = (slot: CompactSlot, personal: string) => (slot.kind === "task" ? slot.actionName : slot.projectName || personal);

/**
 * La semaine en agenda : une ligne par jour, du lundi au dimanche. À gauche le jour, son
 * total et sa jauge ; à droite ses créneaux, lisibles en entier (horaire, titre sur deux
 * lignes, contexte). Sur un téléphone, sept colonnes horaires ne laissaient que quelques
 * lettres par créneau. Toucher le jour l'ouvre en grille horaire.
 */
function WeekAgenda({
  days,
  slots,
  now,
  onPickDay,
  onOpen,
}: {
  days: Date[];
  slots: CompactSlot[];
  now: Date;
  onPickDay: (day: Date) => void;
  onOpen: (slot: CompactSlot) => void;
}) {
  const t = useT("modules/mytime");
  const { currentLocale: locale } = useLocalization();
  const today = dayKey(now);

  return (
    <ol className="mt-glass divide-y divide-[var(--border)] overflow-hidden rounded-3xl">
      {days.map((d) => {
        const placed = dayLayout(slots, d);
        const planned = plannedMinutes(slots, d);
        const isToday = dayKey(d) === today;
        return (
          <li key={dayKey(d)} className={cn("relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2 py-2 pr-2", isToday && "bg-primary/[0.06]")}>
            <DayGauge minutes={planned} className="left-0 w-[3px] rounded-r-full" />
            <button
              type="button"
              onClick={() => onPickDay(d)}
              aria-label={planned ? t("calendar.dayPlanned", undefined, { day: longDay(d, locale), duration: formatDuration(planned) }) : t("calendar.openDay", undefined, { day: longDay(d, locale) })}
              className="flex flex-col items-center gap-0.5 self-start rounded-xl py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{shortWeekday(d, locale)}</span>
              <span className={cn("grid size-8 place-items-center rounded-full font-mono text-base tabular-nums", isToday && "mt-gradient font-bold")}>{d.getDate()}</span>
              {planned > 0 && <span className="font-mono text-[10px] tabular-nums text-muted-foreground">{formatDuration(planned)}</span>}
            </button>
            {placed.length === 0 ? (
              <p className="self-center text-xs text-muted-foreground/70">{t("calendar.free")}</p>
            ) : (
              <ul className="space-y-1.5">
                {placed.map((p) => {
                  const range = `${clock(p.startMin)}–${clock(p.endMin)}`;
                  return (
                    <li key={slotKey(p.item)}>
                      <SlotShell slot={p.item} range={range} onOpen={onOpen} className="flex w-full items-start gap-3 rounded-xl px-3 py-2">
                        <span className="w-10 shrink-0 pt-0.5 font-mono text-[11px] leading-tight tabular-nums text-muted-foreground">
                          {clock(p.startMin)}
                          <br />
                          {clock(p.endMin)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-sm font-medium leading-snug [overflow-wrap:anywhere]">{p.item.name}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">{contextOf(p.item, t("track.personal"))}</span>
                        </span>
                        {p.item.isDone && <Check aria-label={t("calendar.done")} className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={3} />}
                      </SlotShell>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * La journée en grille horaire : 6 h – 22 h, élargie pour montrer chaque créneau ; ceux qui
 * se chevauchent se partagent la largeur, la ligne « maintenant » suit l'heure. Un créneau
 * court tient sur une ligne (heure et titre) ; un plus long montre aussi son contexte.
 */
function DayTimeline({ day, slots, now, onOpen }: { day: Date; slots: CompactSlot[]; now: Date; onOpen: (slot: CompactSlot) => void }) {
  const t = useT("modules/mytime");
  const placed = useMemo(() => dayLayout(slots, day), [slots, day]);
  const hours = gridHours([placed]);
  const y = (minutes: number) => ((minutes - hours.start * 60) / 60) * HOUR_PX;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNow = dayKey(day) === dayKey(now) && nowMinutes >= hours.start * 60 && nowMinutes < hours.end * 60;
  // La première heure longe le haut de la grille : son libellé serait coupé.
  const labels = Array.from({ length: hours.end - hours.start - 1 }, (_, i) => hours.start + 1 + i);
  const hourLines: CSSProperties = {
    backgroundImage: "linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
    backgroundSize: `100% ${HOUR_PX}px`,
  };

  return (
    <div className="mt-glass grid grid-cols-[2.75rem_minmax(0,1fr)] overflow-hidden rounded-3xl" style={{ height: (hours.end - hours.start) * HOUR_PX }}>
      <div aria-hidden className="relative">
        {labels.map((h) => (
          <span key={h} style={{ top: y(h * 60) }} className="absolute right-2 -translate-y-1/2 font-mono text-[10px] tabular-nums text-muted-foreground">
            {h}h
          </span>
        ))}
      </div>
      <div style={hourLines} className="relative border-l border-[var(--border)]">
        {placed.map((p) => {
          const height = Math.max(((p.endMin - p.startMin) / 60) * HOUR_PX, MIN_BLOCK_PX);
          const range = `${clock(p.startMin)}–${clock(p.endMin)}`;
          const roomy = height >= 52;
          return (
            <SlotShell
              key={slotKey(p.item)}
              slot={p.item}
              range={range}
              onOpen={onOpen}
              className={cn("absolute overflow-hidden rounded-lg px-2 leading-tight", roomy ? "py-1.5" : "flex items-center")}
              style={{
                top: y(p.startMin),
                height,
                left: `calc(${(p.col / p.cols) * 100}% + 3px)`,
                width: `calc(${100 / p.cols}% - 6px)`,
              }}
            >
              {roomy ? (
                <>
                  <span className="flex items-start gap-1 text-[13px] font-semibold">
                    {p.item.isDone && <Check aria-label={t("calendar.done")} className="mt-px size-3.5 shrink-0 text-primary" strokeWidth={3} />}
                    <span className="line-clamp-2 [overflow-wrap:anywhere]">{p.item.name}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    <span className="font-mono tabular-nums">{range}</span> · {contextOf(p.item, t("track.personal"))}
                  </span>
                </>
              ) : (
                <span className="flex min-w-0 items-center gap-1.5 text-xs">
                  {p.item.isDone && <Check aria-label={t("calendar.done")} className="size-3.5 shrink-0 text-primary" strokeWidth={3} />}
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{clock(p.startMin)}</span>
                  <span className="truncate font-semibold">{p.item.name}</span>
                </span>
              )}
            </SlotShell>
          );
        })}
        {showNow && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10" style={{ top: y(nowMinutes) }}>
            <span className="mt-gradient mt-glow block h-0.5 w-full" />
            <span className="mt-gradient absolute -left-1 -top-[3px] size-2 rounded-full" />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Le mois en cases : chacune se remplit du bas, en dégradé, à hauteur des heures planifiées
 * ce jour-là (pleine à 8 h) — la charge du mois se lit d'un coup d'œil. Toucher une case
 * ouvre son jour.
 */
function MonthView({ month, days, slots, now, onPickDay }: { month: Date; days: Date[]; slots: CompactSlot[]; now: Date; onPickDay: (day: Date) => void }) {
  const t = useT("modules/mytime");
  const { currentLocale: locale } = useLocalization();
  const today = dayKey(now);

  return (
    <div className="mt-glass rounded-3xl p-2">
      <div aria-hidden className="grid grid-cols-7 pb-1">
        {days.slice(0, 7).map((d) => (
          <span key={dayKey(d)} className="py-1 text-center text-[10px] uppercase tracking-wider text-muted-foreground">
            {shortWeekday(d, locale)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const inMonth = d.getMonth() === month.getMonth();
          const planned = plannedMinutes(slots, d);
          const fill = Math.min(1, planned / FULL_DAY_MIN);
          const isToday = dayKey(d) === today;
          const long = longDay(d, locale);
          return (
            <button
              key={dayKey(d)}
              type="button"
              onClick={() => onPickDay(d)}
              aria-label={planned ? t("calendar.dayPlanned", undefined, { day: long, duration: formatDuration(planned) }) : t("calendar.openDay", undefined, { day: long })}
              className={cn(
                "relative flex aspect-[4/5] flex-col items-center overflow-hidden rounded-xl bg-[var(--mt-surface)] pt-1.5 outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
                !inMonth && "opacity-35",
              )}
            >
              <DayGauge minutes={planned} className="inset-x-0 opacity-25" />
              {fill > 0 && <span aria-hidden className="mt-gradient absolute inset-x-0 h-0.5" style={{ bottom: `${fill * 100}%` }} />}
              <span className={cn("relative grid size-6 place-items-center rounded-full font-mono text-xs tabular-nums", isToday && "mt-gradient font-bold")}>{d.getDate()}</span>
              {planned > 0 && <span className="relative mt-auto pb-1 font-mono text-[9px] font-semibold tabular-nums">{formatDuration(planned)}</span>}
            </button>
          );
        })}
      </div>
      <p className="px-1 pt-2 text-[11px] text-muted-foreground">{t("calendar.gauge")}</p>
    </div>
  );
}

import { useState, type DragEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { dayIndexOf, moveToDay } from "../lib/calendarRange";
import { slotKey, statusClass } from "../lib/dayGrid";
import type { CompactSlot } from "../types";

/** Créneaux montrés par case avant « +N » : au-delà, la case déborde. */
const PER_DAY = 3;

interface MonthGridProps {
  /** Le mois consulté : les cases d'un autre mois sont estompées. */
  month: Date;
  /** Semaines entières couvrant le mois (periodDays("month")). */
  days: Date[];
  slots: CompactSlot[];
  /** Ouvre un jour en vue jour (clic sur une case ou sur « +N »). */
  onPickDay: (day: Date) => void;
  /** Change le jour d'un créneau en gardant son heure ; absent : lecture seule. */
  onMove?: (slot: CompactSlot, startAt: number, endAt: number) => Promise<unknown>;
  /** Clic (ou Entrée) sur un créneau : ouvre son action. */
  onOpen?: (slot: CompactSlot) => void;
  /** Action ouverte à côté : ses créneaux sont surlignés. */
  activeActionId?: string | null;
}

/**
 * Vue mois du calendrier de l'équipe : une case par jour, ses premiers
 * créneaux (heure, titre, couleur du statut comme sur la grille horaire), et
 * de quoi ouvrir le jour. Un créneau glissé sur une autre case change de jour
 * et garde son heure, comme dans le legacy. Le mois n'a pas d'heures : pour
 * recaler un horaire, on ouvre le jour. Un clic sur un créneau ouvre son action.
 */
export function MonthGrid({ month, days, slots, onPickDay, onMove, onOpen, activeActionId = null }: MonthGridProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  // Jour d'arrivée affiché en attendant la relecture (même règle que la grille horaire).
  const [pending, setPending] = useState<Record<string, { day: number; base: CompactSlot[] }>>({});
  const [over, setOver] = useState<number | null>(null);
  const today = new Date().toDateString();

  const dayOf = (s: CompactSlot) => {
    const p = pending[slotKey(s)];
    return p && p.base === slots ? p.day : dayIndexOf(s.startAt, days);
  };
  const byDay = days.map((_, i) =>
    slots.filter((s) => dayOf(s) === i).sort((a, b) => a.startAt - b.startAt),
  );
  const time = (s: CompactSlot) => new Date(s.startAt * 1000).toLocaleTimeString(currentLocale, { hour: "2-digit", minute: "2-digit" });
  const weekdays = days.slice(0, 7).map((d) => d.toLocaleDateString(currentLocale, { weekday: "short" }));

  const drop = (e: DragEvent, target: number) => {
    e.preventDefault();
    setOver(null);
    const key = e.dataTransfer.getData("text/plain");
    const slot = slots.find((s) => slotKey(s) === key);
    if (!slot || !onMove || dayOf(slot) === target) return;
    const next = moveToDay(slot, days[target]);
    setPending((p) => ({ ...p, [key]: { day: target, base: slots } }));
    onMove(slot, next.startAt, next.endAt).catch((error: Error) => {
      toast.error(t("grid.saveFailed"), { description: error.message });
      setPending((p) => {
        const rest = { ...p };
        delete rest[key];
        return rest;
      });
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border">
      <div className="grid grid-cols-7 border-b bg-muted/30">
        {weekdays.map((w, i) => (
          <div key={i} className="px-2 py-1 text-center text-[11px] capitalize text-muted-foreground">
            {w}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7" style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(6.5rem, 1fr))` }}>
        {days.map((d, i) => {
          const inMonth = d.getMonth() === month.getMonth();
          const isToday = d.toDateString() === today;
          const list = byDay[i];
          const dayName = d.toLocaleDateString(currentLocale, { weekday: "long", day: "numeric", month: "long" });
          return (
            <div
              key={i}
              onDragOver={onMove ? (e) => (e.preventDefault(), setOver(i)) : undefined}
              onDragLeave={onMove ? () => setOver((o) => (o === i ? null : o)) : undefined}
              onDrop={onMove ? (e) => drop(e, i) : undefined}
              className={cn(
                "flex min-h-0 min-w-0 flex-col gap-0.5 border-b border-l p-1 [&:nth-child(7n+1)]:border-l-0",
                !inMonth && "bg-muted/30",
                over === i && "bg-primary/10 ring-2 ring-inset ring-primary/40",
              )}
            >
              <button
                type="button"
                onClick={() => onPickDay(d)}
                aria-label={t("calendar.openDay", undefined, { day: dayName })}
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center self-start rounded-full font-mono text-[11px] tabular-nums transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                  isToday ? "bg-primary font-semibold text-primary-foreground hover:bg-primary/90" : inMonth ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {d.getDate()}
              </button>
              {list.slice(0, PER_DAY).map((s) => (
                <div
                  key={slotKey(s)}
                  draggable={!!onMove}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", slotKey(s));
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  {...(onOpen
                    ? {
                        role: "button",
                        tabIndex: 0,
                        onClick: () => onOpen(s),
                        onKeyDown: (e: KeyboardEvent) => {
                          if (e.key !== "Enter" && e.key !== " ") return;
                          e.preventDefault();
                          onOpen(s);
                        },
                      }
                    : {})}
                  title={`${time(s)} ${s.name}${s.projectName ? ` · ${s.projectName}` : ""}`}
                  className={cn(
                    "truncate rounded border-l-[3px] px-1 text-[11px] leading-5 focus-visible:outline-2 focus-visible:outline-ring",
                    statusClass(s),
                    // Comme le legacy (FullCalendar) : la main au survol d'un créneau qui s'ouvre, même déplaçable.
                    onOpen ? "cursor-pointer" : onMove && "cursor-grab",
                    onMove && "active:cursor-grabbing",
                    onOpen && "hover:brightness-95",
                    s.actionId === activeActionId && "ring-2 ring-inset ring-primary",
                    pending[slotKey(s)]?.base === slots && "opacity-60",
                  )}
                >
                  <span className="font-mono tabular-nums text-muted-foreground">{time(s)}</span> {s.name}
                </div>
              ))}
              {list.length > PER_DAY && (
                <button
                  type="button"
                  onClick={() => onPickDay(d)}
                  className="self-start rounded px-1 text-[11px] font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {t("calendar.more", undefined, { count: list.length - PER_DAY })}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

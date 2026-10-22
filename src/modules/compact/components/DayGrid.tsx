import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { toast } from "sonner";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { applyGesture, canResize, hourRange, minutesOfDay, packColumns, secondsAt, slotKey, SNAP_MIN } from "../lib/dayGrid";
import type { CompactSlot } from "../types";

/** Hauteur d'une heure, en px : un quart d'heure = 12 px, assez pour viser. */
const HOUR_H = 48;
/** Délai avant d'enregistrer une suite d'appuis clavier. */
const KEY_COMMIT_MS = 600;

type Mode = "move" | "start" | "end";
type Bounds = { start: number; end: number };

interface DayGridProps {
  date: Date;
  slots: CompactSlot[];
  /** Enregistre de nouvelles bornes (secondes) ; rejette en cas de refus. */
  onMove: (slot: CompactSlot, startAt: number, endAt: number) => Promise<void>;
}

/**
 * Grille horaire de « Ma journée » : les créneaux posés ce jour-là, qu'on
 * déplace (glisser le bloc) ou qu'on étire (poignées haut / bas), aimantés au
 * quart d'heure comme le legacy. Au clavier : flèches = déplacer, Maj + flèches
 * = changer la durée. L'affichage suit le geste tout de suite et revient en
 * arrière si l'enregistrement échoue.
 */
export function DayGrid({ date, slots, onMove }: DayGridProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ key: string; mode: Mode; originY: number; from: Bounds; to: Bounds } | null>(null);
  // Bornes affichées en attendant que le serveur ait enregistré ET que la
  // grille ait été relue : chaque entrée est liée à la liste `slots` sur
  // laquelle le geste a été fait, et cesse de valoir dès qu'une liste relue
  // arrive — sinon le bloc revenait un instant à son ancienne place.
  const [pending, setPending] = useState<Record<string, Bounds & { base: CompactSlot[] }>>({});
  const keyTimers = useRef<Record<string, number>>({});

  const range = hourRange(slots, date);
  const height = (range.end - range.start) * HOUR_H;
  const toY = (minutes: number) => ((minutes - range.start * 60) / 60) * HOUR_H;
  const isToday = date.toDateString() === new Date().toDateString();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // Ouvre la grille sur le premier créneau, sinon vers 7 h.
  useEffect(() => {
    const first = slots.length ? Math.min(...slots.map((s) => minutesOfDay(s.startAt, date))) : 7 * 60;
    if (scrollRef.current) scrollRef.current.scrollTop = Math.max(0, toY(first) - HOUR_H / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uniquement à l'ouverture d'un jour
  }, [date.toDateString()]);

  const boundsOf = (s: CompactSlot): Bounds => {
    const key = slotKey(s);
    if (drag?.key === key) return drag.to;
    const p = pending[key];
    if (p && p.base === slots) return p;
    return { start: minutesOfDay(s.startAt, date), end: minutesOfDay(s.endAt, date) };
  };

  const commit = (slot: CompactSlot, next: Bounds, from: Bounds) => {
    if (next.start === from.start && next.end === from.end) return;
    const key = slotKey(slot);
    setPending((p) => ({ ...p, [key]: { ...next, base: slots } }));
    onMove(slot, secondsAt(next.start, date), secondsAt(next.end, date)).catch((error: Error) => {
      // Refus : le bloc revient à sa place, la grille ne garde pas ce que la base ignore.
      toast.error(t("grid.saveFailed"), { description: error.message });
      setPending((p) => {
        const rest = { ...p };
        delete rest[key];
        return rest;
      });
    });
  };

  const startDrag = (e: PointerEvent<HTMLElement>, slot: CompactSlot, mode: Mode) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = boundsOf(slot);
    setDrag({ key: slotKey(slot), mode, originY: e.clientY, from, to: from });
  };

  const moveDrag = (e: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    const delta = ((e.clientY - drag.originY) / HOUR_H) * 60;
    setDrag({ ...drag, to: applyGesture(drag.mode, drag.from.start, drag.from.end, delta) });
  };

  const endDrag = (slot: CompactSlot) => {
    if (!drag) return;
    const { from, to } = drag;
    setDrag(null);
    commit(slot, to, from);
  };

  const onKey = (e: KeyboardEvent<HTMLElement>, slot: CompactSlot) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const key = slotKey(slot);
    const resize = e.shiftKey && canResize(slot);
    const delta = e.key === "ArrowUp" ? -SNAP_MIN : SNAP_MIN;
    const current = boundsOf(slot);
    const original = { start: minutesOfDay(slot.startAt, date), end: minutesOfDay(slot.endAt, date) };
    const next = applyGesture(resize ? "end" : "move", current.start, current.end, delta);
    setPending((p) => ({ ...p, [key]: { ...next, base: slots } }));
    // Une rafale d'appuis = un seul enregistrement, une fois la touche relâchée.
    window.clearTimeout(keyTimers.current[key]);
    keyTimers.current[key] = window.setTimeout(() => commit(slot, next, original), KEY_COMMIT_MS);
  };

  const hhmm = (minutes: number) => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minutes);
    return d.toLocaleTimeString(currentLocale, { hour: "2-digit", minute: "2-digit" });
  };

  const placed = packColumns(slots.map((s) => ({ item: s, startMin: boundsOf(s).start, endMin: boundsOf(s).end })));

  return (
    <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto rounded-md border">
      <div className="relative flex" style={{ height }}>
        {/* Axe horaire */}
        <div className="w-12 shrink-0 border-r">
          {Array.from({ length: range.end - range.start }, (_, i) => (
            <div key={i} className="relative" style={{ height: HOUR_H }}>
              {i > 0 && (
                <span className="absolute -top-2 right-1.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {hhmm((range.start + i) * 60)}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="relative flex-1">
          {/* Heures pleines et demi-heures */}
          {Array.from({ length: range.end - range.start }, (_, i) => (
            <div key={i} className="border-b border-border/70" style={{ height: HOUR_H }}>
              <div className="border-b border-dashed border-border/40" style={{ height: HOUR_H / 2 }} />
            </div>
          ))}

          {isToday && nowMin >= range.start * 60 && nowMin <= range.end * 60 && (
            <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: toY(nowMin) }} aria-hidden>
              <span className="-ml-1 size-2 rounded-full bg-primary" />
              <span className="h-px flex-1 bg-primary" />
            </div>
          )}

          {slots.length === 0 && (
            <p className="absolute inset-x-0 top-1/3 px-6 text-center text-xs text-muted-foreground">{t("grid.empty")}</p>
          )}

          {placed.map(({ item: slot, startMin, endMin, col, cols }) => {
            const key = slotKey(slot);
            const resizable = canResize(slot);
            const dragging = drag?.key === key;
            const saving = pending[key]?.base === slots && !dragging;
            const top = toY(startMin);
            const blockH = Math.max(toY(endMin) - top, 14);
            const width = 100 / cols;
            const label = `${slot.name} · ${hhmm(startMin)}–${hhmm(endMin)}`;
            return (
              <div
                key={key}
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-describedby="day-grid-help"
                title={label}
                onPointerDown={(e) => startDrag(e, slot, "move")}
                onPointerMove={moveDrag}
                onPointerUp={() => endDrag(slot)}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => onKey(e, slot)}
                className={cn(
                  "group absolute touch-none select-none overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight shadow-sm transition-[box-shadow,opacity] focus-visible:outline-2 focus-visible:outline-ring",
                  dragging ? "z-30 cursor-grabbing shadow-lg" : "z-10 cursor-grab hover:shadow-md",
                  saving && "opacity-60",
                  STATUS_CLASS[slot.status] ?? (slot.isDone ? STATUS_CLASS.done : STATUS_CLASS.todo),
                )}
                style={{ top, height: blockH, left: `calc(${col * width}% + 2px)`, width: `calc(${width}% - 4px)` }}
              >
                {resizable && <Handle edge="top" onPointerDown={(e) => startDrag(e, slot, "start")} />}
                <span className="block truncate font-medium text-foreground">{slot.name}</span>
                {blockH >= 28 && (
                  <span className="block truncate text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      {hhmm(startMin)}–{hhmm(endMin)}
                    </span>
                    {slot.projectName && ` · ${slot.projectName}`}
                  </span>
                )}
                {resizable && <Handle edge="bottom" onPointerDown={(e) => startDrag(e, slot, "end")} />}
              </div>
            );
          })}
        </div>
      </div>
      <p id="day-grid-help" className="sr-only">
        {t("grid.keyboard")}
      </p>
    </div>
  );
}

/** Poignée d'étirement, visible au survol / focus du bloc. */
function Handle({ edge, onPointerDown }: { edge: "top" | "bottom"; onPointerDown: (e: PointerEvent<HTMLElement>) => void }) {
  return (
    <span
      aria-hidden
      onPointerDown={onPointerDown}
      className={cn(
        "absolute inset-x-0 h-2 cursor-ns-resize opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
        edge === "top" ? "top-0" : "bottom-0",
      )}
    >
      <span className="mx-auto mt-0.5 block h-0.5 w-6 rounded-full bg-foreground/40" />
    </span>
  );
}

/** Couleur par statut, comme le legacy (slotStatusColor) : l'état du travail, pas le projet. */
const STATUS_CLASS: Record<string, string> = {
  done: "border-l-primary bg-primary/15",
  totest: "border-l-chart-3 bg-chart-3/15",
  tracking: "border-l-primary/60 bg-primary/10",
  todo: "border-l-muted-foreground bg-muted",
};

import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { dayIndexOf } from "../lib/calendarRange";
import { applyGesture, canResize, hourSpan, minutesOfDay, packColumns, secondsAt, slotKey, SNAP_MIN, statusClass } from "../lib/dayGrid";
import type { CompactDropItem, CompactSlot } from "../types";

/** Hauteur d'une heure, en px : un quart d'heure = 12 px, assez pour viser. */
const HOUR_H = 48;
/** Délai avant d'enregistrer une suite d'appuis clavier. */
const KEY_COMMIT_MS = 600;

type Mode = "move" | "start" | "end";
/** Bornes en minutes de leur jour, et l'index de ce jour dans `days`. */
type Bounds = { start: number; end: number; day: number };

interface DayGridProps {
  /** Un jour (« Ma journée ») ou plusieurs (la semaine du calendrier de l'équipe). */
  days: Date[];
  slots: CompactSlot[];
  /**
   * Enregistre de nouvelles bornes (secondes) ; rejette en cas de refus.
   * Absent : grille en lecture seule (la journée d'un coéquipier).
   */
  onMove?: (slot: CompactSlot, startAt: number, endAt: number) => Promise<void>;
  /** Action en cours de glisser depuis une file (« En cours », « Next »). */
  incoming?: CompactDropItem | null;
  /** Pose l'action glissée sur un créneau d'un quart d'heure ; rejette en cas de refus. */
  onPlace?: (item: CompactDropItem, startAt: number, endAt: number) => Promise<void>;
  /** Ouvre un créneau (vue « Avancement » de son action) : appui sans geste, Entrée ou clic en lecture seule. */
  onOpenSlot?: (slot: CompactSlot) => void;
  /** Retire un créneau modifiable (bouton, touche Suppr) ; rejette en cas de refus. */
  onRemove?: (slot: CompactSlot) => Promise<void>;
}

/**
 * Grille horaire de « Ma journée » et du calendrier de l'équipe : les
 * créneaux posés sur un ou plusieurs jours, qu'on déplace (glisser le bloc,
 * d'un jour à l'autre en vue semaine) ou qu'on étire (poignées haut / bas),
 * aimantés au quart d'heure comme le legacy ; sans `onMove`, on ne fait que
 * regarder. Au clavier : haut / bas = déplacer, Maj + haut / bas = changer la
 * durée, gauche / droite = changer de jour. L'affichage suit le geste tout de
 * suite et revient en arrière si l'enregistrement échoue. Une action glissée
 * depuis les files s'y pose sur un quart d'heure, à l'endroit du dépôt.
 */
export function DayGrid({ days, slots, onMove, incoming = null, onPlace, onOpenSlot, onRemove }: DayGridProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const scrollRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const multi = days.length > 1;
  const [drag, setDrag] = useState<{ key: string; mode: Mode; originX: number; originY: number; from: Bounds; to: Bounds } | null>(null);
  // Bornes affichées en attendant que le serveur ait enregistré ET que la
  // grille ait été relue : chaque entrée est liée à la liste `slots` sur
  // laquelle le geste a été fait, et cesse de valoir dès qu'une liste relue
  // arrive — sinon le bloc revenait un instant à son ancienne place.
  const [pending, setPending] = useState<Record<string, Bounds & { base: CompactSlot[] }>>({});
  // Créneaux en cours de retrait, masqués tant que la liste reçue ne change pas.
  const [removing, setRemoving] = useState<Record<string, CompactSlot[]>>({});
  const remove = (slot: CompactSlot) => {
    if (!onRemove) return;
    const key = slotKey(slot);
    setRemoving((current) => ({ ...current, [key]: slots }));
    onRemove(slot).catch((error: Error) => {
      toast.error(t("grid.removeFailed"), { description: error.message });
      setRemoving((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    });
  };
  const keyTimers = useRef<Record<string, number>>({});
  // Glisser depuis une file : le quart d'heure survolé, puis les poses en
  // attente de relecture (même règle que `pending`).
  const [hover, setHover] = useState<{ day: number; start: number } | null>(null);
  const [placing, setPlacing] = useState<{ item: CompactDropItem; day: number; start: number; base: CompactSlot[] }[]>([]);
  const placingNow = placing.filter((p) => p.base === slots);

  // Un créneau appartient au jour où il commence ; hors période, il n'est pas affiché.
  const original = (s: CompactSlot): Bounds | null => {
    const day = dayIndexOf(s.startAt, days);
    return day < 0 ? null : { day, start: minutesOfDay(s.startAt, days[day]), end: minutesOfDay(s.endAt, days[day]) };
  };
  const shown = slots.filter((s) => original(s) !== null && removing[slotKey(s)] !== slots);

  const boundsOf = (s: CompactSlot): Bounds => {
    const key = slotKey(s);
    if (drag?.key === key) return drag.to;
    const p = pending[key];
    if (p && p.base === slots) return p;
    return original(s)!;
  };

  const range = hourSpan([...shown.map(boundsOf), ...placingNow.map((p) => ({ start: p.start, end: p.start + SNAP_MIN }))]);
  const height = (range.end - range.start) * HOUR_H;
  const toY = (minutes: number) => ((minutes - range.start * 60) / 60) * HOUR_H;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayIndex = days.findIndex((d) => d.toDateString() === now.toDateString());
  const periodKey = `${days[0].toDateString()}:${days.length}`;

  // Ouvre la grille sur le premier créneau, sinon vers 7 h.
  useEffect(() => {
    const starts = shown.map((s) => original(s)!.start);
    const first = starts.length ? Math.min(...starts) : 7 * 60;
    if (scrollRef.current) scrollRef.current.scrollTop = Math.max(0, toY(first) - HOUR_H / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uniquement à l'ouverture d'une période
  }, [periodKey]);

  const commit = (slot: CompactSlot, next: Bounds, from: Bounds) => {
    if (!onMove || (next.start === from.start && next.end === from.end && next.day === from.day)) return;
    const key = slotKey(slot);
    setPending((p) => ({ ...p, [key]: { ...next, base: slots } }));
    onMove(slot, secondsAt(next.start, days[next.day]), secondsAt(next.end, days[next.day])).catch((error: Error) => {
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
    setDrag({ key: slotKey(slot), mode, originX: e.clientX, originY: e.clientY, from, to: from });
  };

  const moveDrag = (e: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    const delta = ((e.clientY - drag.originY) / HOUR_H) * 60;
    const next = applyGesture(drag.mode, drag.from.start, drag.from.end, delta);
    // En vue semaine, le bloc déplacé suit aussi le pointeur d'une colonne à l'autre.
    let day = drag.from.day;
    if (multi && drag.mode === "move" && colsRef.current) {
      const colWidth = colsRef.current.getBoundingClientRect().width / days.length;
      day = Math.min(Math.max(drag.from.day + Math.round((e.clientX - drag.originX) / colWidth), 0), days.length - 1);
    }
    setDrag({ ...drag, to: { ...next, day } });
  };

  const endDrag = (slot: CompactSlot, e: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    const { from, to, mode, originX, originY } = drag;
    setDrag(null);
    // Un appui sans geste ouvre le créneau au lieu de le déplacer.
    const still = Math.abs(e.clientX - originX) < 4 && Math.abs(e.clientY - originY) < 4;
    if (mode === "move" && still && onOpenSlot) {
      onOpenSlot(slot);
      return;
    }
    commit(slot, to, from);
  };

  const onKey = (e: KeyboardEvent<HTMLElement>, slot: CompactSlot) => {
    if ((e.key === "Enter" || e.key === " ") && onOpenSlot) {
      e.preventDefault();
      onOpenSlot(slot);
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && onRemove) {
      e.preventDefault();
      remove(slot);
      return;
    }
    const vertical = e.key === "ArrowUp" || e.key === "ArrowDown";
    const horizontal = multi && (e.key === "ArrowLeft" || e.key === "ArrowRight");
    if (!vertical && !horizontal) return;
    e.preventDefault();
    const key = slotKey(slot);
    const current = boundsOf(slot);
    let next: Bounds;
    if (horizontal) {
      const day = Math.min(Math.max(current.day + (e.key === "ArrowLeft" ? -1 : 1), 0), days.length - 1);
      next = { ...current, day };
    } else {
      const resize = e.shiftKey && canResize(slot);
      const delta = e.key === "ArrowUp" ? -SNAP_MIN : SNAP_MIN;
      next = { ...applyGesture(resize ? "end" : "move", current.start, current.end, delta), day: current.day };
    }
    setPending((p) => ({ ...p, [key]: { ...next, base: slots } }));
    // Une rafale d'appuis = un seul enregistrement, une fois la touche relâchée.
    window.clearTimeout(keyTimers.current[key]);
    keyTimers.current[key] = window.setTimeout(() => commit(slot, next, original(slot)!), KEY_COMMIT_MS);
  };

  // Le quart d'heure sous le pointeur, dans la colonne du jour survolé.
  const dropPoint = (e: DragEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const day = Math.min(Math.max(Math.floor(((e.clientX - rect.left) / rect.width) * days.length), 0), days.length - 1);
    const minute = range.start * 60 + ((e.clientY - rect.top) / HOUR_H) * 60;
    const start = Math.min(Math.max(Math.floor(minute / SNAP_MIN) * SNAP_MIN, 0), 24 * 60 - SNAP_MIN);
    return { day, start };
  };
  const accepting = !!onPlace && !!incoming;
  const dropHandlers = accepting
    ? {
        onDragOver: (e: DragEvent<HTMLDivElement>) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          const next = dropPoint(e);
          if (next.day !== hover?.day || next.start !== hover?.start) setHover(next);
        },
        onDragLeave: (e: DragEvent<HTMLDivElement>) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(null);
        },
        onDrop: (e: DragEvent<HTMLDivElement>) => {
          e.preventDefault();
          setHover(null);
          const item = incoming!;
          const at = dropPoint(e);
          const entry = { item, ...at, base: slots };
          setPlacing((p) => [...p, entry]);
          onPlace!(item, secondsAt(at.start, days[at.day]), secondsAt(at.start + SNAP_MIN, days[at.day])).catch((error: Error) => {
            toast.error(t("grid.placeFailed"), { description: error.message });
            setPlacing((p) => p.filter((x) => x !== entry));
          });
        },
      }
    : {};

  const hhmm = (minutes: number) => {
    const d = new Date(2000, 0, 1, 0, minutes);
    return d.toLocaleTimeString(currentLocale, { hour: "2-digit", minute: "2-digit" });
  };

  // Les chevauchements se calculent colonne par colonne ; les blocs, eux,
  // vivent dans une seule couche au-dessus des colonnes, pour qu'un bloc
  // glissé d'un jour à l'autre reste le même élément (et garde le pointeur).
  const placed = days.flatMap((_, day) =>
    packColumns(
      shown
        .map((s) => ({ s, b: boundsOf(s) }))
        .filter(({ b }) => b.day === day)
        .map(({ s, b }) => ({ item: s, startMin: b.start, endMin: b.end })),
    ).map((p) => ({ ...p, day })),
  );
  const colPct = 100 / days.length;

  return (
    <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto rounded-md border">
      {multi && (
        <div className="sticky top-0 z-40 flex border-b bg-background">
          <div className="w-12 shrink-0 border-r" />
          {days.map((d, i) => (
            <div key={i} className={cn("flex-1 border-l px-1 py-1 text-center text-[11px] first:border-l-0", i === todayIndex ? "font-semibold text-primary" : "text-muted-foreground")}>
              <span className="capitalize">{d.toLocaleDateString(currentLocale, { weekday: "short" })}</span>{" "}
              <span className="font-mono tabular-nums">{d.getDate()}</span>
            </div>
          ))}
        </div>
      )}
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

        <div ref={colsRef} {...dropHandlers} className={cn("relative flex flex-1", accepting && "bg-primary/[0.02]")}>
          {/* Colonnes : heures pleines et demi-heures */}
          {days.map((_, day) => (
            <div key={day} className={cn("relative flex-1 border-l first:border-l-0", day === todayIndex && multi && "bg-primary/[0.03]")}>
              {Array.from({ length: range.end - range.start }, (_, i) => (
                <div key={i} className="border-b border-border/70" style={{ height: HOUR_H }}>
                  <div className="border-b border-dashed border-border/40" style={{ height: HOUR_H / 2 }} />
                </div>
              ))}
            </div>
          ))}

          {todayIndex >= 0 && nowMin >= range.start * 60 && nowMin <= range.end * 60 && (
            <div
              className="pointer-events-none absolute z-20 flex items-center"
              style={{ top: toY(nowMin), left: `${todayIndex * colPct}%`, width: `${colPct}%` }}
              aria-hidden
            >
              <span className="-ml-1 size-2 rounded-full bg-primary" />
              <span className="h-px flex-1 bg-primary" />
            </div>
          )}

          {shown.length === 0 && placingNow.length === 0 && !hover && (
            <p className="pointer-events-none absolute inset-x-0 top-1/3 px-6 text-center text-xs text-muted-foreground">
              {accepting ? t("grid.dropHere") : t("grid.empty")}
            </p>
          )}

          {/* Poses en cours d'enregistrement : le bloc est là tout de suite. */}
          {placingNow.map((p, i) => (
            <div
              key={`placing-${i}`}
              aria-hidden
              className={cn("pointer-events-none absolute z-10 overflow-hidden rounded-md border-l-[3px] px-1.5 text-[11px] leading-tight opacity-60 shadow-sm", statusClass({ status: p.item.status, isDone: false }))}
              style={{ top: toY(p.start), height: Math.max(toY(p.start + SNAP_MIN) - toY(p.start), 14), left: `calc(${p.day * colPct}% + 2px)`, width: `calc(${colPct}% - 4px)` }}
            >
              <span className="block truncate font-medium text-foreground">{p.item.name}</span>
            </div>
          ))}

          {/* Aperçu du quart d'heure visé pendant le glisser. */}
          {hover && incoming && (
            <div
              aria-hidden
              className="pointer-events-none absolute z-40 flex items-center gap-1 overflow-hidden rounded-md border-2 border-dashed border-primary bg-primary/10 px-1.5 text-[11px] leading-none text-primary"
              style={{ top: toY(hover.start), height: Math.max(toY(hover.start + SNAP_MIN) - toY(hover.start), 14), left: `calc(${hover.day * colPct}% + 2px)`, width: `calc(${colPct}% - 4px)` }}
            >
              <span className="font-mono font-semibold tabular-nums">{hhmm(hover.start)}</span>
              <span className="truncate">{incoming.name}</span>
            </div>
          )}

          {placed.map(({ item: slot, startMin, endMin, col, cols, day }) => {
            const key = slotKey(slot);
            const resizable = !!onMove && canResize(slot);
            const dragging = drag?.key === key;
            const saving = pending[key]?.base === slots && !dragging;
            const top = toY(startMin);
            const blockH = Math.max(toY(endMin) - top, 14);
            const width = colPct / cols;
            const label = `${slot.name} · ${multi ? `${days[day].toLocaleDateString(currentLocale, { weekday: "long" })} ` : ""}${hhmm(startMin)}–${hhmm(endMin)}${slot.projectName ? ` · ${slot.projectName}` : ""}`;
            const editable = onMove
              ? {
                  role: "button",
                  tabIndex: 0,
                  "aria-describedby": "day-grid-help",
                  onPointerDown: (e: PointerEvent<HTMLElement>) => startDrag(e, slot, "move"),
                  onPointerMove: moveDrag,
                  onPointerUp: (e: PointerEvent<HTMLElement>) => endDrag(slot, e),
                  onPointerCancel: () => setDrag(null),
                  onKeyDown: (e: KeyboardEvent<HTMLElement>) => onKey(e, slot),
                }
              : onOpenSlot
                ? {
                    role: "button",
                    tabIndex: 0,
                    onClick: () => onOpenSlot(slot),
                    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      onOpenSlot(slot);
                    },
                  }
                : {};
            return (
              <div
                key={key}
                aria-label={label}
                title={label}
                {...editable}
                className={cn(
                  "group absolute touch-none select-none overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight shadow-sm transition-[box-shadow,opacity] focus-visible:outline-2 focus-visible:outline-ring",
                  !onMove ? cn("z-10", onOpenSlot && "cursor-pointer hover:shadow-md") : dragging ? "z-30 cursor-grabbing shadow-lg" : "z-10 cursor-grab hover:shadow-md",
                  saving && "opacity-60",
                  statusClass(slot),
                )}
                style={{ top, height: blockH, left: `calc(${day * colPct + col * width}% + 2px)`, width: `calc(${width}% - 4px)` }}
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
                {onMove && onRemove && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(slot);
                    }}
                    aria-label={t("grid.remove", undefined, { name: slot.name })}
                    title={t("grid.removeTitle")}
                    className="absolute right-0.5 top-0.5 hidden rounded-sm bg-background/80 p-0.5 text-muted-foreground hover:text-destructive group-hover:block group-focus-within:block pointer-coarse:block pointer-coarse:p-1"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {onMove && (
        <p id="day-grid-help" className="sr-only">
          {multi ? t("grid.keyboardWeek") : t("grid.keyboard")}
          {onOpenSlot ? ` ${t("grid.keyboardOpen")}` : ""}
          {onRemove ? ` ${t("grid.keyboardRemove")}` : ""}
        </p>
      )}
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

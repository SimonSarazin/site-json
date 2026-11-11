import { useState } from "react";
import { toast } from "sonner";
import { CalendarClock, CalendarRange, Check, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useOpenProgress } from "../contexts/CompactModalContext";
import { useDay, useDaySlots, useMoveSlot, useRemoveSlot } from "../hooks/useCompactHeader";
import { dayItemTime, isSameDay, scopedStats } from "../lib/compactDay";
import { dropRequest } from "../lib/dayGrid";
import { formatMinutes } from "../lib/compactHeader";
import type { CompactDropItem } from "../types";
import { DayGrid } from "./DayGrid";
import { DayNav } from "./DayNav";
import { DayQueues } from "./DayQueues";
import { SummaryTiles } from "./FinanceParts";

interface TodayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Personne sur laquelle la communauté est focalisée (hors soi) : c'est sa journée qu'on ouvre. */
  person?: { id: string; name: string } | null;
}

/**
 * Fenêtre « Ma journée », ouverte par la pastille « Aujourd'hui » (comme le
 * legacy) : le relevé d'une journée — rendez-vous, temps passé, tâches et
 * sous-tâches terminées, par projet — avec navigation vers les jours
 * précédents ; grille horaire des créneaux (déplacer / étirer) ; files « En
 * cours » et « Next ». Focalisé sur un coéquipier, on ouvre sa journée — en
 * lecture seule — et on peut revenir à la sienne. « Ajouter à ma journée »
 * n'est pas porté.
 */
export function TodayDialog({ open, onOpenChange, person = null }: TodayDialogProps) {
  const t = useT("modules/compact");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[85dvh] w-[min(68rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none">
        {/* Rendu DANS la fenêtre : le jour consulté repart d'aujourd'hui à chaque ouverture. */}
        <DayView person={person} />
        <DialogDescription className="sr-only">{t("today.description")}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

function DayView({ person }: { person: TodayDialogProps["person"] }) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const [date, setDate] = useState(() => new Date());
  const [projectId, setProjectId] = useState<string | null>(null);
  // Journée du coéquipier focalisé par défaut ; « Ma journée » y revient.
  const [mine, setMine] = useState(false);
  const viewed = person && !mine ? person : null;
  const day = useDay(true, date, viewed?.id ?? null);
  const slots = useDaySlots(true, date, viewed?.id ?? null);
  const move = useMoveSlot();
  const removeSlot = useRemoveSlot();
  const openProgress = useOpenProgress();
  // Action glissée depuis une file vers la grille (sa journée seulement).
  const [incoming, setIncoming] = useState<CompactDropItem | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const atToday = isSameDay(date, new Date());
  const goTo = (next: Date) => {
    setDate(next);
    setProjectId(null);
  };

  const hour = (seconds: number | null) =>
    seconds ? new Date(seconds * 1000).toLocaleTimeString(currentLocale, { hour: "2-digit", minute: "2-digit" }) : "—";
  const dayLabel = date.toLocaleDateString(currentLocale, { weekday: "long", day: "numeric", month: "long" });

  const data = day.data;
  // Le projet filtré peut ne plus exister après un changement de jour.
  const filter = projectId && data?.projects.some((p) => p.projectId === projectId) ? projectId : null;
  const stats = data ? scopedStats(data, filter) : null;
  const actions = data ? (filter ? data.actions.filter((a) => a.projectId === filter) : data.actions) : [];

  const recap =
    day.error ? (
      <p className="py-10 text-center text-sm text-destructive">{day.error.message}</p>
    ) : !data || !stats ? (
      <div className="space-y-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    ) : data.actions.length === 0 && data.rendezvous.length === 0 ? (
      <div className="py-10 text-center">
        <Clock className="mx-auto mb-2 size-8 text-muted-foreground/50" />
        <p className="text-sm font-medium">{atToday ? t("today.emptyToday") : t("today.emptyDay", undefined, { day: dayLabel })}</p>
        <p className="text-xs text-muted-foreground">{atToday && !viewed ? t("today.emptyTodayText") : t("today.emptyDayText")}</p>
      </div>
    ) : (
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
        {data.rendezvous.length > 0 && (
          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              <CalendarClock className="size-3.5" />
              {t("today.rendezvous")}
              <span className="font-mono tabular-nums">{data.rendezvous.length}</span>
            </h3>
            <ul className="divide-y rounded-md border">
              {data.rendezvous.map((rv) => (
                <li key={rv.actionId} className="flex items-center gap-3 px-3 py-2">
                  <span className="w-12 shrink-0 font-mono text-xs tabular-nums">{hour(rv.startAt)}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm", rv.isDone && "text-muted-foreground line-through")}>{rv.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[rv.projectName || t("today.noProject"), rv.milestoneName].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {rv.isDone && <Check className="size-4 shrink-0 text-primary" aria-label={t("today.done")} />}
                </li>
              ))}
            </ul>
          </section>
        )}
  
        <SummaryTiles
          tiles={[
            { label: t("today.spent"), value: formatMinutes(stats.minutes), strong: true },
            { label: t("today.tasks"), value: String(stats.actions) },
            { label: t("today.subtasks"), value: String(stats.subtasks) },
            { label: t("today.projects"), value: String(stats.projects) },
          ]}
        />
  
        {data.projects.length > 1 && (
          <div role="group" aria-label={t("today.filter")} className="flex flex-wrap gap-1.5">
            {data.projects.map((p) => {
              const selected = filter === p.projectId;
              return (
                <button
                  key={p.projectId}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setProjectId(selected ? null : p.projectId)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                    selected ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {p.projectName || t("pledges.project")}
                  <span className="font-mono tabular-nums opacity-70">{formatMinutes(p.minutes)}</span>
                </button>
              );
            })}
          </div>
        )}
  
        <ul className="divide-y rounded-md border">
          {actions.map((a) => (
            <li key={a.actionId} className="flex gap-3 px-3 py-2.5">
              <span className="w-12 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-muted-foreground">{hour(dayItemTime(a))}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.name}</p>
                <p className="truncate text-xs text-muted-foreground">{[a.projectName, a.milestoneName].filter(Boolean).join(" · ")}</p>
                {a.subtasks.length > 0 && (
                  <ul className="mt-1.5 space-y-1">
                    {a.subtasks.map((s, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs">
                        <Check className="size-3 shrink-0 text-primary" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{s.label}</span>
                        <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                          {formatMinutes(s.minutes)}
                          {s.checkedAt ? ` · ${hour(s.checkedAt)}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">{formatMinutes(a.minutes)}</span>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <>
      <DialogHeader className="flex-row flex-wrap items-center gap-x-4 gap-y-2 space-y-0">
        <DialogTitle className="flex items-center gap-2">
          <Clock className="size-5 text-primary" />
          {viewed ? t("today.titleOf", undefined, { name: viewed.name }) : t("today.title")}
          <span className="text-sm font-normal text-muted-foreground">{dayLabel}</span>
        </DialogTitle>
        {person && (
          <div role="group" aria-label={t("today.whose")} className="flex rounded-md border p-0.5">
            {[
              { key: "person", label: person.name, pressed: !mine, onClick: () => setMine(false) },
              { key: "mine", label: t("today.title"), pressed: mine, onClick: () => setMine(true) },
            ].map((b) => (
              <button
                key={b.key}
                type="button"
                aria-pressed={b.pressed}
                onClick={() => {
                  b.onClick();
                  setProjectId(null);
                }}
                className={cn(
                  "max-w-40 truncate rounded px-2 py-0.5 text-xs transition-colors",
                  b.pressed ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
        <DayNav date={date} onChange={goTo} className="ml-auto mr-6" />
      </DialogHeader>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowGrid((v) => !v)}
          aria-pressed={showGrid}
          className={cn(
            "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors",
            showGrid ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <CalendarRange className="size-3.5" />
          {t("grid.title")}
          {slots.data && <span className="font-mono tabular-nums opacity-70">{slots.data.length}</span>}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        {showGrid && (
          <section aria-label={t("grid.title")} className="flex min-h-[18rem] flex-col lg:w-80 lg:shrink-0">
            {slots.error ? (
              <p className="py-6 text-center text-sm text-destructive">{slots.error.message}</p>
            ) : !slots.data ? (
              <Skeleton className="h-full min-h-[18rem] w-full" />
            ) : (
              <DayGrid
                days={[date]}
                slots={slots.data}
                // Les créneaux d'un coéquipier se regardent, ils ne se déplacent pas.
                onMove={viewed ? undefined : (slot, startAt, endAt) => move.mutateAsync({ slot, startAt, endAt })}
                incoming={incoming}
                onOpenSlot={openProgress ? (slot) => openProgress(slot) : undefined}
                onRemove={
                  viewed
                    ? undefined
                    : async (slot) => {
                        await removeSlot.mutateAsync(slot);
                        toast.success(t("grid.removed", undefined, { name: slot.name }));
                      }
                }
                onPlace={
                  viewed
                    ? undefined
                    : async (item, startAt, endAt) => {
                        const request = dropRequest(item, startAt, endAt, Math.floor(Date.now() / 1000));
                        await move.mutateAsync(request);
                        toast.success(t(request.markDone ? "grid.placedDone" : "grid.placed", undefined, { name: item.name }));
                      }
                }
              />
            )}
          </section>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{recap}</div>
      </div>

      {/* Hors du jour consulté : les files ne changent pas avec la date. */}
      <DayQueues personId={viewed?.id ?? null} onDragItem={viewed || !showGrid ? undefined : setIncoming} />
    </>
  );
}

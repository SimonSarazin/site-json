import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useCalendarDock, useCloseEditorOf, useCompactModal, useOpenSlotAction } from "../contexts/CompactModalContext";
import { useMoveSlot, useTeamSlots } from "../hooks/useCompactHeader";
import { periodBounds, periodDays, type CalendarView } from "../lib/calendarRange";
import { DOCKED_CALENDAR } from "../lib/dockedDialogs";
import type { CompactDropItem } from "../types";
import { DayGrid } from "./DayGrid";
import { DayNav } from "./DayNav";
import { MonthGrid } from "./MonthGrid";
import { SlotRangeMenu } from "./SlotRangeMenu";

interface CalendarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Projets du tableau de bord : le périmètre de l'équipe. */
  projectIds: string[];
  /** Projets où créer une action depuis une plage tracée (vues jour et semaine). */
  projects?: readonly { id: string; name: string }[];
}

const VIEWS: { value: CalendarView; key: string }[] = [
  { value: "day", key: "calendar.day" },
  { value: "week", key: "calendar.week" },
  { value: "month", key: "calendar.month" },
];

/**
 * Calendrier de l'équipe, ouvert depuis l'en-tête (comme le legacy) : les
 * créneaux posés sur tous les projets du tableau de bord, au jour, à la
 * semaine (la même grille horaire que « Ma journée », une colonne par jour)
 * ou au mois. On y navigue vers l'avant aussi, pour planifier ; déplacer ou
 * étirer un créneau passe par le même enregistrement, que le serveur
 * n'accepte que de qui a le droit. Un clic sur un créneau ouvre son action,
 * à droite du calendrier ; une plage tracée (jour, semaine) en crée une, datée
 * de la plage, au même endroit, ou y place une des miennes.
 */
export function CalendarDialog({ open, onOpenChange, projectIds, projects = [] }: CalendarDialogProps) {
  const t = useT("modules/compact");
  const { docked, actionId: editingId } = useCalendarDock("calendar");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex h-[90dvh] w-[min(80rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none xl:transition-[left,width] xl:duration-200 motion-reduce:transition-none",
          docked && DOCKED_CALENDAR,
        )}
        // Radix désactive une fenêtre recouverte par une autre : l'éditeur est à côté, le
        // calendrier reste actif (ouvrir un autre créneau, en déplacer un).
        style={docked ? { pointerEvents: "auto" } : undefined}
      >
        {/* Rendu DANS la fenêtre : vue et période repartent de la semaine en cours à chaque ouverture. */}
        <CalendarView projectIds={projectIds} projects={projects} editingId={editingId} />
        <DialogDescription className="sr-only">{t("calendar.description")}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

function CalendarView({
  projectIds,
  projects,
  editingId,
}: {
  projectIds: string[];
  projects: readonly { id: string; name: string }[];
  editingId: string | null;
}) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const [view, setView] = useState<CalendarView>("week");
  const [date, setDate] = useState(() => new Date());
  const days = periodDays(view, date);
  const slots = useTeamSlots(true, periodBounds(view, date), projectIds);
  const move = useMoveSlot();
  const openSlot = useOpenSlotAction("calendar");
  const openModal = useCompactModal();
  const closeEditorOf = useCloseEditorOf("calendar");
  const onMove = (slot: Parameters<typeof move.mutateAsync>[0]["slot"], startAt: number, endAt: number) => {
    closeEditorOf(slot.actionId);
    return move.mutateAsync({ slot, startAt, endAt });
  };
  // Calendrier d'équipe, comme le legacy : on place le créneau, sans toucher au statut ni au temps passé.
  const assign = async (item: CompactDropItem, startAt: number, endAt: number) => {
    closeEditorOf(item.actionId);
    await move.mutateAsync({ slot: { actionId: item.actionId, taskId: item.taskId ?? "", parentType: item.parentType }, startAt, endAt, place: true });
    toast.success(t("grid.placed", undefined, { name: item.name }));
  };
  const openDay = (day: Date) => {
    setDate(day);
    setView("day");
  };

  const short = { day: "numeric", month: "short" } as const;
  const title =
    view === "day"
      ? date.toLocaleDateString(currentLocale, { weekday: "long", day: "numeric", month: "long" })
      : view === "week"
        ? `${days[0].toLocaleDateString(currentLocale, short)} – ${days[6].toLocaleDateString(currentLocale, { ...short, year: "numeric" })}`
        : date.toLocaleDateString(currentLocale, { month: "long", year: "numeric" });
  // En vue mois, les cases des mois voisins ne comptent pas dans le total affiché.
  const inMonth = (startAt: number) => new Date(startAt * 1000).getMonth() === date.getMonth();
  const inPeriod = slots.data ? slots.data.filter((s) => view !== "month" || inMonth(s.startAt)).length : null;

  return (
    <>
      <DialogHeader className="flex-row flex-wrap items-center gap-x-4 gap-y-2 space-y-0 text-left">
        <DialogTitle className="flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
          {t("calendar.title")}
          <span className="text-sm font-normal capitalize text-muted-foreground">{title}</span>
          {inPeriod !== null && (
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-normal tabular-nums text-muted-foreground">
              {t("calendar.count", undefined, { count: inPeriod })}
            </span>
          )}
        </DialogTitle>
        <div className="ml-auto mr-6 flex flex-wrap items-center gap-3">
          <div role="group" aria-label={t("calendar.views")} className="flex rounded-md border p-0.5">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => setView(v.value)}
                aria-pressed={view === v.value}
                className={cn(
                  "rounded px-2.5 py-0.5 text-xs transition-colors",
                  view === v.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(v.key)}
              </button>
            ))}
          </div>
          <DayNav date={date} onChange={setDate} future unit={view} />
        </div>
      </DialogHeader>

      <section aria-label={t("calendar.title")} className="flex min-h-0 flex-1 flex-col">
        {projectIds.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("calendar.noProject")}</p>
        ) : slots.error ? (
          <p className="py-10 text-center text-sm text-destructive">{slots.error.message}</p>
        ) : !slots.data ? (
          <Skeleton className="h-full w-full" />
        ) : view === "month" ? (
          <MonthGrid month={date} days={days} slots={slots.data} onPickDay={openDay} onMove={onMove} onOpen={openSlot} activeActionId={editingId} />
        ) : (
          <DayGrid
            days={days}
            slots={slots.data}
            onMove={onMove}
            onOpenSlot={openSlot}
            activeActionId={editingId}
            renderSelection={
              openModal
                ? (range, close) => <SlotRangeMenu {...range} projects={projects} dock="calendar" onAssign={assign} onClose={close} />
                : undefined
            }
          />
        )}
      </section>
    </>
  );
}

// Chargée en lazy par `lazyDialogs` (`lazy()` attend un export par défaut).
export default CalendarDialog;

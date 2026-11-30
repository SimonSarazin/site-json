import { ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { shiftPeriod, type CalendarView } from "../lib/calendarRange";
import { fromDateInput, isSameDay, toDateInput } from "../lib/compactDay";

/**
 * Navigation d'un jour à l'autre (jour précédent, choix de la date, jour
 * suivant, aujourd'hui), commune à « Ma journée » et au calendrier de
 * l'équipe. Un relevé s'arrête à aujourd'hui ; un calendrier, qui sert aussi
 * à planifier, va au-delà (`future`). En vue semaine ou mois, les flèches
 * avancent d'autant (`unit`).
 */
export function DayNav({
  date,
  onChange,
  future = false,
  unit = "day",
  className,
}: {
  date: Date;
  onChange: (date: Date) => void;
  future?: boolean;
  unit?: CalendarView;
  className?: string;
}) {
  const t = useT("modules/compact");
  const today = new Date();
  const atToday = isSameDay(date, today);
  const label = { day: ["today.previous", "today.next"], week: ["calendar.prevWeek", "calendar.nextWeek"], month: ["calendar.prevMonth", "calendar.nextMonth"] }[unit];

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <button
        type="button"
        onClick={() => onChange(shiftPeriod(unit, date, -1))}
        aria-label={t(label[0])}
        title={t(label[0])}
        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
      </button>
      <Input
        type="date"
        value={toDateInput(date)}
        max={future ? undefined : toDateInput(today)}
        onChange={(e) => {
          const next = fromDateInput(e.target.value);
          if (next) onChange(next);
        }}
        aria-label={t("today.pick")}
        className="h-7 w-auto bg-background px-2 text-xs md:text-xs"
      />
      <button
        type="button"
        onClick={() => onChange(shiftPeriod(unit, date, 1))}
        disabled={!future && atToday}
        aria-label={t(label[1])}
        title={t(label[1])}
        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <ChevronRight className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => onChange(new Date())}
        disabled={atToday}
        className="ml-1 rounded-md border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
      >
        {t("today.today")}
      </button>
    </div>
  );
}

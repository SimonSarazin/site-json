import { useMemo } from "react";
import { AlertCircle, CheckCircle2, Circle, CircleCheck, Clock, Coins, ListTodo } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { countActions, filterActions, isDone } from "../lib/compactActions";
import type { CompactAction, CompactActionFilter } from "../types";
import { Panel } from "./Panel";

interface ActionsPanelProps {
  className?: string;
  actions: CompactAction[];
  loading: boolean;
  filter: CompactActionFilter;
  onFilterChange: (filter: CompactActionFilter) => void;
}

const FILTERS: { value: CompactActionFilter; key: string }[] = [
  { value: "all", key: "actions.filterAll" },
  { value: "todo", key: "actions.filterTodo" },
  { value: "done", key: "actions.filterDone" },
];

export function ActionsPanel({ className, actions, loading, filter, onFilterChange }: ActionsPanelProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const counts = useMemo(() => countActions(actions), [actions]);
  const shown = useMemo(() => filterActions(actions, filter), [actions, filter]);

  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(currentLocale, { day: "2-digit", month: "short" }) : "—";

  return (
    <Panel
      className={className}
      title={t("actions.title")}
      icon={<ListTodo className="size-4" />}
      tools={
        <>
          <div role="group" aria-label={t("actions.title")} className="flex rounded-md border p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => onFilterChange(f.value)}
                aria-pressed={filter === f.value}
                className={cn(
                  "rounded px-2 py-0.5 text-xs transition-colors",
                  filter === f.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(f.key)}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted-foreground">{t("actions.pending", undefined, { count: counts.todo })}</span>
        </>
      }
      footer={
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <CircleCheck className="size-3.5" />
            {t("actions.completed", undefined, { count: counts.done })}
          </span>
          <span className="flex items-center gap-1 text-primary">
            <AlertCircle className="size-3.5" />
            {t("actions.urgent", undefined, { count: counts.urgent })}
          </span>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("actions.empty")}</p>
      ) : (
        <ul className="space-y-1.5">
          {shown.map((action) => {
            const done = isDone(action);
            const fullyPaid = action.credits > 0 && (action.paymentStatus === "payed" || action.paid >= action.credits);
            return (
              <li key={action.id} className="flex gap-2.5 rounded-md border px-2.5 py-1.5">
                {done ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[13px] font-medium leading-snug", done && "text-muted-foreground line-through")}>
                    {action.importance === "urgent" && <AlertCircle className="mr-1 inline size-3.5 text-primary" aria-hidden />}
                    {action.name}
                  </p>
                  {action.parentName && <p className="truncate text-xs text-muted-foreground">{action.parentName}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {formatDate(action.startDate)} | {formatDate(action.endDate)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="size-3" />
                      {t("actions.minutes", undefined, { count: action.timeSpentMinutes })}
                    </span>
                    {action.credits > 0 && (
                      <span
                        className={cn("flex items-center gap-1 tabular-nums", fullyPaid && "text-primary")}
                        title={t("actions.paid", undefined, { paid: action.paid, credits: action.credits })}
                      >
                        <Coins className="size-3" />
                        {action.paid}/{action.credits}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

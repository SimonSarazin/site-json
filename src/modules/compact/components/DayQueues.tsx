import { CirclePlay, GripVertical, ListTodo, SkipForward } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useDayQueues } from "../hooks/useCompactHeader";
import { formatMinutes } from "../lib/compactHeader";
import { cn } from "@/lib/utils";
import type { CompactDropItem, CompactQueueAction } from "../types";

/**
 * Pied de « Ma journée », comme le legacy : les actions en cours et les
 * actions « next » de la personne regardée (`personId`, à défaut
 * l'utilisateur connecté ; contributeur, ou les ayant elle-même
 * passées dans cet état), avec leur temps posé et l'avancement des
 * sous-tâches. Une file vide n'est pas affichée ; si les deux le sont, rien.
 *
 * Avec `onDragItem`, une action se glisse sur la grille horaire pour y poser
 * un créneau d'un quart d'heure. Comme le legacy, une action à sous-tâches ne
 * se glisse pas : elle ne possède pas sa durée, ce sont ses sous-tâches qu'on
 * planifie.
 */
export function DayQueues({ personId = null, onDragItem }: { personId?: string | null; onDragItem?: (item: CompactDropItem | null) => void }) {
  const t = useT("modules/compact");
  const { tracking, next } = useDayQueues(true, personId);
  const queues = [
    { key: "tracking", title: t("queues.tracking"), icon: <CirclePlay className="size-3.5" />, query: tracking },
    { key: "next", title: t("queues.next"), icon: <SkipForward className="size-3.5" />, query: next },
  ];

  if (queues.every((q) => q.query.data && q.query.data.length === 0)) return null;

  return (
    <div className="grid shrink-0 gap-3 sm:grid-cols-2">
      {queues.map((q) =>
        q.query.data && q.query.data.length === 0 ? null : (
          <section key={q.key} aria-label={q.title} className="flex min-h-0 flex-col rounded-md border">
            <h3 className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {q.icon}
              {q.title}
              {q.query.data && <span className="ml-auto font-mono tabular-nums">{q.query.data.length}</span>}
            </h3>
            {q.query.error ? (
              <p className="px-3 py-2 text-xs text-destructive">{q.query.error.message}</p>
            ) : !q.query.data ? (
              <div className="space-y-1.5 p-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <ul className="max-h-36 divide-y overflow-y-auto">
                {q.query.data.map((a) => (
                  <QueueRow key={a.actionId} action={a} status={q.key === "tracking" ? "tracking" : "todo"} onDragItem={onDragItem} />
                ))}
              </ul>
            )}
          </section>
        ),
      )}
    </div>
  );
}

function QueueRow({ action, status, onDragItem }: { action: CompactQueueAction; status: string; onDragItem?: (item: CompactDropItem | null) => void }) {
  const t = useT("modules/compact");
  const draggable = !!onDragItem && action.subtasksTotal === 0;
  return (
    <li
      draggable={draggable}
      onDragStart={
        draggable
          ? (e) => {
              // Firefox ne lance pas le glisser sans donnée ; la grille lit l'action par onDragItem.
              e.dataTransfer.setData("text/plain", action.name);
              e.dataTransfer.effectAllowed = "move";
              onDragItem({ actionId: action.actionId, name: action.name, parentName: action.parentName, status, kind: "queue" });
            }
          : undefined
      }
      onDragEnd={draggable ? () => onDragItem(null) : undefined}
      title={draggable ? t("queues.dragHint") : onDragItem && action.subtasksTotal > 0 ? t("queues.noDragSubtasks") : undefined}
      className={cn("group flex items-center gap-2 px-3 py-1.5", draggable && "cursor-grab hover:bg-muted/60 active:cursor-grabbing")}
    >
      {draggable && <GripVertical className="-ml-1.5 size-3.5 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px]">{action.name}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {[action.parentName || t("today.noProject"), action.milestoneName].filter(Boolean).join(" · ")}
        </p>
      </div>
      <span className="flex shrink-0 flex-col items-end text-[11px] text-muted-foreground">
        {action.minutes > 0 && <span className="font-mono tabular-nums">{formatMinutes(action.minutes)}</span>}
        {action.subtasksTotal > 0 && (
          <span className="flex items-center gap-1">
            <ListTodo className="size-3" />
            <span className="font-mono tabular-nums">
              {action.subtasksDone}/{action.subtasksTotal}
            </span>
          </span>
        )}
      </span>
    </li>
  );
}

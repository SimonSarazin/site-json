import { useState } from "react";
import { Clock, FlaskConical, Hourglass } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { formatMinutes } from "../lib/compactHeader";
import { toTestProjects, waitedDays } from "../lib/compactToTest";
import type { CompactHeaderData } from "../types";

interface ToTestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toTest: NonNullable<CompactHeaderData["toTest"]>;
}

/**
 * Fenêtre « À tester », ouverte par la pastille du même nom (comme le
 * legacy) : la file des tâches rendues qui attendent d'être testées, de la
 * plus ancienne à la plus récente, filtrable par projet. Lecture seule :
 * « Terminer » (passer la tâche à terminé) n'est pas porté.
 */
export function ToTestDialog({ open, onOpenChange, toTest }: ToTestDialogProps) {
  const t = useT("modules/compact");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] w-[min(42rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="size-5 text-primary" />
            {t("totest.title")}
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums text-muted-foreground">{toTest.count}</span>
          </DialogTitle>
          <DialogDescription>{t("totest.description", undefined, { days: toTest.days })}</DialogDescription>
        </DialogHeader>

        <ToTestQueue toTest={toTest} />
      </DialogContent>
    </Dialog>
  );
}

/** File filtrable, rendue DANS la fenêtre : le filtre repart de zéro à chaque ouverture. */
function ToTestQueue({ toTest }: { toTest: ToTestDialogProps["toTest"] }) {
  const t = useT("modules/compact");
  const [projectId, setProjectId] = useState<string | null>(null);
  const projects = toTestProjects(toTest.items);
  // Le projet filtré a pu se vider entre deux rafraîchissements : on retombe sur tout.
  const filter = projectId && projects.some((p) => p.projectId === projectId) ? projectId : null;
  const shown = filter ? toTest.items.filter((a) => a.projectId === filter) : toTest.items;
  const now = new Date();

  const waited = (since: number) => {
    const days = waitedDays(since, now);
    if (days === null) return null;
    if (days === 0) return t("totest.today");
    if (days === 1) return t("totest.yesterday");
    return t("totest.since", undefined, { days });
  };

  return (
    <>
      {/* Une seule puce ne filtre rien : on n'en montre que s'il y a un choix. */}
      {projects.length > 1 && (
        <div role="group" aria-label={t("totest.filter")} className="flex flex-wrap gap-1.5">
          {[{ projectId: null as string | null, projectName: t("totest.allProjects"), count: toTest.items.length }, ...projects].map((p) => {
            const selected = filter === p.projectId;
            return (
              <button
                key={p.projectId ?? "*"}
                type="button"
                aria-pressed={selected}
                onClick={() => setProjectId(p.projectId)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                  selected ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {p.projectName || t("pledges.project")}
                <span className="font-mono tabular-nums opacity-70">{p.count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto rounded-md border">
        {shown.length === 0 ? (
          <div className="py-10 text-center">
            <FlaskConical className="mx-auto mb-2 size-8 text-muted-foreground/50" />
            <p className="text-sm font-medium">{t("totest.emptyTitle")}</p>
            <p className="text-xs text-muted-foreground">{t("totest.emptyText", undefined, { days: toTest.days })}</p>
          </div>
        ) : (
          <ul className="divide-y">
            {shown.map((a) => {
              const since = waited(a.waitingSince);
              return (
                <li key={a.actionId} className="flex items-start gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.name || t("totest.task")}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[
                        a.projectName || t("pledges.project"),
                        a.milestoneName,
                        a.declaredBy && t("totest.by", undefined, { name: a.declaredBy }),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-1 text-xs">
                    {since && (
                      <span className="flex items-center gap-1 text-primary">
                        <Hourglass className="size-3" />
                        {since}
                      </span>
                    )}
                    {a.minutes > 0 && (
                      <span className="flex items-center gap-1 font-mono tabular-nums text-muted-foreground">
                        <Clock className="size-3" />
                        {formatMinutes(a.minutes)}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

import { Receipt } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { groupPayables } from "../lib/compactPayables";
import type { CompactHeaderData } from "../types";
import { useOpenGroups } from "../hooks/useOpenGroups";
import { Fig, ProgressBar, ProjectGroup, SummaryTiles } from "./FinanceParts";

interface PayablesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payables: NonNullable<CompactHeaderData["payables"]>;
}

/**
 * Fenêtre « À payer », ouverte par la pastille du même nom (comme le legacy) :
 * les actions terminées sur les projets que vous administrez dont les
 * contributeurs ne sont pas entièrement payés, groupées par projet puis par
 * jalon — l'unité de paiement. Lecture seule : « Payer le jalon » n'est pas
 * porté.
 */
export function PayablesDialog({ open, onOpenChange, payables }: PayablesDialogProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const euro = (n: number) =>
    new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const projects = groupPayables(payables.items);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] w-[min(50rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="size-5 text-primary" />
            {t("payables.title")}
          </DialogTitle>
          <DialogDescription>{t("payables.description", undefined, { days: payables.days })}</DialogDescription>
        </DialogHeader>

        <SummaryTiles
          tiles={[
            { label: t("payables.remaining"), value: euro(payables.totalRemaining), strong: true },
            { label: t("payables.credits"), value: euro(payables.totalCredits) },
            { label: t("payables.paid"), value: euro(payables.totalPaid) },
            { label: t("payables.count", undefined, { days: payables.days }), value: String(payables.count) },
          ]}
        />

        <PayablesGroups projects={projects} euro={euro} payables={payables} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Liste repliable, rendue DANS la fenêtre : Radix la démonte à la fermeture,
 * donc les projets dépliés repartent de zéro à chaque ouverture (legacy).
 */
function PayablesGroups({
  projects,
  euro,
  payables,
}: {
  projects: ReturnType<typeof groupPayables>;
  euro: (n: number) => string;
  payables: PayablesDialogProps["payables"];
}) {
  const t = useT("modules/compact");
  const folding = useOpenGroups(projects.length);
  const { currentLocale } = useLocalization();
  const day = (seconds: number | null) =>
    seconds ? new Date(seconds * 1000).toLocaleDateString(currentLocale, { day: "numeric", month: "short", year: "numeric" }) : "";
  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
      {projects.length === 0 ? (
        <div className="py-10 text-center">
          <Receipt className="mx-auto mb-2 size-8 text-muted-foreground/50" />
          <p className="text-sm font-medium">{t("payables.emptyTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("payables.emptyText", undefined, { days: payables.days })}</p>
        </div>
      ) : (
        projects.map((project) => {
          const key = `${project.projectId}|${project.name}`;
          return (
            <ProjectGroup
              key={key}
              name={project.name || t("pledges.project")}
              amount={t("pledges.groupDue", undefined, { amount: euro(project.remaining) })}
              open={folding.isOpen(key)}
              collapsible={folding.collapsible}
              onToggle={() => folding.toggle(key)}
            >
              {project.milestones.map((m) => (
                <div key={m.milestoneId || "-"} className="border-t first:border-t-0">
                  <p className="flex items-center gap-2 px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    <span className="min-w-0 flex-1 truncate">{m.milestoneId ? m.name || t("payables.milestone") : t("payables.noMilestone")}</span>
                    <span className="font-mono tabular-nums text-foreground">{euro(m.remaining)}</span>
                  </p>
                  <ul className="divide-y">
                    {m.items.map((p) => (
                      <li key={p.actionId} className="px-3 py-2.5">
                        <p className="truncate text-sm font-medium">{p.actionName || t("payables.action")}</p>
                        {p.doneAt && <p className="text-xs text-muted-foreground">{t("payables.doneOn", undefined, { date: day(p.doneAt) })}</p>}
                        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                          <Fig label={t("payables.creditsShort")} value={euro(p.credits)} />
                          <Fig label={t("payables.paidShort")} value={euro(p.paid)} />
                          {p.pending > 0 && <Fig label={t("pledges.pending")} value={euro(p.pending)} />}
                          <Fig label={t("pledges.left")} value={euro(p.remaining)} accent />
                        </p>
                        {p.contributors.length > 0 ? (
                          <p className="mt-1.5 flex flex-wrap gap-1.5">
                            {p.contributors.map((c) => (
                              <span key={c.id} className="rounded-full border px-2 py-0.5 text-[11px]">
                                {c.name || t("payables.contributor")}{" "}
                                <b className="font-mono font-semibold tabular-nums text-primary">{euro(c.due)}</b>
                              </span>
                            ))}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-[11px] italic text-muted-foreground">{t("payables.noContributor")}</p>
                        )}
                        <ProgressBar percent={p.credits > 0 ? (p.paid / p.credits) * 100 : 0} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </ProjectGroup>
          );
        })
      )}
    </div>
  );
}

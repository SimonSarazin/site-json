import { useState } from "react";
import { Landmark, Receipt } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useCompactModal, useCurrentCompactModal } from "../contexts/CompactModalContext";
import { groupPayables } from "../lib/compactPayables";
import { DOCKED_LIST } from "../lib/dockedDialogs";
import type { CompactHeaderData } from "../types";
import { useOpenGroups } from "../hooks/useOpenGroups";
import { Fig, ProgressBar, ProjectGroup, SummaryTiles } from "./FinanceParts";
import { MilestonePayoutDialog, type PayoutTarget } from "./MilestonePayoutDialog";

interface PayablesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payables: NonNullable<CompactHeaderData["payables"]>;
}

/**
 * Fenêtre « À payer », ouverte par la pastille du même nom (comme le legacy) :
 * les actions terminées sur les projets que vous administrez dont les
 * contributeurs ne sont pas entièrement payés, groupées par projet puis par
 * jalon — l'unité de paiement. « Payer le jalon » ouvre la feuille de
 * virement, puis enregistre le paiement de tous ses contributeurs. Une action
 * cliquée s'ouvre en édition à côté ; la liste reste active pour passer à une
 * autre (cliquer dehors ferme l'éditeur, le clic ouvre la suivante).
 */
export function PayablesDialog({ open, onOpenChange, payables }: PayablesDialogProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const euro = (n: number) =>
    new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const projects = groupPayables(payables.items);
  const current = useCurrentCompactModal();
  const editingId = current?.kind === "editAction" && current.dock === "list" ? current.actionId : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex max-h-[85dvh] w-[min(50rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none xl:transition-[left,width] xl:duration-200 motion-reduce:transition-none",
          editingId && DOCKED_LIST,
        )}
        // Radix désactive les clics sur une fenêtre recouverte par une autre : ici, elle reste à côté.
        style={editingId ? { pointerEvents: "auto" } : undefined}
      >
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

        <PayablesGroups projects={projects} euro={euro} payables={payables} editingId={editingId} />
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
  editingId,
}: {
  projects: ReturnType<typeof groupPayables>;
  euro: (n: number) => string;
  payables: PayablesDialogProps["payables"];
  editingId: string | null;
}) {
  const t = useT("modules/compact");
  const openModal = useCompactModal();
  const folding = useOpenGroups(projects.length);
  const [payout, setPayout] = useState<PayoutTarget | null>(null);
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
                  <div className="flex flex-wrap items-center gap-2 px-3 pb-1 pt-2">
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                      {m.milestoneId ? m.name || t("payables.milestone") : t("payables.noMilestone")}
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums">{euro(m.remaining)}</span>
                    {/* Sans jalon, pas de trésorerie à débiter : pas de paiement groupé (legacy). */}
                    {m.milestoneId && m.remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => setPayout({ projectId: project.projectId, milestoneId: m.milestoneId, name: m.name || t("payables.milestone") })}
                        className="flex h-7 items-center gap-1 rounded-md border border-primary/40 px-2.5 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <Landmark className="size-3.5" aria-hidden />
                        {t("payout.open", undefined, { amount: euro(m.remaining) })}
                      </button>
                    )}
                  </div>
                  <ul className="divide-y">
                    {m.items.map((p) => (
                      <li
                        key={p.actionId}
                        className={cn(
                          "relative px-3 py-2.5 transition-colors",
                          openModal && p.projectId && "hover:bg-muted/40",
                          p.actionId === editingId && "bg-primary/5",
                        )}
                      >
                        {openModal && p.projectId ? (
                          // Toute la ligne est cliquable (`after:` couvre le <li>, qui n'a pas d'autre contrôle).
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-current={p.actionId === editingId ? "true" : undefined}
                            title={t("payables.edit")}
                            onClick={() => openModal({ kind: "editAction", projectId: p.projectId, actionId: p.actionId, dock: "list" })}
                            className={cn(
                              "block w-full cursor-pointer truncate text-left text-sm font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring",
                              p.actionId === editingId && "text-primary",
                            )}
                          >
                            {p.actionName || t("payables.action")}
                          </button>
                        ) : (
                          <p className="truncate text-sm font-medium">{p.actionName || t("payables.action")}</p>
                        )}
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
      <MilestonePayoutDialog target={payout} onClose={() => setPayout(null)} />
    </div>
  );
}

// Chargée en lazy par DashboardHeader (`lazy()` attend un export par défaut).
export default PayablesDialog;

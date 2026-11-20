import { toast } from "sonner";
import { Check, Coins, HandCoins, Hourglass } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { usePayFinancer } from "../hooks/useCompactDashboard";
import { groupPromises, outstanding, paidPercent, promiseState } from "../lib/compactPromises";
import type { CompactHeaderData, CompactPromise } from "../types";
import { useOpenGroups } from "../hooks/useOpenGroups";
import { AmountForm, Fig, ProgressBar, ProjectGroup, SummaryTiles } from "./FinanceParts";

interface PromisesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  promises: NonNullable<CompactHeaderData["promises"]>;
}

/**
 * Fenêtre « Mes promesses de financement », ouverte par la pastille « À
 * verser » (comme le legacy) : totaux, puis les engagements groupés par
 * projet. « Verser » enregistre un versement sur une promesse, au plus ce
 * qui reste une fois déduits les versements déjà en attente.
 */
export function PromisesDialog({ open, onOpenChange, promises }: PromisesDialogProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const euro = (n: number) =>
    new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const groups = groupPromises(promises.items);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] w-[min(46rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandCoins className="size-5 text-primary" />
            {t("pledges.title")}
          </DialogTitle>
          <DialogDescription>{t("pledges.description")}</DialogDescription>
        </DialogHeader>

        <SummaryTiles
          tiles={[
            { label: t("pledges.remaining"), value: euro(promises.totalRemaining), strong: true },
            { label: t("pledges.engaged"), value: euro(promises.totalEngaged) },
            { label: t("pledges.paid"), value: euro(promises.totalPaid) },
          ]}
        />

        <PromisesGroups groups={groups} euro={euro} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Liste repliable, rendue DANS la fenêtre : Radix la démonte à la fermeture,
 * donc les projets dépliés repartent de zéro à chaque ouverture (legacy).
 */
function PromisesGroups({ groups, euro }: { groups: ReturnType<typeof groupPromises>; euro: (n: number) => string }) {
  const t = useT("modules/compact");
  const folding = useOpenGroups(groups.length);
  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
      {groups.length === 0 ? (
        <div className="py-10 text-center">
          <HandCoins className="mx-auto mb-2 size-8 text-muted-foreground/50" />
          <p className="text-sm font-medium">{t("pledges.emptyTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("pledges.emptyText")}</p>
        </div>
      ) : (
        groups.map((group) => {
          const key = `${group.projectId}|${group.name}`;
          return (
            <ProjectGroup
              key={key}
              name={group.name || t("pledges.project")}
              amount={group.remaining > 0 ? t("pledges.groupDue", undefined, { amount: euro(group.remaining) }) : t("pledges.settled")}
              amountMuted={group.remaining <= 0}
              open={folding.isOpen(key)}
              collapsible={folding.collapsible}
              onToggle={() => folding.toggle(key)}
            >
              <ul className="divide-y">
                {group.items.map((p, i) => {
                  const state = promiseState(p);
                  return (
                    <li key={`${p.answerId}-${i}`} className="flex items-start gap-3 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.poste || t("pledges.expense")}</p>
                        <p className="truncate text-xs text-muted-foreground">{t("pledges.via", undefined, { name: p.financerName })}</p>
                        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                          <Fig label={t("pledges.engaged")} value={euro(p.engaged)} />
                          <Fig label={t("pledges.paidShort")} value={euro(p.paid)} />
                          {p.pending > 0 && <Fig label={t("pledges.pending")} value={euro(p.pending)} />}
                          <Fig label={t("pledges.left")} value={euro(p.remaining)} accent />
                        </p>
                        <ProgressBar percent={paidPercent(p)} />
                        {state === "due" && <PayPromise promise={p} euro={euro} />}
                      </div>
                      <span
                        className={cn(
                          "mt-0.5 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                          state === "settled" && "bg-primary text-primary-foreground",
                          state === "awaiting" && "border border-primary/40 text-primary",
                          state === "due" && "bg-muted text-muted-foreground",
                        )}
                      >
                        {state === "settled" && <Check className="size-3" />}
                        {state === "awaiting" && <Hourglass className="size-3" />}
                        {t(`pledges.state_${state}`)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </ProjectGroup>
          );
        })
      )}
    </div>
  );
}

/** « Verser » sur une promesse : par défaut, tout ce qui reste à verser maintenant. */
function PayPromise({ promise: p, euro }: { promise: CompactPromise; euro: (n: number) => string }) {
  const t = useT("modules/compact");
  const pay = usePayFinancer();
  const max = outstanding(p);
  // Sans sa ligne dans la réponse AAP, le serveur ne saurait pas où écrire.
  if (!p.target.answerId || !p.target.depenseKey || !p.financerId) return null;

  return (
    <div className="mt-2">
      <AmountForm
        openLabel={t("pledges.pay")}
        icon={<Coins className="size-4" />}
        amountLabel={t("pledges.payAmount", undefined, { poste: p.poste || t("pledges.expense") })}
        confirmLabel={t("pledges.pay")}
        initial={max}
        max={max}
        tooHigh={t("pledges.tooHigh", undefined, { max: euro(max) })}
        // Toast d'échec : `usePayFinancer`. L'échec remonte au formulaire, qui garde la saisie.
        onSubmit={async (amount) => {
          const { validated } = await pay.mutateAsync({ target: p.target, financerId: p.financerId, amount });
          toast.success(validated ? t("finance.paidValidated") : t("finance.paidPending"));
        }}
      />
    </div>
  );
}

// Chargée en lazy par DashboardHeader (`lazy()` attend un export par défaut).
export default PromisesDialog;

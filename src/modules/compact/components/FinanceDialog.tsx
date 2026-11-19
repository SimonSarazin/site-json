import { useState } from "react";
import { toast } from "sonner";
import { Check, ChevronRight, Coins, HandCoins, Hourglass, Info, ListTodo, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useCompactModal, useCurrentCompactModal } from "../contexts/CompactModalContext";
import { useCompactActions, usePayFinancer, usePledge, useProjectFinance } from "../hooks/useCompactDashboard";
import { actionStage, milestoneFunding, pledgeGap, percent } from "../lib/compactFinance";
import { DOCKED_FINANCE } from "../lib/dockedDialogs";
import type { CompactFinanceMilestone, CompactFinancer } from "../types";
import { AmountForm, SummaryTiles } from "./FinanceParts";

interface FinanceDialogProps {
  /** Projet dont on montre le financement ; null : fenêtre fermée. */
  project: { id: string; name: string } | null;
  onClose: () => void;
  rangeDays: number;
}

/**
 * Fenêtre « Coût & financement » d'un projet, ouverte par son badge de
 * financement (comme le legacy) : jauge promis / reçu / dépensé sur le budget,
 * puis les jalons budgétisés avec leurs financeurs et leurs versements. Un
 * jalon cliqué s'ouvre, et ses actions s'affichent dans une carte à droite ;
 * une action cliquée s'ouvre en édition encore à droite. On y promet un
 * financement (pour soi ou une organisation qu'on administre) et on enregistre
 * un versement sur une promesse qu'on peut payer ; le serveur revalide ces
 * droits. Valider un versement, retirer une promesse et activer le financement
 * ne sont pas portés.
 */
export function FinanceDialog({ project, onClose, rangeDays }: FinanceDialogProps) {
  const t = useT("modules/compact");
  // Jalon dont les actions s'affichent à droite ; vidé à la fermeture.
  const [milestone, setMilestone] = useState<CompactFinanceMilestone | null>(null);
  const current = useCurrentCompactModal();
  const editingId = milestone && current?.kind === "editAction" && current.dock === "finance" ? current.actionId : null;
  const close = () => {
    setMilestone(null);
    onClose();
  };
  return (
    <Dialog open={!!project} onOpenChange={(open) => !open && close()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          // Une fenêtre sans fond : ses cartes (le financement, les actions du jalon) font la forme.
          "flex max-h-[88dvh] w-[min(64rem,calc(100vw-2rem))] max-w-none gap-4 rounded-none border-0 bg-transparent p-0 shadow-none sm:max-w-none lg:transition-[left,width] lg:duration-200 motion-reduce:transition-none",
          milestone && "lg:w-[min(89rem,calc(100vw-2rem))]",
          editingId && DOCKED_FINANCE,
        )}
        // Radix désactive une fenêtre recouverte par une autre : l'éditeur est à côté, on
        // passe d'une action du jalon à l'autre.
        style={editingId ? { pointerEvents: "auto" } : undefined}
        // Échap dans un formulaire de montant ne referme que ce formulaire ; sinon il
        // ferme d'abord les actions du jalon.
        onEscapeKeyDown={(e) => {
          if (e.target instanceof Element && e.target.closest("[data-amount-form]")) e.preventDefault();
          else if (milestone) {
            e.preventDefault();
            setMilestone(null);
          }
        }}
      >
        {/* Rendu DANS la fenêtre : les jalons dépliés repartent de zéro à chaque ouverture. */}
        {project && (
          <FinanceView project={project} rangeDays={rangeDays} milestone={milestone} onMilestone={setMilestone} editingId={editingId} />
        )}
        <DialogDescription className="sr-only">{t("finance.description")}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

const CARD = "flex min-h-0 flex-col rounded-lg border bg-background shadow-lg";

function FinanceView({
  project,
  rangeDays,
  milestone,
  onMilestone,
  editingId,
}: {
  project: { id: string; name: string };
  rangeDays: number;
  milestone: CompactFinanceMilestone | null;
  onMilestone: (milestone: CompactFinanceMilestone | null) => void;
  editingId: string | null;
}) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const finance = useProjectFinance(project.id);
  // Jalons dépliés (un seul jalon : déplié d'office).
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const euro = (n: number) =>
    new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

  const data = finance.data;
  const body = finance.error ? (
    <Notice title={t("finance.errorTitle")} text={finance.error.message} />
  ) : !data ? (
    <div className="space-y-3">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  ) : (
    (() => {
      const promisedPct = percent(data.financed, data.budget);
      const receivedPct = percent(data.received, data.budget);
      const spentPct = percent(data.spent, data.budget);
      // « Couvert » n'a de sens que pour un jalon qui a un budget.
      const budgeted = data.milestones.filter((m) => m.target > 0);
      const covered = budgeted.filter((m) => m.reached).length;
      const pledges = data.milestones.reduce((n, m) => n + m.financers.length, 0);
      return (
        <div className="space-y-5">
          <section className="space-y-3">
            {data.budget > 0 ? (
              <>
                <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
                  <span className="font-mono text-4xl font-semibold leading-none tabular-nums text-primary">
                    {promisedPct}
                    <span className="text-lg">%</span>
                  </span>
                  <span className="flex flex-col">
                    <span className="font-mono text-lg font-semibold tabular-nums">{euro(data.financed)}</span>
                    <span className="text-xs text-muted-foreground">{t("finance.promisedOf", undefined, { budget: euro(data.budget) })}</span>
                  </span>
                  {data.financed < data.budget && (
                    <span className="ml-auto text-sm font-medium text-primary">
                      {t("finance.gap", undefined, { amount: euro(data.budget - data.financed) })}
                    </span>
                  )}
                </div>
                <Rail
                  promised={promisedPct}
                  received={receivedPct}
                  spent={spentPct}
                  label={t("finance.rail", undefined, { promised: promisedPct, received: receivedPct, spent: spentPct })}
                  size="lg"
                />
                <Legend />
              </>
            ) : (
              // Sans budget, un pourcentage ne mesure rien : on dit ce qui est promis.
              <div className="flex flex-col">
                <span className="font-mono text-2xl font-semibold tabular-nums">{euro(data.financed)}</span>
                <span className="text-xs text-muted-foreground">{t("finance.noBudgetTotal")}</span>
              </div>
            )}
            <SummaryTiles
              tiles={[
                { label: t("finance.received"), value: euro(data.received), strong: true },
                { label: t("finance.spent"), value: euro(data.spent) },
                budgeted.length > 0
                  ? { label: t("finance.coveredCount"), value: `${covered}/${budgeted.length}` }
                  : { label: t("finance.pledges"), value: String(pledges) },
              ]}
            />
          </section>

          <section>
            <h3 className="mb-2 flex items-baseline gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("finance.milestones")}
              <span className="font-normal normal-case tracking-normal">{t("finance.milestonesSub")}</span>
            </h3>
            {!data.financeActive && data.milestones.length > 0 && (
              <Notice title={t("finance.inactiveTitle")} text={t("finance.inactiveText")} />
            )}
            {data.milestones.length === 0 ? (
              <div className="rounded-md border py-8 text-center">
                <p className="text-sm font-medium">
                  {data.closedCount > 0 ? t("finance.allClosedTitle") : t("finance.emptyTitle")}
                </p>
                <p className="px-6 text-xs text-muted-foreground">
                  {data.closedCount > 0
                    ? t("finance.allClosedText", undefined, { count: data.closedCount })
                    : data.financeActive
                      ? t("finance.emptyText")
                      : t("finance.inactiveText")}
                </p>
              </div>
            ) : (
              <ul className="mt-2 divide-y rounded-md border">
                {data.milestones.map((m) => (
                  <MilestoneRow
                    key={m.id}
                    milestone={m}
                    identities={data.identities}
                    euro={euro}
                    expanded={data.milestones.length === 1 || expanded.has(m.id)}
                    showingActions={milestone?.id === m.id}
                    // Ouvrir un jalon le déplie et montre ses actions à droite ; recliquer le referme.
                    onToggle={() => {
                      const showing = milestone?.id === m.id;
                      setExpanded((prev) => {
                        const next = new Set(prev);
                        if (showing) next.delete(m.id);
                        else next.add(m.id);
                        return next;
                      });
                      onMilestone(showing ? null : m);
                    }}
                  />
                ))}
              </ul>
            )}
            {data.milestones.length > 0 && data.closedCount > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">{t("finance.closedNote", undefined, { count: data.closedCount })}</p>
            )}
          </section>
        </div>
      );
    })()
  );

  return (
    <>
      {/* Sur un petit écran, les actions du jalon prennent la place du financement. */}
      <div className={cn(CARD, "relative min-w-0 flex-1 gap-4 p-6", milestone && "max-lg:hidden")}>
        <DialogHeader className="text-left">
          <DialogTitle className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pr-6">
            <Coins className="size-5 text-primary" />
            {t("finance.title")}
            <span className="min-w-0 basis-full truncate text-sm font-normal text-muted-foreground sm:basis-auto">{data?.name || project.name}</span>
          </DialogTitle>
        </DialogHeader>
        <DialogClose
          aria-label={t("finance.close")}
          className="absolute right-4 top-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" />
        </DialogClose>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">{body}</div>
      </div>
      {milestone && (
        <MilestoneActions
          projectId={project.id}
          milestone={milestone}
          rangeDays={rangeDays}
          euro={euro}
          editingId={editingId}
          onClose={() => onMilestone(null)}
        />
      )}
    </>
  );
}

/** Barre promis / reçu / dépensé, à la même échelle (le budget). */
function Rail({ promised, received, spent, label, size = "sm" }: { promised: number; received: number; spent: number; label: string; size?: "sm" | "lg" }) {
  return (
    <span role="img" aria-label={label} className={cn("relative block overflow-hidden rounded-full bg-muted", size === "lg" ? "h-3" : "h-1.5")}>
      <span className="absolute inset-y-0 left-0 bg-primary/25" style={{ width: `${promised}%` }} />
      <span className="absolute inset-y-0 left-0 bg-primary/60" style={{ width: `${received}%` }} />
      <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${spent}%` }} />
    </span>
  );
}

function Legend() {
  const t = useT("modules/compact");
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {[
        { label: t("finance.promised"), cls: "bg-primary/25" },
        { label: t("finance.received"), cls: "bg-primary/60" },
        { label: t("finance.spent"), cls: "bg-primary" },
      ].map((l) => (
        <span key={l.label} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2.5 rounded-full", l.cls)} />
          {l.label}
        </span>
      ))}
    </div>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-2 flex gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <span>
        <strong className="block text-sm font-medium">{title}</strong>
        <span className="text-muted-foreground">{text}</span>
      </span>
    </div>
  );
}

/**
 * Un jalon : replié, une ligne qui dit l'essentiel (ce qu'il manque, ou
 * qu'il est couvert) ; déplié, ses promesses et versements, puis de quoi
 * promettre. Un jalon sans budget ni promesse reste une ligne discrète, sans
 * barre ni zéros.
 */
function MilestoneRow({
  milestone: m,
  identities,
  euro,
  expanded,
  onToggle,
  showingActions,
}: {
  milestone: CompactFinanceMilestone;
  identities: { id: string; name: string }[];
  euro: (n: number) => string;
  expanded: boolean;
  onToggle: () => void;
  showingActions: boolean;
}) {
  const t = useT("modules/compact");
  const funding = milestoneFunding(m);
  const pct = { promised: percent(m.raised, m.target), received: percent(m.paid, m.target), spent: percent(m.spent, m.target) };
  const canPledge = !!m.answerId && identities.length > 0;
  const facts = [
    funding.kind === "short" || funding.kind === "covered"
      ? t("finance.promisedOfShort", undefined, { raised: euro(m.raised), target: euro(m.target) })
      : funding.kind === "unbudgeted"
        ? t("finance.noBudgetHint")
        : null,
    m.paid > 0 ? t("finance.receivedShort", undefined, { amount: euro(m.paid) }) : null,
    m.spent > 0 ? t("finance.spentShort", undefined, { amount: euro(m.spent) }) : null,
    m.financers.length > 0 ? t("finance.pledgesCount", undefined, { count: m.financers.length }) : null,
  ].filter(Boolean);

  return (
    <li className={cn(showingActions && "bg-primary/5")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-current={showingActions ? "true" : undefined}
        title={t("finance.showActions")}
        className="group flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <ChevronRight
          aria-hidden
          className={cn(
            "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
            expanded && "rotate-90",
          )}
        />
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="flex items-baseline gap-3">
            <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", funding.kind === "empty" && "text-muted-foreground")} title={m.name}>
              {m.name}
            </span>
            <FundingTag funding={funding} raised={m.raised} euro={euro} />
          </span>
          {funding.kind !== "empty" && (
            <>
              {(funding.kind === "short" || funding.kind === "covered") && <Rail {...pct} label={t("finance.rail", undefined, pct)} />}
              <span className="block text-xs text-muted-foreground">{facts.join(" · ")}</span>
            </>
          )}
        </span>
      </button>

      {expanded && (
        <div className="space-y-3 px-3 pb-3 pl-9">
          {m.financers.length > 0 ? (
            <section aria-label={t("finance.pledges")} className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{t("finance.pledges")}</h4>
              <ul className="space-y-2">
                {m.financers.map((f, i) => (
                  <FinancerCard key={f.id || i} financer={f} euro={euro} />
                ))}
              </ul>
            </section>
          ) : (
            <p className="text-xs text-muted-foreground">{t("finance.noPledgeYet")}</p>
          )}
          {canPledge && <PledgeForm milestone={m} identities={identities} />}
        </div>
      )}
    </li>
  );
}

/** L'étiquette d'un jalon : la seule chose à lire quand on cherche où mettre de l'argent. */
function FundingTag({ funding, raised, euro }: { funding: ReturnType<typeof milestoneFunding>; raised: number; euro: (n: number) => string }) {
  const t = useT("modules/compact");
  if (funding.kind === "covered") {
    return (
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
        <Check className="size-3" aria-hidden />
        {t("finance.covered")}
      </span>
    );
  }
  if (funding.kind === "short") {
    return <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-primary">{t("finance.gap", undefined, { amount: euro(funding.gap) })}</span>;
  }
  if (funding.kind === "unbudgeted") {
    return <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">{t("finance.promisedShort", undefined, { amount: euro(raised) })}</span>;
  }
  return <span className="shrink-0 text-xs text-muted-foreground">{t("finance.noBudget")}</span>;
}

/** Une promesse : qui, combien versé sur combien, l'historique des versements, et de quoi verser. */
function FinancerCard({ financer: f, euro }: { financer: CompactFinancer; euro: (n: number) => string }) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const canPay = f.canPay && f.remaining > 0 && !!f.target.answerId && !!f.target.depenseKey;
  return (
    <li className="rounded-md border bg-background px-3 py-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="min-w-40 flex-1 text-sm font-medium [overflow-wrap:anywhere]">{f.name}</span>
        <span className="font-mono text-xs tabular-nums">
          <b className="font-semibold">{euro(f.paid)}</b>
          <span className="text-muted-foreground"> {t("finance.paidOf", undefined, { engaged: euro(f.engaged) })}</span>
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
          <span className="block h-full bg-primary/70" style={{ width: `${percent(f.paid, f.engaged)}%` }} />
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {f.remaining > 0 ? t("finance.remainingShort", undefined, { amount: euro(f.remaining) }) : t("finance.settled")}
        </span>
      </div>
      {f.logs.length > 0 && (
        <ul className="mt-2 space-y-1 border-l-2 border-muted pl-2.5">
          {f.logs.map((l, i) => (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span className="w-20 shrink-0 text-muted-foreground">{l.date ? new Date(l.date).toLocaleDateString(currentLocale) : "—"}</span>
              <span className="font-mono tabular-nums">{euro(l.amount)}</span>
              {l.validated ? (
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Check className="size-3 text-primary" aria-hidden />
                  {t("finance.validated")}
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded border border-dashed border-muted-foreground/40 px-1.5 text-[11px] text-muted-foreground">
                  <Hourglass className="size-3" aria-hidden />
                  {t("finance.pending")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {canPay && <PayForm financer={f} euro={euro} />}
    </li>
  );
}

/** Promettre sur un jalon : pour soi ou une organisation administrée ; par défaut, ce qui manque au budget. */
function PledgeForm({ milestone, identities }: { milestone: CompactFinanceMilestone; identities: { id: string; name: string }[] }) {
  const t = useT("modules/compact");
  const pledge = usePledge();
  const [financerId, setFinancerId] = useState(identities[0].id);

  return (
    <div>
      <AmountForm
        openLabel={t("finance.pledge")}
        icon={<HandCoins className="size-4" />}
        amountLabel={t("finance.pledgeAmount")}
        confirmLabel={t("finance.pledgeConfirm")}
        initial={pledgeGap(milestone)}
        extra={
          identities.length > 1 ? (
            <select
              value={financerId}
              onChange={(e) => setFinancerId(e.target.value)}
              aria-label={t("finance.pledgeAs")}
              className="h-7 max-w-48 rounded-md border bg-background px-2 text-xs"
            >
              {identities.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-muted-foreground">{t("finance.pledgeAsOne", undefined, { name: identities[0].name })}</span>
          )
        }
        onSubmit={async (amount) => {
          try {
            await pledge.mutateAsync({ answerId: milestone.answerId, milestoneId: milestone.id, financerId, amount });
            toast.success(t("finance.pledged"));
          } catch (error) {
            toast.error(t("finance.pledgeFailed"), { description: (error as Error).message });
            throw error;
          }
        }}
      />
    </div>
  );
}

/** Enregistrer un versement sur une promesse, au plus ce qu'il en reste. */
function PayForm({ financer, euro }: { financer: CompactFinancer; euro: (n: number) => string }) {
  const t = useT("modules/compact");
  const pay = usePayFinancer();

  return (
    <div className="mt-2">
      <AmountForm
        variant="ghost"
        openLabel={t("finance.pay")}
        icon={<Coins className="size-4" />}
        amountLabel={t("finance.payAmount", undefined, { name: financer.name })}
        confirmLabel={t("finance.payConfirm")}
        initial={financer.remaining}
        max={financer.remaining}
        tooHigh={t("finance.amountTooHigh", undefined, { max: euro(financer.remaining) })}
        onSubmit={async (amount) => {
          try {
            const { validated } = await pay.mutateAsync({ target: financer.target, financerId: financer.id, amount });
            toast.success(validated ? t("finance.paidValidated") : t("finance.paidPending"));
          } catch (error) {
            toast.error(t("finance.payFailed"), { description: (error as Error).message });
            throw error;
          }
        }}
      />
    </div>
  );
}

/**
 * Carte du jalon ouvert, à droite du financement (comme le legacy) : ses
 * actions, la part terminée, ce qui en est payé. Une action cliquée s'ouvre
 * en édition à droite ; la carte reste active pour passer à une autre.
 */
function MilestoneActions({
  projectId,
  milestone,
  rangeDays,
  euro,
  editingId,
  onClose,
}: {
  projectId: string;
  milestone: CompactFinanceMilestone;
  rangeDays: number;
  euro: (n: number) => string;
  editingId: string | null;
  onClose: () => void;
}) {
  const t = useT("modules/compact");
  const openModal = useCompactModal();
  const actions = useCompactActions({ projectId, milestoneId: milestone.id, personId: null }, rangeDays);
  const list = actions.data ?? [];
  const done = list.filter((a) => a.status === "done").length;
  const due = list.reduce((s, a) => s + a.credits, 0);
  const paid = list.reduce((s, a) => s + a.paid, 0);

  return (
    <section
      aria-label={t("finance.jalonActions")}
      className={cn(
        CARD,
        "relative flex-1 overflow-hidden animate-in fade-in-0 slide-in-from-right-4 duration-200 motion-reduce:animate-none lg:w-[24rem] lg:flex-none",
      )}
    >
      {/* Le liseré du jalon sélectionné, comme la ligne surlignée à gauche. */}
      <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-primary" />
      <header className="flex items-start gap-2 border-b px-4 pb-3 pt-4">
        <ListTodo className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{t("finance.jalonActions")}</span>
          <span className="block text-base font-semibold leading-snug [overflow-wrap:anywhere]">{milestone.name}</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("finance.closePanel")}
          title={t("finance.closePanel")}
          className="-mr-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-4" />
        </button>
      </header>
      {actions.error ? (
        <p className="p-4 text-xs text-destructive">{actions.error.message}</p>
      ) : !actions.data ? (
        <div className="space-y-1.5 p-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : list.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <ListTodo className="mx-auto mb-2 size-8 text-muted-foreground/50" aria-hidden />
          <p className="text-sm font-medium">{t("finance.noActionsTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("finance.noActionsText")}</p>
        </div>
      ) : (
        <>
          <div className="space-y-3 border-b px-4 py-3">
            <Gauge
              label={t("finance.actionsDone")}
              value={`${done}/${list.length}`}
              percent={percent(done, list.length)}
              legend={[t("finance.doneCount", undefined, { count: done }), t("finance.notDoneCount", undefined, { count: list.length - done })]}
            />
            {due > 0 && (
              <Gauge
                label={t("finance.amounts")}
                value={euro(due)}
                percent={percent(paid, due)}
                legend={[t("finance.paidAmount", undefined, { amount: euro(paid) }), t("finance.unpaidAmount", undefined, { amount: euro(Math.max(due - paid, 0)) })]}
              />
            )}
          </div>
          <ul
            className="min-h-0 flex-1 divide-y overflow-y-auto"
            // Un clic ici ne ferme pas l'éditeur ouvert à droite (Radix l'écoute sur le
            // document) : il passe directement à l'action cliquée, sans que les cartes bougent.
            onPointerDown={(e) => e.stopPropagation()}
          >
            {list.map((a) => {
              const stage = actionStage(a);
              const active = a.id === editingId;
              const name = a.name || t("finance.untitled");
              return (
                <li
                  key={a.id}
                  className={cn("relative flex items-center gap-2 px-4 py-2 transition-colors", openModal && "hover:bg-muted/40", active && "bg-primary/5")}
                >
                  <span
                    className={cn(
                      "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium",
                      stage === "done" ? "bg-primary/15 text-primary" : stage === "totest" ? "bg-chart-3/15 text-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {t(`news.status.${stage}`)}
                  </span>
                  {openModal ? (
                    // Toute la ligne est cliquable (`after:` couvre le <li>).
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-current={active ? "true" : undefined}
                      title={t("finance.editAction")}
                      onClick={() => openModal({ kind: "editAction", projectId, actionId: a.id, dock: "finance" })}
                      className={cn(
                        "min-w-0 flex-1 cursor-pointer truncate text-left text-[13px] after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring",
                        stage === "done" && "text-muted-foreground",
                        active && "font-medium text-primary",
                      )}
                    >
                      {name}
                    </button>
                  ) : (
                    <span className={cn("min-w-0 flex-1 truncate text-[13px]", stage === "done" && "text-muted-foreground")}>{name}</span>
                  )}
                  {a.credits > 0 && (
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                      <b className="font-semibold text-primary">{euro(a.paid)}</b> / {euro(a.credits)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

/** Une jauge du jalon : titre, total, barre, et sa légende chiffrée (la couleur ne dit rien seule). */
function Gauge({ label, value, percent: pct, legend }: { label: string; value: string; percent: number; legend: [string, string] }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
        <span className="font-mono text-sm font-semibold tabular-nums">{value}</span>
      </div>
      <span role="img" aria-label={legend.join(" · ")} className="block h-2 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-primary" />
          {legend[0]}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-muted-foreground/30" />
          {legend[1]}
        </span>
      </div>
    </div>
  );
}

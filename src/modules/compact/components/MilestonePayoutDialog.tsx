import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, Copy, Landmark, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useMilestonePayout, usePayMilestone } from "../hooks/useCompactHeader";
import { errorMessage } from "../lib/apiResponse";
import { missingCoordinates, type PayoutRow, type PayoutSheet } from "../lib/compactPayables";

export interface PayoutTarget {
  projectId: string;
  milestoneId: string;
  name: string;
}

/**
 * Feuille de virement d'un jalon, ouverte par « Payer le jalon » (comme le
 * legacy) : qui payer, combien, et sur quelles coordonnées, avant
 * d'enregistrer le paiement. Le paiement n'est qu'une écriture — les
 * virements restent à faire — d'où une feuille qui reste affichée après,
 * avec ses coordonnées. Si le jalon a reçu moins que le total, on fait
 * confirmer le dépassement.
 */
export function MilestonePayoutDialog({ target, onClose }: { target: PayoutTarget | null; onClose: () => void }) {
  const t = useT("modules/compact");
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85dvh] w-[min(46rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none">
        {target && <PayoutView target={target} onClose={onClose} />}
        <DialogDescription className="sr-only">{t("payout.description")}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

function PayoutView({ target, onClose }: { target: PayoutTarget; onClose: () => void }) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const euro = (n: number) => new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const sheet = useMilestonePayout(target);
  const pay = usePayMilestone();
  // Après le paiement, la feuille renvoyée par le serveur : les virements restent à faire.
  const [paid, setPaid] = useState<PayoutSheet | null>(null);
  const [overrun, setOverrun] = useState<{ available: number; requested: number } | null>(null);
  const shown = paid ?? sheet.data;

  const submit = async (force: boolean) => {
    try {
      const result = await pay.mutateAsync({ projectId: target.projectId, milestoneId: target.milestoneId, force });
      if (result.status === "needsForce") {
        setOverrun({ available: result.available, requested: result.requested });
        return;
      }
      setOverrun(null);
      setPaid(result.sheet);
      toast.success(t("payout.paidToast", undefined, { name: target.name, amount: euro(result.sheet.total) }));
    } catch (error) {
      toast.error(t("payout.failed"), { description: errorMessage(error) });
      // Une partie a pu passer : la feuille se relit.
      void sheet.refetch();
    }
  };

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pr-6">
          <Landmark className="size-5 text-primary" />
          {t("payout.title")}
          <span className="min-w-0 basis-full truncate text-sm font-normal text-muted-foreground sm:basis-auto">{target.name}</span>
        </DialogTitle>
      </DialogHeader>

      {sheet.error && !paid ? (
        <p className="py-8 text-center text-sm text-destructive">{sheet.error.message}</p>
      ) : !shown ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : shown.rows.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm font-medium">{t("payout.emptyTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("payout.emptyText")}</p>
        </div>
      ) : (
        <>
          {missingCoordinates(shown) > 0 && (
            <p className="flex gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              {t("payout.missing", undefined, { count: missingCoordinates(shown) })}
            </p>
          )}
          <ul className="min-h-0 flex-1 divide-y overflow-y-auto rounded-md border">
            {shown.rows.map((r) => (
              <PayoutLine key={r.contributorId || r.name} row={r} euro={euro} />
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3">
            <span className="text-sm">
              {paid ? t("payout.totalPaid") : t("payout.total")}{" "}
              <b className="font-mono font-semibold tabular-nums">{euro(shown.total)}</b>
            </span>
            {paid ? (
              <>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Check className="size-3.5 text-primary" aria-hidden />
                  {t("payout.done")}
                </span>
                <button type="button" onClick={onClose} className="ml-auto h-8 rounded-md border px-3 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                  {t("payout.close")}
                </button>
              </>
            ) : (
              <>
                <span className={cn("text-xs", shown.available < shown.total ? "text-primary" : "text-muted-foreground")}>
                  {t("payout.available", undefined, { amount: euro(shown.available) })}
                </span>
                {!overrun && (
                  <button
                    type="button"
                    onClick={() => void submit(false)}
                    disabled={pay.isPending}
                    className="ml-auto flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                  >
                    {pay.isPending && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />}
                    {t("payout.confirm", undefined, { amount: euro(shown.total) })}
                  </button>
                )}
              </>
            )}
          </div>

          {overrun && !paid && (
            <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-xs">
              <AlertTriangle className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1">
                <strong className="block text-sm font-medium">{t("payout.overrunTitle")}</strong>
                {t("payout.overrunText", undefined, { available: euro(overrun.available), requested: euro(overrun.requested) })}
              </span>
              <button
                type="button"
                autoFocus
                onClick={() => void submit(true)}
                disabled={pay.isPending}
                className="flex h-7 items-center gap-1 rounded-md bg-destructive px-2.5 font-medium text-white hover:bg-destructive/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
              >
                {pay.isPending && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />}
                {t("payout.force")}
              </button>
              <button type="button" onClick={() => setOverrun(null)} className="h-7 rounded-md px-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                {t("finance.cancel")}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** Un contributeur : qui, combien, et les coordonnées à recopier dans le virement. */
function PayoutLine({ row: r, euro }: { row: PayoutRow; euro: (n: number) => string }) {
  const t = useT("modules/compact");
  return (
    <li className="grid gap-x-4 gap-y-1.5 px-3 py-2.5 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{r.name || t("payables.contributor")}</p>
        <p className="truncate text-xs text-muted-foreground">
          {[r.email, t("payout.actions", undefined, { count: r.actionsCount })].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        {r.methods.length === 0 ? (
          <span className="text-xs italic text-muted-foreground">{t("payout.noCoordinates")}</span>
        ) : (
          r.methods.map((m, i) =>
            m.type === "iban" ? (
              m.iban || m.bic ? (
                <span key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  {m.iban && <CopyCode label="IBAN" value={m.iban} />}
                  {m.bic && <CopyCode label="BIC" value={m.bic} />}
                </span>
              ) : (
                <span key={i} className="text-xs italic text-muted-foreground">{t("payout.ibanUnreadable")}</span>
              )
            ) : (
              <span key={i} className="text-xs text-muted-foreground">{t("payout.otherMethod", undefined, { type: m.type || "?" })}</span>
            ),
          )
        )}
      </div>
      <span className="font-mono text-sm font-semibold tabular-nums sm:text-right">{euro(r.amount)}</span>
    </li>
  );
}

/** Une coordonnée bancaire, recopiable d'un clic. */
function CopyCode({ label, value }: { label: string; value: string }) {
  const t = useT("modules/compact");
  const copy = () => {
    void navigator.clipboard?.writeText(value).then(
      () => toast.success(t("payout.copied", undefined, { label })),
      () => toast.error(t("payout.copyFailed")),
    );
  };
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</span>
      <button
        type="button"
        onClick={copy}
        title={t("payout.copy", undefined, { label })}
        aria-label={`${t("payout.copy", undefined, { label })} : ${value}`}
        className="group flex min-w-0 items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="truncate">{value}</span>
        <Copy className="size-3 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
      </button>
    </span>
  );
}

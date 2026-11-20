import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, Wallet, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useMyPayments, useValidateMyPayment } from "../hooks/useCompactHeader";
import type { CompactMyPayment } from "../types";

interface CreditsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  credits: number;
}

/**
 * Fenêtre « Mes paiements », ouverte par la pastille « Mes crédits » (comme le
 * legacy) : solde de crédits, totaux reçus, puis chaque paiement — action,
 * financeur, montant, type, jour, statut. Un paiement en attente se valide
 * (« je l'ai bien reçu ») : ses crédits sont alors déduits du solde. Colonnes
 * à largeur fixe : la confirmation ne fait pas déborder la ligne, l'action
 * prend le reste et se tronque.
 */
export function CreditsDialog({ open, onOpenChange, credits }: CreditsDialogProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const payments = useMyPayments(open);
  const euro = (n: number) =>
    new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n);
  const data = payments.data;

  const tiles: { label: string; value: string; strong?: boolean }[] = [
    { label: t("credits.balance"), value: new Intl.NumberFormat(currentLocale).format(credits), strong: true },
    { label: t("credits.total"), value: data ? euro(data.total) : "—" },
    { label: t("credits.confirmed"), value: data ? euro(data.totalConfirmed) : "—" },
    { label: t("credits.pending"), value: data ? euro(data.totalPending) : "—" },
    { label: t("credits.count"), value: data ? String(data.count) : "—" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] w-[min(56rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="size-5 text-primary" />
            {t("credits.title")}
          </DialogTitle>
          <DialogDescription>{t("credits.description")}</DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {tiles.map((tile) => (
            <div key={tile.label} className={cn("rounded-md border px-3 py-2", tile.strong && "border-primary/40 bg-primary/5")}>
              <dt className="text-[11px] text-muted-foreground">{tile.label}</dt>
              <dd className={cn("font-mono text-base font-semibold tabular-nums", tile.strong && "text-primary")}>{tile.value}</dd>
            </div>
          ))}
        </dl>

        <div className="min-h-0 flex-1 overflow-auto rounded-md border">
          {payments.error ? (
            <p className="p-6 text-center text-sm text-destructive">{payments.error.message}</p>
          ) : !data ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : data.payments.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">{t("credits.empty")}</p>
          ) : (
            <table className="w-full min-w-[46rem] table-fixed text-sm">
              <thead className="sticky top-0 bg-muted/80 text-left text-[11px] uppercase tracking-[0.06em] text-muted-foreground backdrop-blur">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t("credits.colAction")}</th>
                  <th className="w-32 px-3 py-2 font-semibold">{t("credits.colFinancer")}</th>
                  <th className="w-24 px-3 py-2 text-right font-semibold">{t("credits.colAmount")}</th>
                  <th className="w-20 px-3 py-2 font-semibold">{t("credits.colType")}</th>
                  <th className="w-24 px-3 py-2 font-semibold">{t("credits.colDate")}</th>
                  <th className="w-28 px-3 py-2 font-semibold">{t("credits.colStatus")}</th>
                  <th className="w-36 px-2 py-2">
                    <span className="sr-only">{t("credits.colValidate")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.payments.map((p, i) => (
                  <tr key={`${p.actionId}-${i}`} className="hover:bg-muted/40">
                    <td className="truncate px-3 py-2" title={p.actionName}>{p.actionName || "—"}</td>
                    <td className="truncate px-3 py-2 text-muted-foreground" title={p.financerName}>{p.financerName || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">{euro(p.amount)}</td>
                    <td className="truncate px-3 py-2 text-muted-foreground">{p.type || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs tabular-nums text-muted-foreground">{p.day || "—"}</td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          "whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium",
                          p.pending ? "border border-primary/40 text-primary" : "bg-primary text-primary-foreground",
                        )}
                      >
                        {t(p.pending ? "credits.statusPending" : "credits.statusConfirmed")}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-right">
                      {/* Sans référence de facture, le legacy ne propose pas non plus la validation. */}
                      {p.pending && p.invoiceId && <ValidatePayment payment={p} amount={euro(p.amount)} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * « Valider » en deux temps : valider déduit les crédits gagnés, sans retour
 * possible ; on demande donc de confirmer avant d'appeler le backend.
 */
function ValidatePayment({ payment, amount }: { payment: CompactMyPayment; amount: string }) {
  const t = useT("modules/compact");
  const validate = useValidateMyPayment();
  const [confirming, setConfirming] = useState(false);
  const busy = validate.isPending;

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={t("credits.validateLabel", undefined, { action: payment.actionName || "—", amount })}
        className="rounded-md border border-primary/40 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
      >
        {t("credits.validate")}
      </button>
    );
  }

  const run = async () => {
    try {
      const { creditsDeducted } = await validate.mutateAsync(payment);
      toast.success(
        creditsDeducted > 0 ? t("credits.validatedDeducted", undefined, { credits: creditsDeducted }) : t("credits.validated"),
      );
    } catch {
      // Toast d'échec : `useValidateMyPayment`. On revient au bouton « Valider ».
      setConfirming(false);
    }
  };

  return (
    <span role="group" aria-label={t("credits.confirmTitle", undefined, { amount })} className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        title={t("credits.confirmTitle", undefined, { amount })}
        className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Check className="size-3" aria-hidden />}
        {t("credits.confirm")}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => setConfirming(false)}
        aria-label={t("credits.cancel")}
        title={t("credits.cancel")}
        className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}

// Chargée en lazy par DashboardHeader (`lazy()` attend un export par défaut).
export default CreditsDialog;

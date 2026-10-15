import { Wallet } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useMyPayments } from "../hooks/useCompactHeader";

interface CreditsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  credits: number;
}

/**
 * Fenêtre « Mes paiements », ouverte par la pastille « Mes crédits » (comme le
 * legacy) : solde de crédits, totaux reçus, puis chaque paiement — action,
 * financeur, montant, type, jour, statut. Lecture seule : la validation d'un
 * paiement en attente n'est pas portée.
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
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/80 text-left text-[11px] uppercase tracking-[0.06em] text-muted-foreground backdrop-blur">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t("credits.colAction")}</th>
                  <th className="px-3 py-2 font-semibold">{t("credits.colFinancer")}</th>
                  <th className="px-3 py-2 text-right font-semibold">{t("credits.colAmount")}</th>
                  <th className="px-3 py-2 font-semibold">{t("credits.colType")}</th>
                  <th className="px-3 py-2 font-semibold">{t("credits.colDate")}</th>
                  <th className="px-3 py-2 font-semibold">{t("credits.colStatus")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.payments.map((p, i) => (
                  <tr key={`${p.actionId}-${i}`} className="hover:bg-muted/40">
                    <td className="max-w-[16rem] truncate px-3 py-2" title={p.actionName}>{p.actionName || "—"}</td>
                    <td className="max-w-[12rem] truncate px-3 py-2 text-muted-foreground">{p.financerName || "—"}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{euro(p.amount)}</td>
                    <td className="px-3 py-2 text-muted-foreground">{p.type || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs tabular-nums text-muted-foreground">{p.day || "—"}</td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium",
                          p.pending ? "border border-primary/40 text-primary" : "bg-primary text-primary-foreground",
                        )}
                      >
                        {t(p.pending ? "credits.statusPending" : "credits.statusConfirmed")}
                      </span>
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

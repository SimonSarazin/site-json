import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Loader2, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";

/**
 * Pièces communes aux fenêtres financières (« Mes promesses », « À payer »,
 * « Coût & financement ») : la rangée de totaux, le groupe de projet
 * repliable, et le petit formulaire de montant (promettre, verser).
 */

/** Totaux en tête de fenêtre ; la première case (`strong`) est le chiffre qui compte. */
export function SummaryTiles({ tiles }: { tiles: { label: string; value: string; strong?: boolean }[] }) {
  // Colonnes selon la place réelle (container query) et non l'écran : la même rangée vit dans
  // une fenêtre pleine ou dans une fenêtre réduite à côté d'un éditeur.
  return (
    <div className="@container">
      <dl className={cn("grid grid-cols-2 gap-2", tiles.length >= 4 ? "@md:grid-cols-4" : "@sm:grid-cols-3")}>
        {tiles.map((tile) => (
          <div key={tile.label} className={cn("rounded-md border px-3 py-2", tile.strong && "border-primary/40 bg-primary/5")}>
            <dt className="text-[11px] text-muted-foreground">{tile.label}</dt>
            <dd className={cn("font-mono text-base font-semibold tabular-nums", tile.strong && "text-primary")}>{tile.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Groupe de projet : en-tête cliquable (nom + reste) et corps repliable. */
export function ProjectGroup({
  name,
  amount,
  amountMuted,
  open,
  collapsible,
  onToggle,
  children,
}: {
  name: string;
  amount: string;
  amountMuted?: boolean;
  open: boolean;
  collapsible: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-md border">
      <button
        type="button"
        onClick={onToggle}
        disabled={!collapsible}
        aria-expanded={open}
        className="flex w-full items-center gap-2 bg-muted/40 px-3 py-2 text-left hover:bg-muted disabled:cursor-default disabled:hover:bg-muted/40"
      >
        {collapsible && <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />}
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
        <span className={cn("shrink-0 font-mono text-xs tabular-nums", amountMuted ? "text-muted-foreground" : "text-primary")}>{amount}</span>
      </button>
      {open && children}
    </section>
  );
}

/** Chiffre d'une ligne : « Payé 120 € ». */
export function Fig({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <span>
      {label} <b className={cn("font-mono font-semibold tabular-nums", accent ? "text-primary" : "text-foreground")}>{value}</b>
    </span>
  );
}

/** Barre « versé / dû ». */
export function ProgressBar({ percent }: { percent: number }) {
  return (
    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
      <span className="block h-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </span>
  );
}

/**
 * Bouton qui déplie un petit formulaire de montant, comme le legacy : un clic
 * pour l'ouvrir, Entrée pour valider, Échap ou « Annuler » pour le refermer.
 * Le formulaire reste ouvert si l'enregistrement échoue.
 */
export function AmountForm({
  openLabel,
  icon,
  amountLabel,
  confirmLabel,
  initial,
  max,
  tooHigh,
  extra,
  variant = "outline",
  onSubmit,
}: {
  openLabel: string;
  icon: ReactNode;
  amountLabel: string;
  confirmLabel: string;
  initial: number;
  max?: number;
  tooHigh?: string;
  extra?: ReactNode;
  /** `outline` : action principale de la zone ; `ghost` : action secondaire, discrète. */
  variant?: "outline" | "ghost";
  onSubmit: (amount: number) => Promise<void>;
}) {
  const t = useT("modules/compact");
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initial > 0 ? String(initial) : "");
  const [busy, setBusy] = useState(false);
  const amount = Math.round(Number(value));
  const error = value === "" ? null : !Number.isFinite(amount) || amount <= 0 ? t("finance.amountInvalid") : max !== undefined && amount > max ? (tooHigh ?? null) : null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
          variant === "outline" ? "border border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground" : "-ml-2 text-primary hover:bg-primary/10",
        )}
      >
        <Plus className="size-3.5" aria-hidden />
        {openLabel}
      </button>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (error || value === "" || busy) return;
    setBusy(true);
    try {
      await onSubmit(amount);
      setOpen(false);
    } catch {
      // Le message vient de l'appelant (toast) ; on garde la saisie.
    } finally {
      setBusy(false);
    }
  };

  return (
    <form data-amount-form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-primary" aria-hidden>
          {icon}
        </span>
        {extra}
        <span className="relative">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            step={1}
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t("finance.amountPlaceholder")}
            aria-label={amountLabel}
            aria-invalid={!!error}
            className="h-7 w-28 bg-background pl-2 pr-6 font-mono text-xs tabular-nums md:text-xs"
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">€</span>
        </span>
        <button
          type="submit"
          disabled={busy || !!error || value === ""}
          className="flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
        >
          {busy && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />}
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {t("finance.cancel")}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-[11px] text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

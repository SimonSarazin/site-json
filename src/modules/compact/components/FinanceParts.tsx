import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Pièces communes aux fenêtres financières (« Mes promesses », « À payer ») :
 * la rangée de totaux et le groupe de projet repliable.
 */

/** Totaux en tête de fenêtre ; la première case (`strong`) est le chiffre qui compte. */
export function SummaryTiles({ tiles }: { tiles: { label: string; value: string; strong?: boolean }[] }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-2", tiles.length >= 4 ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
      {tiles.map((tile) => (
        <div key={tile.label} className={cn("rounded-md border px-3 py-2", tile.strong && "border-primary/40 bg-primary/5")}>
          <dt className="text-[11px] text-muted-foreground">{tile.label}</dt>
          <dd className={cn("font-mono text-base font-semibold tabular-nums", tile.strong && "text-primary")}>{tile.value}</dd>
        </div>
      ))}
    </dl>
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

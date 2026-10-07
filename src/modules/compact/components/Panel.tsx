import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelProps {
  title: ReactNode;
  icon: ReactNode;
  /** Outils à droite du titre (compteurs, filtres). */
  tools?: ReactNode;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Carte d'un panneau du tableau de bord : en-tête fixe, corps défilant, pied optionnel. */
export function Panel({ title, icon, tools, footer, className, children }: PanelProps) {
  return (
    <section className={cn("flex min-h-0 flex-col rounded-lg border bg-card text-card-foreground shadow-sm", className)}>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="text-primary">{icon}</span>
          {title}
        </h2>
        {tools && <div className="ml-auto flex flex-wrap items-center gap-2">{tools}</div>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      {footer && <footer className="border-t px-4 py-2 text-xs text-muted-foreground">{footer}</footer>}
    </section>
  );
}

/** Pastille de compteur d'en-tête ; cliquable quand `onClick` est fourni. */
export function CountChip({
  children,
  active,
  onClick,
  title,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const className = cn(
    "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
  );
  if (!onClick) return <span className={className} title={title}>{children}</span>;
  return (
    <button type="button" className={className} onClick={onClick} title={title} aria-pressed={active}>
      {children}
    </button>
  );
}

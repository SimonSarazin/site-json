import type { ReactNode } from "react";
import { ChevronsLeft } from "lucide-react";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";

export interface PanelFold {
  collapsed: boolean;
  onToggle: () => void;
  /** Nom du panneau, pour « Replier Projets ». */
  name: string;
  context?: string | null;
}

interface PanelProps {
  title: ReactNode;
  icon: ReactNode;
  /** Outils à droite du titre (compteurs, filtres). */
  tools?: ReactNode;
  footer?: ReactNode;
  /**
   * Le panneau porte la sélection en cours : c'est le « fil rouge » du
   * tableau de bord, un liseré primaire qui suit projet → jalon → personne.
   */
  active?: boolean;
  /**
   * Repli vers la gauche (≥ `xl` seulement) : replié, le panneau devient un
   * rail vertical. `context` = nom de la sélection que porte la colonne, écrit
   * sur le rail avec le fil rouge — même replié, on voit où on est.
   */
  fold?: PanelFold;
  className?: string;
  children: ReactNode;
}

/**
 * Cellule du tableau de bord : en-tête fixe, corps qui défile SEUL (la page,
 * elle, ne défile pas), pied optionnel. `min-h-0` partout : sans lui, un
 * enfant de grille ou de flex refuse de rétrécir sous son contenu et pousse
 * la page.
 */
export function Panel({ title, icon, tools, footer, active, fold, className, children }: PanelProps) {
  const t = useT("modules/compact");
  const collapsed = !!fold?.collapsed;

  return (
    <section
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md border bg-card text-card-foreground",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-0 top-0 h-0.5 bg-primary transition-transform duration-200 motion-reduce:transition-none",
          active ? "scale-x-100" : "scale-x-0",
        )}
      />
      {fold && collapsed && (
        <button
          type="button"
          onClick={fold.onToggle}
          aria-label={t("fold.expand", undefined, { name: fold.name })}
          title={t("fold.expand", undefined, { name: fold.name })}
          className="hidden size-full flex-col items-center gap-3 py-3 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring xl:flex"
        >
          <span className={cn(active && "text-primary")}>{icon}</span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] [writing-mode:vertical-rl] rotate-180">{title}</span>
          {fold.context && (
            <span className="flex min-h-0 flex-1 flex-col items-center gap-2">
              <span aria-hidden className="h-6 w-0.5 shrink-0 bg-primary" />
              <span className="min-h-0 truncate text-xs font-medium text-primary [writing-mode:vertical-rl] rotate-180">{fold.context}</span>
            </span>
          )}
        </button>
      )}
      <header className={cn("flex min-h-10 flex-wrap items-center gap-2 px-3 pb-1.5 pt-2.5", collapsed && "xl:hidden")}>
        <h2
          className={cn(
            "flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]",
            active ? "text-primary" : "text-muted-foreground",
          )}
        >
          {icon}
          {title}
        </h2>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {tools}
          {fold && (
            <button
              type="button"
              onClick={fold.onToggle}
              aria-label={t("fold.collapse", undefined, { name: fold.name })}
              title={t("fold.collapse", undefined, { name: fold.name })}
              className="hidden rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring xl:inline-flex"
            >
              <ChevronsLeft className="size-4" />
            </button>
          )}
        </div>
      </header>
      <div className={cn("min-h-0 flex-1 overflow-y-auto px-3 pb-3", collapsed && "xl:hidden")}>{children}</div>
      {footer && <footer className={cn("border-t px-3 py-1.5 text-xs text-muted-foreground", collapsed && "xl:hidden")}>{footer}</footer>}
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
    "rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
    onClick && "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  );
  if (!onClick) return <span className={className} title={title}>{children}</span>;
  return (
    <button type="button" className={className} onClick={onClick} title={title} aria-pressed={active}>
      {children}
    </button>
  );
}

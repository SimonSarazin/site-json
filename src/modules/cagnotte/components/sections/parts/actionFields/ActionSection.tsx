/** Section de la modale d'action : titre avec icône, compléments à droite (compteur, maximum, badge), contenu. */
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface ActionSectionProps {
  /** Id du titre, qui nomme la section. */
  id: string;
  icon: LucideIcon;
  title: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}

export function ActionSection({ id, icon: Icon, title, aside, children }: ActionSectionProps) {
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-xl border border-primary/30 bg-card">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-primary/20 bg-primary/10 px-3 py-2 sm:px-4">
        <h3 id={id} className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-foreground">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          {title}
        </h3>
        {aside ? <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">{aside}</div> : null}
      </div>
      {/* Conteneur : le contenu se range selon la largeur de la modale, pas de l'écran. */}
      <div className="@container space-y-3.5 p-3 sm:p-4">{children}</div>
    </section>
  );
}

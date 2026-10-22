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
    <section aria-labelledby={id} className="space-y-3.5 rounded-xl border bg-muted/30 p-4">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3
          id={id}
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {title}
        </h3>
        {aside ? <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

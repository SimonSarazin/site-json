import type { ReactNode } from "react";
import { ListTodo } from "lucide-react";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface ActionDialogHeaderProps {
  title: string;
  /** Au-dessus du titre (vue « Avancement »). */
  overline?: string;
  /** Sous le titre (ligne de contexte). */
  children?: ReactNode;
  /** Bouton à droite du titre (« Fiche complète »). */
  action?: ReactNode;
}

export function ActionDialogHeader({ title, overline, children, action }: ActionDialogHeaderProps) {
  return (
    <DialogHeader className="flex-row items-start gap-3 border-b border-primary/25 bg-accent px-4 pb-3 pt-4 text-left sm:px-6 sm:pb-4 sm:pt-6">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm sm:size-10">
        <ListTodo className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1 pr-6 sm:space-y-1.5">
        {overline ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent-foreground/70">{overline}</p>
        ) : null}
        <DialogTitle className="text-lg font-display text-accent-foreground sm:text-xl">{title}</DialogTitle>
        {children}
      </div>
      {action ? <div className="mr-6 shrink-0 self-center">{action}</div> : null}
    </DialogHeader>
  );
}

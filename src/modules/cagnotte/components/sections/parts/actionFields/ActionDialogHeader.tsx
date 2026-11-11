import type { ReactNode } from "react";
import { ListTodo } from "lucide-react";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface ActionDialogHeaderProps {
  title: string;
  /** Sous le titre (ligne de contexte). */
  children?: ReactNode;
  /**
   * Fenêtre posée à côté d'une autre : en-tête sobre (sans bandeau), au gabarit des
   * fenêtres de l'hôte, sous un liseré primaire qui dit « c'est la sélection ».
   */
  plain?: boolean;
}

export function ActionDialogHeader({ title, children, plain = false }: ActionDialogHeaderProps) {
  if (plain) {
    return (
      <DialogHeader className="relative gap-1 px-6 pb-3 pt-6 text-left">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-primary" />
        <DialogTitle className="flex items-center gap-2">
          <ListTodo className="size-5 shrink-0 text-primary" aria-hidden="true" />
          {title}
        </DialogTitle>
        {children}
      </DialogHeader>
    );
  }
  return (
    <DialogHeader className="flex-row items-start gap-3 border-b border-primary/25 bg-accent px-6 pb-4 pt-6 text-left">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <ListTodo className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-1.5">
        <DialogTitle className="text-xl font-display text-accent-foreground">{title}</DialogTitle>
        {children}
      </div>
    </DialogHeader>
  );
}

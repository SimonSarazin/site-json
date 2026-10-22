import type { ReactNode } from "react";
import { ListTodo } from "lucide-react";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface ActionDialogHeaderProps {
  title: string;
  /** Sous le titre (ligne de contexte). */
  children?: ReactNode;
}

export function ActionDialogHeader({ title, children }: ActionDialogHeaderProps) {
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

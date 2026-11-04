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
    <DialogHeader className="flex-row items-start gap-3 border-b border-primary/25 bg-accent px-4 pb-3 pt-4 text-left sm:px-6 sm:pb-4 sm:pt-6">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm sm:size-10">
        <ListTodo className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-1 pr-6 sm:space-y-1.5">
        <DialogTitle className="text-lg font-display text-accent-foreground sm:text-xl">{title}</DialogTitle>
        {children}
      </div>
    </DialogHeader>
  );
}

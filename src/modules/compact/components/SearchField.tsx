import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Sert de placeholder et de nom accessible. */
  label: string;
  autoFocus?: boolean;
  className?: string;
}

/** Champ de recherche des fenêtres de compact : loupe à gauche, sur l'Input de `@/components/ui`. */
export function SearchField({ value, onChange, label, autoFocus, className }: SearchFieldProps) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-8 bg-background pl-7"
      />
    </div>
  );
}

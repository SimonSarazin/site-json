import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Valeurs internes : le Select refuse une option de valeur vide. « Tous » a la
 * sienne, et une option de valeur `""` venue des données (rôle ou état de projet
 * sans nom) en reçoit une autre.
 */
const ALL = "__all__";
const EMPTY = "__empty__";
const itemValue = (value: string) => (value === "" ? EMPTY : value);

export interface CompactSelectOption<T extends string> {
  value: T;
  label: ReactNode;
}

interface CompactSelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly CompactSelectOption<T>[];
  /** Entrée « Tous » en tête de liste (sa valeur est souvent `""`). */
  all?: CompactSelectOption<T>;
  id?: string;
  "aria-label"?: string;
  /** `xs` : barres d'outils des panneaux ; `sm` : champs des fenêtres. */
  size?: "xs" | "sm";
  disabled?: boolean;
  className?: string;
}

/**
 * Liste déroulante de compact, sur le Select de `@/components/ui`, au gabarit
 * dense du tableau de bord. Son menu passe au-dessus des fenêtres ancrées
 * (`z-[51]`) et du menu d'une plage du calendrier (`z-[60]`).
 *
 * Générique sur la valeur : la valeur rendue est celle de l'option choisie,
 * retrouvée dans `options`, d'où un `onChange` typé sans cast.
 */
export function CompactSelect<T extends string>({ value, onChange, options, all, id, "aria-label": ariaLabel, size = "sm", disabled, className }: CompactSelectProps<T>) {
  // Le menu est rendu hors de la section (portail) : il ne reçoit pas son curseur main.
  const itemClass = cn("cursor-pointer", size === "xs" && "text-xs");
  // Une option de même valeur que « Tous » ne s'en distinguerait pas : elle est écartée.
  const listed = all ? options.filter((o) => o.value !== all.value) : options;
  const pick = (v: string) => {
    const option = v === ALL ? all : listed.find((o) => itemValue(o.value) === v);
    if (option) onChange(option.value);
  };
  return (
    <Select value={all && value === all.value ? ALL : itemValue(value)} onValueChange={pick} disabled={disabled}>
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        size="sm"
        className={cn("min-w-0 bg-background", size === "xs" ? "gap-1 px-2 text-xs data-[size=sm]:h-7" : "text-sm", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="z-[70]">
        {all && (
          <SelectItem value={ALL} className={itemClass}>
            {all.label}
          </SelectItem>
        )}
        {listed.map((o) => (
          <SelectItem key={o.value} value={itemValue(o.value)} className={itemClass}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

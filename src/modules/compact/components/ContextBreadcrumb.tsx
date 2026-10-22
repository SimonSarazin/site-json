import { useState } from "react";
import { Briefcase, Check, ChevronDown, Flag, User, X } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import type { CompactFocus } from "../types";

interface Option {
  id: string;
  name: string;
}

interface ContextBreadcrumbProps {
  focus: CompactFocus;
  projects: Option[];
  people: Option[];
  /** Jalons du projet sélectionné (undefined tant qu'ils chargent). */
  milestones: Option[] | undefined;
  onFocusChange: (focus: CompactFocus) => void;
}

type Level = "project" | "milestone" | "person";

/** Au-delà, la liste prend un champ de recherche. */
const SEARCH_THRESHOLD = 7;

/**
 * Fil d'Ariane du contexte : la PILE de filtres posés sur le tableau de bord
 * — un projet (et l'un de ses jalons) et/ou une personne, cumulables. Chaque
 * segment est un choix parmi ses frères : il s'ouvre sur la liste des autres
 * et se retire par sa croix. Un segment vide (pointillé) permet de poser ce
 * filtre sans passer par son panneau, même replié. Les segments posés sont
 * reliés par le fil rouge.
 */
export function ContextBreadcrumb({ focus, projects, people, milestones, onFocusChange }: ContextBreadcrumbProps) {
  const t = useT("modules/compact");
  const find = (list: Option[] | undefined, id: string | null) => (id ? (list?.find((o) => o.id === id) ?? { id, name: "…" }) : null);

  const segments: { level: Level; current: Option | null; options: Option[]; pick: (id: string) => void; remove?: () => void }[] = [
    {
      level: "project",
      current: find(projects, focus.projectId),
      options: projects,
      pick: (id) => onFocusChange({ ...focus, projectId: id, milestoneId: null }),
      remove: focus.projectId ? () => onFocusChange({ ...focus, projectId: null, milestoneId: null }) : undefined,
    },
  ];
  if (focus.projectId && milestones && milestones.length > 0) {
    segments.push({
      level: "milestone",
      current: find(milestones, focus.milestoneId),
      options: milestones,
      pick: (id) => onFocusChange({ ...focus, milestoneId: id }),
      remove: focus.milestoneId ? () => onFocusChange({ ...focus, milestoneId: null }) : undefined,
    });
  }
  segments.push({
    level: "person",
    current: find(people, focus.personId),
    options: people,
    pick: (id) => onFocusChange({ ...focus, personId: id }),
    remove: focus.personId ? () => onFocusChange({ ...focus, personId: null }) : undefined,
  });

  const filled = segments.filter((seg) => seg.current);
  const lastFilled = filled[filled.length - 1];

  return (
    <nav aria-label={t("header.breadcrumb")} className="flex min-w-0 flex-1 items-center justify-center">
      <ol className="flex min-w-0 flex-wrap items-center justify-center gap-y-1">
        {segments.map((seg, i) => (
          <li key={seg.level} className="flex min-w-0 items-center">
            {i > 0 && (
              <span
                aria-hidden
                className={cn("w-4 shrink-0", seg.current && segments[i - 1].current ? "h-0.5 bg-primary" : "border-t border-dashed border-muted-foreground/50")}
              />
            )}
            <Segment level={seg.level} current={seg.current} options={seg.options} onPick={seg.pick} onRemove={seg.remove} last={seg === lastFilled} />
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Segment({
  level,
  current,
  options,
  onPick,
  onRemove,
  last,
}: {
  level: Level;
  current: Option | null;
  options: Option[];
  onPick: (id: string) => void;
  onRemove?: () => void;
  last: boolean;
}) {
  const t = useT("modules/compact");
  const [open, setOpen] = useState(false);
  const label = t(`crumb.${level}`);
  // Un segment posé ne s'ouvre que s'il a des frères : proposer « changer »
  // devant un choix unique serait une porte sur un mur (règle du legacy).
  const canOpen = current ? options.length > 1 : options.length > 0;

  return (
    <span
      className={cn(
        "flex min-w-0 items-center rounded-full border text-sm transition-colors",
        current
          ? last
            ? "border-primary text-primary"
            : "border-primary/40 text-muted-foreground"
          : "border-dashed border-muted-foreground/50 text-muted-foreground",
      )}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={!canOpen}
            aria-haspopup="listbox"
            aria-label={current ? `${t("crumb.change", undefined, { level: label.toLowerCase() })} : ${current.name}` : t(`crumb.choose_${level}`)}
            title={current ? t("crumb.change", undefined, { level: label.toLowerCase() }) : t(`crumb.choose_${level}`)}
            className="flex min-w-0 items-center gap-1.5 rounded-full py-1 pl-2.5 pr-2 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:hover:bg-transparent"
          >
            {/* Pas d'étiquette « Projet / Personne » : un segment posé se lit à son
                nom ; vide, une icône dit ce qu'il attend (le nom complet est
                dans l'aria-label et l'infobulle). */}
            {!current && <LevelIcon level={level} />}
            {current && <span className={cn("max-w-[14rem] truncate", last && "font-medium")}>{current.name}</span>}
            {canOpen && <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-180")} />}
          </button>
        </PopoverTrigger>
        <PopoverContent align="center" className="w-72 p-0">
          <Command>
            {options.length > SEARCH_THRESHOLD && <CommandInput placeholder={t("crumb.search", undefined, { level: label.toLowerCase() })} />}
            <CommandList className="max-h-72">
              <CommandEmpty>{t("crumb.none")}</CommandEmpty>
              <CommandGroup heading={current ? t("crumb.change", undefined, { level: label.toLowerCase() }) : t(`crumb.choose_${level}`)}>
                {options.map((o) => (
                  <CommandItem
                    key={o.id}
                    className="cursor-pointer"
                    value={`${o.name} ${o.id}`}
                    onSelect={() => {
                      setOpen(false);
                      if (o.id !== current?.id) onPick(o.id);
                    }}
                  >
                    <Check className={cn("size-3.5", o.id === current?.id ? "text-primary opacity-100" : "opacity-0")} />
                    <span className="truncate">{o.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("crumb.remove", undefined, { level: label.toLowerCase() })}
          title={t("crumb.remove", undefined, { level: label.toLowerCase() })}
          className="mr-1 shrink-0 rounded-full p-0.5 opacity-70 hover:bg-muted hover:opacity-100 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-3.5" />
        </button>
      )}
    </span>
  );
}

const LEVEL_ICONS = { project: Briefcase, milestone: Flag, person: User } as const;

function LevelIcon({ level }: { level: Level }) {
  const Icon = LEVEL_ICONS[level];
  return <Icon className="size-3.5 shrink-0" aria-hidden />;
}

import { CalendarDays, Flag, ListPlus, Milestone, Pencil, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { milestoneProgress, milestoneState, type MilestoneState } from "../lib/compactMilestones";
import type { CompactMilestone } from "../types";
import { CountChip, Panel, type PanelFold } from "./Panel";

/** Création et édition des jalons du projet sélectionné (modales cagnotte), et ajout d'actions en lot. */
export interface MilestoneEditor {
  canCreate: boolean;
  canEdit: (milestoneId: string) => boolean;
  create: () => void;
  edit: (milestoneId: string) => void;
  canBatch: (milestoneId: string) => boolean;
  batch: (milestoneId: string, name: string) => void;
}

interface MilestonesPanelProps {
  /** Repli de la colonne Jalons/Heures vers la gauche (≥ xl). */
  fold?: PanelFold;
  className?: string;
  /** Porte la sélection en cours (fil rouge). */
  active?: boolean;
  /** Projet sélectionné ; null ⇒ invitation à en choisir un. */
  projectId: string | null;
  milestones: CompactMilestone[] | undefined;
  loading: boolean;
  error: Error | null;
  selectedMilestoneId: string | null;
  onSelectMilestone: (id: string) => void;
  /** Absent : jalons en lecture seule. */
  milestoneEditor?: MilestoneEditor;
}

/** Liseré et barre : la couleur dit l'état du jalon, lisible de loin. */
const STATE_CLASSES: Record<MilestoneState, { border: string; bar: string }> = {
  reached: { border: "border-l-primary", bar: "bg-primary" },
  live: { border: "border-l-primary/60", bar: "bg-primary/60" },
  idle: { border: "border-l-muted-foreground/30", bar: "bg-muted-foreground/30" },
};

/**
 * Jalons non clos du projet sélectionné, du plus ancien au plus récent.
 * Cliquer un jalon restreint les actions à ce jalon ; avec `milestoneEditor`,
 * le crayon l'ouvre en édition et « + » en crée un.
 */
export function MilestonesPanel({
  fold,
  className,
  active,
  projectId,
  milestones,
  loading,
  error,
  selectedMilestoneId,
  onSelectMilestone,
  milestoneEditor,
}: MilestonesPanelProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(currentLocale, { day: "2-digit", month: "short" }) : null;

  let body;
  if (!projectId) {
    body = <Empty title={t("milestones.selectTitle")} text={t("milestones.selectText")} />;
  } else if (error) {
    body = <p className="text-sm text-destructive">{error.message}</p>;
  } else if (loading || !milestones) {
    body = (
      <div className="space-y-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  } else if (milestones.length === 0) {
    body = <Empty title={t("milestones.emptyTitle")} text={t("milestones.emptyText")} />;
  } else {
    body = (
      <ul className="space-y-1.5">
        {milestones.map((m) => {
          const state = milestoneState(m);
          const selected = selectedMilestoneId === m.id;
          const start = formatDate(m.startDate);
          const end = formatDate(m.endDate);
          const label =
            m.counts.total === 0
              ? t("milestones.noAction")
              : state === "reached"
                ? t("milestones.reached")
                : t("milestones.progress", undefined, { done: m.counts.done, total: m.counts.total });
          const editable = milestoneEditor?.canEdit(m.id) ?? false;
          const batchable = milestoneEditor?.canBatch(m.id) ?? false;
          const tools = Number(editable) + Number(batchable);
          return (
            <li key={m.id} className="relative">
              <button
                type="button"
                onClick={() => onSelectMilestone(m.id)}
                aria-pressed={selected}
                className={cn(
                  "w-full rounded-md border border-l-4 px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  STATE_CLASSES[state].border,
                  selected ? "bg-primary/10 ring-1 ring-primary" : "hover:bg-muted",
                  tools === 1 && "pr-8",
                  tools === 2 && "pr-14",
                )}
              >
                <span className="block text-[13px] font-medium leading-snug">{m.name}</span>
                {(start || end) && (
                  <span className="mt-1 flex gap-3 text-xs text-muted-foreground">
                    {start && (
                      <span className="flex items-center gap-1">
                        <CalendarDays className="size-3" />
                        {start}
                      </span>
                    )}
                    {end && (
                      <span className="flex items-center gap-1">
                        <Flag className="size-3" />
                        {end}
                      </span>
                    )}
                  </span>
                )}
                <span className="mt-2 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <span className={cn("block h-full", STATE_CLASSES[state].bar)} style={{ width: `${milestoneProgress(m)}%` }} />
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
                </span>
              </button>
              {tools > 0 && (
                <span className="absolute right-1 top-1 flex">
                  {batchable && (
                    <button
                      type="button"
                      onClick={() => milestoneEditor?.batch(m.id, m.name)}
                      aria-label={t("batch.open", undefined, { name: m.name })}
                      title={t("batch.open", undefined, { name: m.name })}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <ListPlus className="size-3.5" aria-hidden />
                    </button>
                  )}
                  {editable && (
                    <button
                      type="button"
                      onClick={() => milestoneEditor?.edit(m.id)}
                      aria-label={t("milestones.edit", undefined, { name: m.name })}
                      title={t("milestones.edit", undefined, { name: m.name })}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Pencil className="size-3.5" aria-hidden />
                    </button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Panel
      fold={fold}
      className={className}
      active={active}
      title={t("milestones.title")}
      icon={<Milestone className="size-4" />}
      tools={
        projectId && milestones ? (
          <>
            <CountChip>{milestones.length}</CountChip>
            {milestoneEditor?.canCreate && (
              <button
                type="button"
                onClick={milestoneEditor.create}
                aria-label={t("milestones.add")}
                title={t("milestones.add")}
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            )}
          </>
        ) : undefined
      }
    >
      {body}
    </Panel>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 py-8 text-center">
      <Milestone className="mb-2 size-8 text-muted-foreground/50" />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  );
}

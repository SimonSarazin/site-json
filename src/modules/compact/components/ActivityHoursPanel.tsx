import { BarChart3 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { getBaseUrl } from "@/lib/constant/common";
import { initiales } from "@/lib/initiales";
import { mediaUrl } from "../lib/compactActions";
import { formatHours } from "../lib/compactHours";
import type { CompactHoursRow } from "../types";
import { CountChip, Panel, type PanelFold } from "./Panel";

interface ActivityHoursPanelProps {
  /** Repli de la colonne Jalons/Heures vers la gauche (≥ xl). */
  fold?: PanelFold;
  className?: string;
  /** `project` : heures par personne ; `person` : heures par projet ; null : rien de sélectionné. */
  mode: "project" | "person" | null;
  /** Ce que mesurent les chiffres : « Projet • Jalon » ou le nom de la personne. */
  scopeLabel: string;
  rows: CompactHoursRow[] | undefined;
  loading: boolean;
  error: Error | null;
}

/**
 * Heures validées : une action terminée compte pour tout son temps, une action
 * en cours pour ses sous-tâches cochées (règle backend). Barres relatives au
 * plus gros contributeur, comme le legacy.
 */
export function ActivityHoursPanel({ fold, className, mode, scopeLabel, rows, loading, error }: ActivityHoursPanelProps) {
  const t = useT("modules/compact");
  const baseUrl = getBaseUrl();
  const total = (rows ?? []).reduce((sum, r) => sum + r.totalHours, 0);
  const max = Math.max(...(rows ?? []).map((r) => r.totalHours), 1);

  let body;
  if (!mode) {
    body = <Empty title={t("hours.selectTitle")} text={t("hours.selectText")} />;
  } else if (error) {
    body = <p className="text-sm text-destructive">{error.message}</p>;
  } else if (loading || !rows) {
    body = (
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  } else if (rows.length === 0) {
    body = <Empty title={t("hours.emptyTitle")} text={t(mode === "project" ? "hours.emptyProject" : "hours.emptyPerson")} />;
  } else {
    body = (
      <ul className="space-y-2.5">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3">
            <Avatar className="size-8 shrink-0">
              <AvatarImage src={mediaUrl(row.image, baseUrl)} alt="" />
              <AvatarFallback className="text-xs">{initiales(row.name) || "?"}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[13px] font-medium">{row.name || t("hours.unknown")}</span>
                <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">{formatHours(row.totalHours)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" title={t("hours.actions", undefined, { count: row.actionsCount })}>
                  <span className="block h-full bg-primary" style={{ width: `${(row.totalHours / max) * 100}%` }} />
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{t("hours.actions", undefined, { count: row.actionsCount })}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Panel
      fold={fold}
      className={className}
      title={t("hours.title")}
      icon={<BarChart3 className="size-4" />}
      tools={mode && rows ? <CountChip title={t("hours.total")}>{formatHours(total)}</CountChip> : undefined}
    >
      {mode && <p className="mb-3 truncate text-xs text-muted-foreground">{scopeLabel}</p>}
      {body}
    </Panel>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 py-8 text-center">
      <BarChart3 className="mb-2 size-8 text-muted-foreground/50" />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  );
}

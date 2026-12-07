/**
 * Écran « Stats » : temps déclaré par jour, par projet, et les tâches les
 * plus longues, sur le projet actif ou tout le contexte, sur 7, 30 ou 90 jours.
 */
import { useMemo, useState } from "react";
import { CheckCircle2, Clock, ListTodo, TrendingUp } from "lucide-react";
import { useLocalization } from "@/hooks/useLocalization";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { useMyActions, useMyPeriod } from "../hooks/useMyTime";
import { formatDuration, shortWeekday } from "../lib/format";
import { lastDays, minutesPerDay, minutesPerProject, toEntries, topActions } from "../lib/period";
import { inScope } from "../lib/selection";
import { Card, DayBars, SectionTitle, Shimmer, StatTile } from "./parts";

const PERIODS = [7, 30, 90] as const;

export default function StatsScreen() {
  const t = useT("modules/mytime");
  const { currentLocale } = useLocalization();
  const { org, project, projectLocked, scope } = useMyTimeContext();
  const [mode, setMode] = useState<"project" | "context">("project");
  const [days, setDays] = useState<(typeof PERIODS)[number]>(7);
  const period = useMyPeriod(days);
  const actions = useMyActions("all");

  // Le choix « projet » n'a de sens qu'avec un projet choisi. Sans projet, on compte le contexte
  // et on masque le choix ; `mode` reste mémorisé pour le prochain projet choisi.
  const focus = mode === "project" ? project : null;
  const keep = (parentId: string) => (focus ? parentId === focus.id : inScope(scope, parentId));
  const entries = useMemo(
    () => toEntries((period.data?.actions ?? []).filter((a) => (focus ? a.projectId === focus.id : inScope(scope, a.projectId)))),
    [period.data, focus, scope],
  );
  const total = entries.reduce((sum, e) => sum + e.minutes, 0);
  const done = new Set(entries.filter((e) => e.done).map((e) => e.actionId)).size;
  const open = (actions.data ?? []).filter((a) => keep(a.parentId)).length;
  const daily = useMemo(
    () => minutesPerDay(entries, lastDays(days)).map((d) => ({ ...d, label: days === 7 ? shortWeekday(d.date, currentLocale) : String(d.date.getDate()) })),
    [entries, days, currentLocale],
  );
  const projects = useMemo(() => minutesPerProject(entries).filter((p) => p.minutes > 0), [entries]);
  const top = useMemo(() => topActions(entries), [entries]);
  const scopeLabel = focus ? focus.name : (org?.name ?? t("header.allContexts"));

  return (
    <div className="space-y-5 pb-6">
      <header className="pt-2">
        <p className="truncate text-sm text-muted-foreground">{t("stats.overview", undefined, { scope: scopeLabel })}</p>
        <h1 className="text-3xl font-bold leading-tight">
          <span className="mt-text-gradient">{t("stats.title")}</span>
        </h1>
      </header>

      <div className="space-y-2">
        {/* Projet fixé par le site : le contexte, c'est lui ; les deux choix compteraient pareil. */}
        {project && !projectLocked && (
          <Chips
            label={t("stats.scope")}
            value={mode}
            onChange={setMode}
            options={[
              { id: "project", label: project.name },
              { id: "context", label: org?.name ?? t("stats.all") },
            ]}
          />
        )}
        <Chips label={t("stats.period")} value={days} onChange={setDays} options={PERIODS.map((d) => ({ id: d, label: t(`stats.d${d}`) }))} />
      </div>

      <section className="grid grid-cols-2 gap-3">
        <StatTile icon={<Clock className="size-4" />} label={t("stats.total")} value={formatDuration(total)} loading={period.isLoading} />
        <StatTile icon={<CheckCircle2 className="size-4" />} label={t("stats.done")} value={String(done)} loading={period.isLoading} />
        <StatTile icon={<ListTodo className="size-4" />} label={t("stats.open")} value={String(open)} loading={actions.isLoading} />
        <StatTile icon={<TrendingUp className="size-4" />} label={t("stats.perDay")} value={formatDuration(total / days)} loading={period.isLoading} />
      </section>

      <Card>
        <SectionTitle className="mb-3">{t("stats.daily")}</SectionTitle>
        {period.isLoading ? (
          <Shimmer className="h-32 w-full rounded-xl" />
        ) : total === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("stats.noData")}</p>
        ) : (
          <DayBars days={days === 90 ? daily.map((d, i) => ({ ...d, label: i % 7 === 0 ? d.label : "" })) : daily} height="h-32" label={(d) => `${d.label} · ${formatDuration(d.minutes)}`} />
        )}
      </Card>

      {projects.length > 0 && (
        <Card>
          <SectionTitle className="mb-3">{t("stats.perProject")}</SectionTitle>
          <div className="space-y-3">
            {projects.map((p) => {
              const share = total > 0 ? (p.minutes / total) * 100 : 0;
              return (
                <div key={p.projectId}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{p.projectName || t("track.personal")}</span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                      {formatDuration(p.minutes)} · {share.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-elevated h-2 overflow-hidden rounded-full">
                    <div className="mt-gradient h-full" style={{ width: `${share}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {top.length > 0 && (
        <Card>
          <SectionTitle className="mb-3">{t("stats.topTasks")}</SectionTitle>
          <ul className="space-y-2">
            {top.map((a) => (
              <li key={a.actionId} className="flex items-center gap-2 text-sm">
                <span className={a.done ? "text-primary" : "text-muted-foreground"}>{a.done ? "✓" : "•"}</span>
                <span className={cn("flex-1 truncate", a.done && "text-muted-foreground line-through")}>{a.name}</span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatDuration(a.minutes)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Chips<T extends string | number>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return (
    <div>
      <p className="mb-1 px-1 text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <div className="mt-scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.id)}
            type="button"
            role="radio"
            aria-checked={o.id === value}
            onClick={() => onChange(o.id)}
            data-active={o.id === value}
            className="mt-elevated max-w-[60vw] shrink-0 truncate rounded-full px-3 py-1.5 text-xs font-medium transition-colors data-[active=true]:bg-[image:var(--mt-gradient)] data-[active=true]:text-primary-foreground"
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

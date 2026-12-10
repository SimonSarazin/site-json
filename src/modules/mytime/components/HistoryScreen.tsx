/**
 * Écran « Historique » : les journées des 30 derniers jours, reconstruites
 * depuis le temps déclaré (projets, actions, durées). Les scrums enregistrés
 * viendront avec leur endpoint.
 */
import { useMemo } from "react";
import { Shimmer } from "./parts";
import { useLocalization } from "@/hooks/useLocalization";
import { useT } from "@/hooks/useT";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { useMyPeriod } from "../hooks/useMyTime";
import { formatDuration } from "../lib/format";
import { historyDays, toEntries } from "../lib/period";
import { inScope } from "../lib/selection";

export default function HistoryScreen() {
  const t = useT("modules/mytime");
  const { currentLocale } = useLocalization();
  const { scope } = useMyTimeContext();
  const period = useMyPeriod(30);
  const days = useMemo(() => historyDays(toEntries((period.data?.actions ?? []).filter((a) => inScope(scope, a.projectId)))), [period.data, scope]);

  return (
    <div className="space-y-4 pb-6">
      <header className="pt-2">
        <h1 className="text-3xl font-bold">{t("history.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("history.subtitle")}</p>
      </header>

      {period.error ? (
        <p className="mt-glass rounded-2xl p-4 text-sm text-destructive">{t("error.title")}</p>
      ) : period.isLoading ? (
        <div role="status" aria-label={t("loading.data")} className="space-y-3">
          <Shimmer className="h-28 w-full rounded-3xl" />
          <Shimmer className="h-28 w-full rounded-3xl" />
        </div>
      ) : days.length === 0 ? (
        <div className="mt-glass rounded-2xl p-6 text-center text-sm text-muted-foreground">{t("history.empty")}</div>
      ) : (
        <div className="space-y-3">
          {days.map((day) => (
            <article key={day.key} className="mt-glass rounded-3xl p-4">
              <header className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="font-semibold first-letter:uppercase">{day.date.toLocaleDateString(currentLocale, { weekday: "long", day: "numeric", month: "long" })}</h3>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatDuration(day.minutes)}</span>
              </header>
              {day.projects.map((p) => (
                <div key={p.projectId} className="mt-2">
                  <p className="flex items-baseline justify-between gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                    <span className="truncate">{p.projectName || t("track.personal")}</span>
                    <span className="shrink-0 font-mono normal-case tabular-nums">{formatDuration(p.minutes)}</span>
                  </p>
                  <ul className="mt-1 space-y-0.5 text-sm">
                    {p.items.map((item, i) => (
                      <li key={i} className="flex items-baseline gap-2">
                        <span className={item.done ? "text-primary" : "text-muted-foreground"}>{item.done ? "✓" : "•"}</span>
                        <span className="min-w-0 flex-1 truncate">{item.name}</span>
                        <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">{formatDuration(item.minutes)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

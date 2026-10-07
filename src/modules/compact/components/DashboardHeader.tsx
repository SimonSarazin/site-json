import type { ReactNode } from "react";
import { AlertTriangle, CalendarClock, ChevronRight, Clock, FlaskConical, HandCoins, Receipt, Wallet, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { formatMinutes, groupRendezVous, nextRendezVous } from "../lib/compactHeader";
import type { CompactHeaderData, CompactHeaderWidget, CompactRendezVous } from "../types";

interface DashboardHeaderProps {
  credits: number;
  header: CompactHeaderData;
  /** Racine du fil d'Ariane : titre de la section ou nom de l'entité. */
  rootLabel: string;
  /** Projet ou personne sélectionné, null sinon. */
  focusLabel: string | null;
  onClearFocus: () => void;
}

/**
 * En-tête du tableau de bord : pastilles personnelles (crédits, à verser, à
 * payer, temps du jour, à tester), fil d'Ariane de la sélection, prochain
 * rendez-vous. Comme le legacy, une pastille financière ou la file de test
 * vide n'est pas affichée ; « Aujourd'hui » l'est même à zéro.
 */
export function DashboardHeader({ credits, header, rootLabel, focusLabel, onClearFocus }: DashboardHeaderProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const euro = (n: number) =>
    new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const { promises, payables, toTest, today, rendezVous } = header;
  const failed = (key: CompactHeaderWidget, label: string) =>
    header.errors[key] ? <ErrorPill key={key} label={label} message={header.errors[key]!} /> : null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Pill icon={<Wallet className="size-4" />} label={t("header.credits")} value={new Intl.NumberFormat(currentLocale).format(credits)} title={t("header.creditsTitle")} />

        {promises && promises.totalRemaining > 0 && (
          <Pill icon={<HandCoins className="size-4" />} label={t("header.pledges")} value={euro(promises.totalRemaining)} title={t("header.pledgesTitle")}>
            <PopoverList title={t("header.pledgesTitle")} empty={t("header.none")}>
              {promises.items
                .filter((p) => p.remaining > 0)
                .map((p, i) => (
                  <Row key={`${p.answerId}-${i}`} primary={p.poste || p.projectName} secondary={`${p.projectName} · ${p.financerName}`} value={euro(p.remaining)} />
                ))}
            </PopoverList>
          </Pill>
        )}

        {payables && payables.totalRemaining > 0 && (
          <Pill icon={<Receipt className="size-4" />} label={t("header.payables")} value={euro(payables.totalRemaining)} title={t("header.payablesTitle", undefined, { days: payables.days })}>
            <PopoverList title={t("header.payablesTitle", undefined, { days: payables.days })} empty={t("header.none")}>
              {payables.items.map((p) => (
                <Row key={p.actionId} primary={p.actionName} secondary={`${p.projectName} · ${p.doneAtFormatted}`} value={euro(p.remaining)} />
              ))}
            </PopoverList>
          </Pill>
        )}

        {today && (
          <Pill
            icon={<Clock className="size-4" />}
            label={t("header.today")}
            value={formatMinutes(today.totalMinutes)}
            muted={today.totalMinutes <= 0}
            title={t("header.todayTitle", undefined, { actions: today.actionsCount, subtasks: today.subtasksCount })}
          >
            <PopoverList title={t("header.todayTitle", undefined, { actions: today.actionsCount, subtasks: today.subtasksCount })} empty={t("header.todayEmpty")}>
              {today.projects.map((p) => (
                <Row key={p.projectId} primary={p.projectName} secondary={t("header.tasks", undefined, { count: p.actionsCount })} value={formatMinutes(p.minutes)} />
              ))}
            </PopoverList>
          </Pill>
        )}

        {toTest && toTest.count > 0 && (
          <Pill icon={<FlaskConical className="size-4" />} label={t("header.toTest")} value={String(toTest.count)} title={t("header.toTestTitle", undefined, { days: toTest.days })}>
            <PopoverList title={t("header.toTestTitle", undefined, { days: toTest.days })} empty={t("header.none")}>
              {toTest.items.map((a) => (
                <Row
                  key={a.actionId}
                  primary={a.name}
                  secondary={[a.projectName, a.declaredBy].filter(Boolean).join(" · ")}
                  value={formatMinutes(a.minutes)}
                />
              ))}
            </PopoverList>
          </Pill>
        )}
        {failed("promises", t("header.pledges"))}
        {failed("payables", t("header.payables"))}
        {failed("today", t("header.today"))}
        {failed("toTest", t("header.toTest"))}
        {failed("rendezVous", t("header.next"))}
      </div>

      <nav aria-label={t("header.breadcrumb")} className="flex min-w-0 flex-1 items-center justify-center gap-1 text-sm">
        <span className={cn("truncate", focusLabel ? "text-muted-foreground" : "font-semibold")}>{rootLabel}</span>
        {focusLabel && (
          <>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate font-semibold">{focusLabel}</span>
            <button
              type="button"
              onClick={onClearFocus}
              title={t("actions.clearFocus")}
              aria-label={t("actions.clearFocus")}
              className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </>
        )}
      </nav>

      <NextRendezVous items={rendezVous} />
    </div>
  );
}

/** Pastille dont la requête a échoué : le message est au survol. */
function ErrorPill({ label, message }: { label: string; message: string }) {
  const t = useT("modules/compact");
  return (
    <div
      className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-destructive"
      title={message}
    >
      <AlertTriangle className="size-4" />
      <span className="flex flex-col items-start leading-tight">
        <span className="text-[11px]">{label}</span>
        <span className="text-sm font-semibold">{t("header.failed")}</span>
      </span>
    </div>
  );
}

/** Pastille ; avec `children`, elle ouvre un popover de détail. */
function Pill({
  icon,
  label,
  value,
  title,
  muted,
  children,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  title: string;
  muted?: boolean;
  children?: ReactNode;
}) {
  const body = (
    <>
      <span className={cn(muted ? "text-muted-foreground" : "text-primary")}>{icon}</span>
      <span className="flex flex-col items-start leading-tight">
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <span className={cn("text-sm font-semibold tabular-nums", muted && "text-muted-foreground")}>{value}</span>
      </span>
    </>
  );
  const className = "flex items-center gap-2 rounded-md border bg-background px-3 py-1.5";
  if (!children) {
    return (
      <div className={className} title={title}>
        {body}
      </div>
    );
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={cn(className, "transition-colors hover:bg-muted")} title={title} aria-haspopup="dialog">
          {body}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        {children}
      </PopoverContent>
    </Popover>
  );
}

function PopoverList({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <div>
      <p className="border-b px-3 py-2 text-xs font-medium text-muted-foreground">{title}</p>
      {children.length === 0 ? (
        <p className="px-3 py-3 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="max-h-80 divide-y overflow-y-auto">{children}</ul>
      )}
    </div>
  );
}

function Row({ primary, secondary, value }: { primary: string; secondary?: string; value: string }) {
  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{primary}</span>
        {secondary && <span className="block truncate text-xs text-muted-foreground">{secondary}</span>}
      </span>
      <span className="shrink-0 text-sm font-medium tabular-nums">{value}</span>
    </li>
  );
}

/** « Prochain : … » et le menu des rendez-vous : aujourd'hui, 14 jours, plus tard. */
function NextRendezVous({ items }: { items: CompactRendezVous[] | null }) {
  const t = useT("modules/compact");
  const now = new Date();
  const list = items ?? [];
  const next = nextRendezVous(list, now);
  const groups = groupRendezVous(list, now);
  const sections = [
    { key: "today", title: t("header.rvToday"), items: groups.today },
    { key: "soon", title: t("header.rvSoon"), items: groups.soon },
    { key: "later", title: t("header.rvLater"), items: groups.later },
  ].filter((s) => s.key !== "later" || s.items.length > 0);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex min-w-0 max-w-xs items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm transition-colors hover:bg-muted"
          aria-haspopup="dialog"
        >
          <CalendarClock className={cn("size-4 shrink-0", next ? "text-primary" : "text-muted-foreground")} />
          <span className="shrink-0 text-muted-foreground">{t("header.next")}</span>
          <span className="truncate font-medium">{next ? next.name : t("header.noEvent")}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <p className="border-b px-3 py-2 text-sm font-semibold">{t("header.rvTitle")}</p>
        <div className="max-h-96 overflow-y-auto">
          {sections.map((s) => (
            <div key={s.key} className="border-b last:border-b-0">
              <p className="flex items-center justify-between px-3 pt-2 text-xs font-medium text-muted-foreground">
                {s.title}
                <span className="tabular-nums">{s.items.length}</span>
              </p>
              {s.items.length === 0 ? (
                <p className="px-3 pb-2 pt-1 text-sm text-muted-foreground">{t("header.none")}</p>
              ) : (
                <ul className="pb-1">
                  {s.items.map((rv) => (
                    <Row key={rv.id} primary={rv.name} value={rv.startLabel.slice(s.key === "today" ? 11 : 0)} />
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

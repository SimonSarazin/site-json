import { Suspense, useState, type ReactNode } from "react";
import { AlertTriangle, CalendarClock, CalendarDays, Clock, FlaskConical, HandCoins, Receipt, Wallet } from "lucide-react";
import { lazy } from "vite-preload";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { formatMinutes, formatRvStart, groupRendezVous, nextRendezVous } from "../lib/compactHeader";
import type { CompactHeaderData, CompactHeaderWidget, CompactRendezVous } from "../types";

// Fenêtres des pastilles en lazy (constantes de module, évaluées une fois) : rien ne s'en
// télécharge tant qu'on n'en ouvre pas une — le calendrier et « Ma journée » tirent la grille
// horaire, le glisser-déposer et les éditeurs d'action.
const CalendarDialog = lazy(() => import("./CalendarDialog"));
const CreditsDialog = lazy(() => import("./CreditsDialog"));
const PayablesDialog = lazy(() => import("./PayablesDialog"));
const PromisesDialog = lazy(() => import("./PromisesDialog"));
const TodayDialog = lazy(() => import("./TodayDialog"));
const ToTestDialog = lazy(() => import("./ToTestDialog"));

interface DashboardHeaderProps {
  credits: number;
  header: CompactHeaderData;
  /** Fil d'Ariane du contexte (cf. ContextBreadcrumb). */
  breadcrumb: ReactNode;
  /** Coéquipier focalisé : « Aujourd'hui » ouvre sa journée (la pastille reste la sienne). */
  person?: { id: string; name: string } | null;
  /** Projets du tableau de bord : périmètre du calendrier de l'équipe. */
  projectIds: string[];
  /** Projets où créer une action depuis une plage tracée sur un calendrier. */
  projects?: readonly { id: string; name: string }[];
}

/**
 * En-tête du tableau de bord : pastilles personnelles (crédits, à verser, à
 * payer, temps du jour, à tester), fil d'Ariane de la sélection, prochain
 * rendez-vous. Comme le legacy, une pastille financière ou la file de test
 * vide n'est pas affichée ; « Aujourd'hui » l'est même à zéro.
 */
export function DashboardHeader({ credits, header, breadcrumb, person = null, projectIds, projects = [] }: DashboardHeaderProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const euro = (n: number) =>
    new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const { promises, payables, toTest, today, rendezVous } = header;
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [pledgesOpen, setPledgesOpen] = useState(false);
  const [payablesOpen, setPayablesOpen] = useState(false);
  const [toTestOpen, setToTestOpen] = useState(false);
  const [todayOpen, setTodayOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const failed = (key: CompactHeaderWidget, label: string) =>
    header.errors[key] ? <ErrorPill key={key} label={label} message={header.errors[key]!} /> : null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-3 rounded-md border bg-card px-3 py-2">
      {/* Mobile : grille de pastilles de même largeur, au lieu de lignes inégales. */}
      <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
        <Pill
          icon={<Wallet className="size-4" />}
          label={t("header.credits")}
          value={new Intl.NumberFormat(currentLocale).format(credits)}
          title={t("header.creditsOpen")}
          onClick={() => setCreditsOpen(true)}
        />
        <OnFirstOpen open={creditsOpen}>
          <CreditsDialog open={creditsOpen} onOpenChange={setCreditsOpen} credits={credits} />
        </OnFirstOpen>

        {promises && promises.totalRemaining > 0 && (
          <>
            <Pill
              icon={<HandCoins className="size-4" />}
              label={t("header.pledges")}
              value={euro(promises.totalRemaining)}
              title={t("header.pledgesTitle")}
              onClick={() => setPledgesOpen(true)}
            />
            <OnFirstOpen open={pledgesOpen}>
              <PromisesDialog open={pledgesOpen} onOpenChange={setPledgesOpen} promises={promises} />
            </OnFirstOpen>
          </>
        )}

        {payables && payables.totalRemaining > 0 && (
          <>
            <Pill
              icon={<Receipt className="size-4" />}
              label={t("header.payables")}
              value={euro(payables.totalRemaining)}
              title={t("header.payablesTitle", undefined, { days: payables.days })}
              onClick={() => setPayablesOpen(true)}
            />
            <OnFirstOpen open={payablesOpen}>
              <PayablesDialog open={payablesOpen} onOpenChange={setPayablesOpen} payables={payables} />
            </OnFirstOpen>
          </>
        )}

        {today && (
          <>
            <Pill
              icon={<Clock className="size-4" />}
              label={t("header.today")}
              value={formatMinutes(today.totalMinutes)}
              muted={today.totalMinutes <= 0}
              title={t("header.todayTitle", undefined, { actions: today.actionsCount, subtasks: today.subtasksCount })}
              onClick={() => setTodayOpen(true)}
            />
            <OnFirstOpen open={todayOpen}>
              <TodayDialog open={todayOpen} onOpenChange={setTodayOpen} person={person} projectIds={projectIds} projects={projects} />
            </OnFirstOpen>
          </>
        )}

        {toTest && toTest.count > 0 && (
          <>
            <Pill
              icon={<FlaskConical className="size-4" />}
              label={t("header.toTest")}
              value={String(toTest.count)}
              title={t("header.toTestTitle", undefined, { days: toTest.days })}
              onClick={() => setToTestOpen(true)}
            />
            <OnFirstOpen open={toTestOpen}>
              <ToTestDialog open={toTestOpen} onOpenChange={setToTestOpen} toTest={toTest} />
            </OnFirstOpen>
          </>
        )}
        {failed("promises", t("header.pledges"))}
        {failed("payables", t("header.payables"))}
        {failed("today", t("header.today"))}
        {failed("toTest", t("header.toTest"))}
        {failed("rendezVous", t("header.next"))}
      </div>

      {/* Mobile : la sélection passe sous le calendrier et le prochain rendez-vous. */}
      <div className="order-last flex w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">{breadcrumb}</div>

      {/* Le calendrier précède les rendez-vous, comme le legacy : même sujet,
          du plus large (toute l'équipe) au plus précis (le prochain RV). */}
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
        <button
          type="button"
          onClick={() => setCalendarOpen(true)}
          aria-haspopup="dialog"
          aria-label={t("calendar.open")}
          title={t("calendar.open")}
          className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <CalendarDays className="size-4" />
        </button>
        <OnFirstOpen open={calendarOpen}>
          <CalendarDialog open={calendarOpen} onOpenChange={setCalendarOpen} projectIds={projectIds} projects={projects} />
        </OnFirstOpen>
        <NextRendezVous items={rendezVous} />
      </div>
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
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  title: string;
  muted?: boolean;
  /** Ouvre la fenêtre de détail (ex. « Mes paiements »). */
  onClick?: () => void;
}) {
  const tone = muted ? "text-muted-foreground" : "text-primary";
  // Mobile : l'icône passe en petit devant le libellé, pour laisser au montant toute la largeur.
  const body = (
    <>
      <span className={cn("hidden sm:inline", tone)}>{icon}</span>
      <span className="flex min-w-0 flex-col items-start leading-tight">
        <span className="flex max-w-full items-center gap-1 text-[11px] text-muted-foreground">
          <span className={cn("shrink-0 sm:hidden [&>svg]:size-3", tone)}>{icon}</span>
          <span className="truncate">{label}</span>
        </span>
        <span className={cn("max-w-full truncate font-mono text-sm font-semibold tabular-nums", muted && "text-muted-foreground")}>{value}</span>
      </span>
    </>
  );
  const className = "flex min-w-0 items-center gap-2 rounded-md border bg-background px-2.5 py-1 focus-visible:outline-2 focus-visible:outline-ring";
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-haspopup="dialog" title={title} className={cn(className, "transition-colors hover:bg-muted")}>
        {body}
      </button>
    );
  }
  return (
    <div className={className} title={title}>
      {body}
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
  const { currentLocale } = useLocalization();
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
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm transition-colors hover:bg-muted sm:max-w-xs sm:flex-none"
          aria-haspopup="dialog"
        >
          <CalendarClock className={cn("size-4 shrink-0", next ? "text-primary" : "text-muted-foreground")} />
          <span className="shrink-0 text-muted-foreground">{t("header.next")}</span>
          <span className="truncate font-medium">{next ? next.name : t("header.noEvent")}</span>
          {next && (
            <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
              {formatRvStart(next.start, currentLocale, next.start.toDateString() !== now.toDateString())}
            </span>
          )}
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
                    <Row key={rv.id} primary={rv.name} value={formatRvStart(rv.start, currentLocale, s.key !== "today")} />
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

/**
 * Monte une fenêtre lazy à sa première ouverture, puis la garde montée : son
 * animation de fermeture se joue et une réouverture est immédiate. Montée
 * fermée dès le départ, `lazy()` téléchargerait tout à l'affichage de l'en-tête.
 * Fallback vide : la fenêtre paraît une fois son code arrivé ; un squelette
 * dans l'en-tête, hors de la fenêtre, n'aurait pas de sens.
 */
function OnFirstOpen({ open, children }: { open: boolean; children: ReactNode }) {
  const [opened, setOpened] = useState(open);
  // Mise à jour pendant le rendu (motif React « état dérivé du rendu précédent ») : pas d'effet ni de rendu vide en plus.
  if (open && !opened) setOpened(true);
  return opened ? <Suspense fallback={null}>{children}</Suspense> : null;
}

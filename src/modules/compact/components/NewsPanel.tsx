import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Newspaper } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { getBaseUrl } from "@/lib/constant/common";
import { cn } from "@/lib/utils";
import { mediaUrl } from "../lib/compactActions";
import { dayLabel, forProject, groupByDay, timeAgo } from "../lib/compactNews";
import type { CompactNewsData, CompactProject } from "../types";
import { CountChip, Panel, type PanelFold } from "./Panel";

type View = "feed" | "showcase";
type FeedTab = "actions" | "payments" | "fundings";

interface NewsPanelProps {
  /** Repli de la colonne vers la gauche (≥ xl). */
  fold?: PanelFold;
  className?: string;
  news: CompactNewsData | undefined;
  loading: boolean;
  error: Error | null;
  /** Projet sélectionné : restreint le fil et choisit les images du Showcase. */
  project: CompactProject | null;
}

/**
 * Colonne « Actualités » du legacy : un fil (actions, paiements, financements,
 * restreint au projet sélectionné) et un Showcase (images en vedette du
 * projet sélectionné).
 */
export function NewsPanel({ fold, className, news, loading, error, project }: NewsPanelProps) {
  const t = useT("modules/compact");
  const [view, setView] = useState<View>("feed");

  return (
    <Panel
      fold={fold}
      className={className}
      title={t("news.title")}
      icon={<Newspaper className="size-4" />}
      tools={
        <div role="tablist" aria-label={t("news.title")} className="flex rounded-md border p-0.5">
          {(["feed", "showcase"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={cn(
                "rounded px-1.5 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(v === "feed" ? "news.feed" : "news.showcase")}
            </button>
          ))}
        </div>
      }
    >
      {view === "feed" ? (
        <Feed news={news} loading={loading} error={error} projectId={project?.id ?? null} />
      ) : (
        // `key` : changer de projet repart de la première image.
        <Showcase key={project?.id ?? "none"} project={project} />
      )}
    </Panel>
  );
}

function Feed({ news, loading, error, projectId }: { news: CompactNewsData | undefined; loading: boolean; error: Error | null; projectId: string | null }) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const [tab, setTab] = useState<FeedTab>("actions");
  const now = useMemo(() => new Date(), [news]); // eslint-disable-line react-hooks/exhaustive-deps -- « maintenant » suit le chargement du fil
  const euro = (n: number) => new Intl.NumberFormat(currentLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

  const actions = forProject(news?.actions ?? [], projectId, (a) => a.parentId);
  const payments = forProject(news?.payments ?? [], projectId, (p) => p.parentId);
  const fundings = forProject(news?.fundings ?? [], projectId, (f) => f.projectId);
  const tabs: { value: FeedTab; label: string; count: number }[] = [
    { value: "actions", label: t("news.actions"), count: actions.length },
    { value: "payments", label: t("news.payments"), count: payments.length },
    { value: "fundings", label: t("news.fundings"), count: fundings.length },
  ];

  let body: ReactNode;
  if (error) {
    body = <p className="text-sm text-destructive">{error.message}</p>;
  } else if (loading || !news) {
    body = (
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  } else if (tab === "actions") {
    body = actions.length === 0 ? (
      <Empty text={t("news.emptyActions", undefined, { days: news.rangeDays })} />
    ) : (
      groupByDay(actions).map((group) => (
        <section key={group.day} aria-label={dayLabel(group.day, now, currentLocale, dayLabels(t))}>
          <h3 className="sticky top-0 z-[1] -mx-3 flex items-center gap-2 bg-card px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {dayLabel(group.day, now, currentLocale, dayLabels(t))}
            <span aria-hidden className="h-px flex-1 bg-border" />
            <span className="font-mono tabular-nums">{group.items.length}</span>
          </h3>
          <ul className="mb-2">
            {group.items.map((a) => (
              <li key={a.id} className="flex gap-2 py-1">
                <StatusDot status={a.status} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] leading-snug">{a.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {[t(`news.status.${a.status}`), a.parentName, a.creator?.name, timeAgo(a.lastActivity, now, currentLocale)].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))
    );
  } else if (tab === "payments") {
    body = payments.length === 0 ? (
      <Empty text={t("news.emptyPayments", undefined, { days: news.rangeDays })} />
    ) : (
      <ul className="divide-y">
        {payments.map((p) => (
          <li key={p.id} className="flex items-baseline gap-2 py-1.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px]">{p.to || t("hours.unknown")}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {[p.actionName, p.parentName, timeAgo(p.date, now, currentLocale)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <span className="shrink-0 text-right">
              <span className="block font-mono text-xs font-semibold tabular-nums">{euro(p.amount)}</span>
              {p.confirmation !== "confirmed" && <span className="block text-[10px] text-muted-foreground">{t("news.pending")}</span>}
            </span>
          </li>
        ))}
      </ul>
    );
  } else {
    body = fundings.length === 0 ? (
      <Empty text={t("news.emptyFundings", undefined, { days: news.rangeDays })} />
    ) : (
      <ul className="divide-y">
        {fundings.map((f) => (
          <li key={f.id} className="flex items-baseline gap-2 py-1.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px]">{f.financerName || t("hours.unknown")}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {[f.poste, f.projectName, timeAgo(f.date, now, currentLocale)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-primary">+{euro(f.amount)}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <div role="tablist" aria-label={t("news.feed")} className="sticky top-0 z-[2] -mx-3 mb-1 flex gap-3 overflow-x-auto border-b bg-card px-3 [scrollbar-width:none]">
        {tabs.map((tb) => (
          <button
            key={tb.value}
            type="button"
            role="tab"
            aria-selected={tab === tb.value}
            onClick={() => setTab(tb.value)}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-1 border-b-2 py-1.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              tab === tb.value ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tb.label}
            {news && <span className="font-mono tabular-nums opacity-70">{tb.count}</span>}
          </button>
        ))}
      </div>
      {body}
    </>
  );
}

function dayLabels(t: ReturnType<typeof useT>) {
  return { today: t("news.today"), yesterday: t("news.yesterday"), undated: t("news.undated") };
}

const STATUS_COLOR: Record<string, string> = {
  done: "bg-primary",
  tracking: "bg-primary/60",
  totest: "bg-chart-3",
  next: "bg-muted-foreground",
  discuter: "bg-muted-foreground",
  todo: "bg-transparent border border-muted-foreground",
};

function StatusDot({ status }: { status: string }) {
  return <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", STATUS_COLOR[status] ?? STATUS_COLOR.todo)} />;
}

function Empty({ text }: { text: string }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{text}</p>;
}

const AUTO_ADVANCE_MS = 6000;

/** Carrousel des images en vedette du projet sélectionné ; défilement auto, sauf survol ou mouvement réduit. */
function Showcase({ project }: { project: CompactProject | null }) {
  const t = useT("modules/compact");
  const baseUrl = getBaseUrl();
  const items = project?.showcase ?? [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;
  const current = count ? index % count : 0;

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (!project) return <EmptyShowcase title={t("news.showcaseSelectTitle")} text={t("news.showcaseSelectText")} />;
  if (count === 0) return <EmptyShowcase title={t("news.showcaseEmptyTitle")} text={t("news.showcaseEmptyText", undefined, { name: project.name })} />;

  const item = items[current];
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);

  return (
    <div
      className="flex flex-col gap-2"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <figure className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted" aria-roledescription={t("news.showcase")} aria-live="polite">
        <img key={item.image} src={mediaUrl(item.image, baseUrl)} alt={item.name} className="size-full object-cover motion-safe:animate-in motion-safe:fade-in" />
        {item.name && (
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-6 text-[13px] font-medium text-white">
            {item.name}
          </figcaption>
        )}
        {count > 1 && (
          <>
            <ArrowButton side="left" label={t("news.previous")} onClick={() => go(-1)} />
            <ArrowButton side="right" label={t("news.next")} onClick={() => go(1)} />
          </>
        )}
      </figure>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] text-muted-foreground">{project.name}</span>
        {count > 1 && (
          <div className="flex items-center gap-1.5">
            {items.map((it, i) => (
              <button
                key={it.image + i}
                type="button"
                aria-label={t("news.goTo", undefined, { n: i + 1 })}
                aria-current={i === current}
                onClick={() => setIndex(i)}
                className={cn("h-1.5 rounded-full transition-all", i === current ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/40")}
              />
            ))}
          </div>
        )}
        <CountChip>
          {current + 1} / {count}
        </CountChip>
      </div>
      {count > 1 && (
        <ul className="grid grid-cols-3 gap-1.5" aria-label={t("news.showcase")}>
          {items.map((it, i) => (
            <li key={it.image + i}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={it.name || t("news.goTo", undefined, { n: i + 1 })}
                aria-current={i === current}
                className={cn(
                  "block aspect-square w-full overflow-hidden rounded border-2 transition-opacity focus-visible:outline-2 focus-visible:outline-ring",
                  i === current ? "border-primary" : "border-transparent opacity-70 hover:opacity-100",
                )}
              >
                <img src={mediaUrl(it.image, baseUrl)} alt="" className="size-full object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ArrowButton({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "absolute top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-background/80 text-foreground shadow-sm backdrop-blur transition-opacity hover:bg-background focus-visible:outline-2 focus-visible:outline-ring",
        side === "left" ? "left-2" : "right-2",
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

function EmptyShowcase({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 py-8 text-center">
      <ImageOff className="mb-2 size-8 text-muted-foreground/50" />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  );
}

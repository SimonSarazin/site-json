import { Loader2 } from "lucide-react";
import type { Event, SearchEntity } from "@communecter/cocolight-api-client";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/useT";
import SearchListView from "@/modules/search/components/SearchListView";
import type { ListConf } from "@/modules/search/schema";
import type { AgendaTab } from "../schema";
import { format } from "date-fns";
import getDateFnsLocale from "@/dateFns";
import useItem from "@/modules/search/hooks/useItem";
import { eventOccurrence } from "../lib/eventDates";

export interface AgendaListProps {
  tab: AgendaTab;
  onTabChange: (t: AgendaTab) => void;
  tabs: AgendaTab[];
  /** Events déjà fetchés + filtrés (tags) par le conteneur Agenda (source unique). */
  buckets: Record<AgendaTab, Event[]>;
  loading: boolean;
  card: ListConf["card"];
  preview: ListConf["preview"];
  columns?: ListConf["columns"];
  /** Pagination PAR ONGLET : En cours et À venir partagent le flux « prochains », Passés a le sien. */
  hasMore?: Partial<Record<AgendaTab, boolean>>;
  onLoadMore?: (tab: AgendaTab) => void;
  loadingMore?: Partial<Record<AgendaTab, boolean>>;
  /** false = teaser : un seul bucket (= `tab`), sans barre d'onglets. */
  showTabs?: boolean;
  onEventClick?: (event: Event) => void;
}

function AgendaDayRow({ event, onClick }: { event: Event; onClick?: (event: Event) => void }) {
  const data = useItem(event);
  const occurrence = eventOccurrence(event);
  const locale = getDateFnsLocale();
  const time = occurrence.start ? format(occurrence.start, "HH:mm", { locale }) : null;
  const locality = data.address?.addressLocality;

  return (
    <button
      type="button"
      onClick={() => onClick?.(event)}
      className="grid w-full grid-cols-[4rem_minmax(0,1fr)_minmax(10rem,15rem)] border-b border-border/60 text-left transition-colors hover:bg-muted/40"
    >
      <span className="self-stretch border-l-4 border-primary bg-primary/10 px-2 py-3 font-semibold tabular-nums text-primary">
        {time ?? "—"}
      </span>
      <span className="min-w-0 px-4 py-3">
        <span className="block font-semibold uppercase leading-tight text-primary">
          {data.name || "Événement"}
        </span>
        {data.shortDescription && (
          <span className="mt-1 block line-clamp-2 text-sm text-muted-foreground">
            {data.shortDescription}
          </span>
        )}
      </span>
      {locality && (
        <span className="flex items-center bg-sky-900 px-3 py-3 text-sm font-semibold uppercase text-white">
          {locality}
        </span>
      )}
    </button>
  );
}

function AgendaDayList({ events, onEventClick }: { events: Event[]; onEventClick?: (event: Event) => void }) {
  const locale = getDateFnsLocale();
  const groups = new Map<string, { date: Date; events: Event[] }>();

  for (const event of events) {
    const start = eventOccurrence(event).start;
    if (!start) continue;
    const key = format(start, "yyyy-MM-dd");
    const group = groups.get(key);
    if (group) group.events.push(event);
    else groups.set(key, { date: start, events: [event] });
  }

  return (
    <div className="space-y-3">
      {Array.from(groups.entries()).map(([key, group]) => (
        <section key={key}>
          <h3 className="mb-1 bg-sky-100 px-3 py-2 text-center text-sm font-bold uppercase text-foreground">
            {format(group.date, "EEEE d MMMM", { locale })}
          </h3>
          <div className="overflow-hidden border-y border-border/60 bg-card">
            {group.events
              .sort((a, b) => (eventOccurrence(a).start?.getTime() ?? 0) - (eventOccurrence(b).start?.getTime() ?? 0))
              .map((event, index) => (
                <AgendaDayRow key={(event as unknown as { _id?: string })._id || index} event={event} onClick={onEventClick} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * Vue LISTE présentationnelle : onglets temporels (ou bucket unique en teaser) + `SearchListView`
 * (cartes event + détail au clic). Aucune donnée propre — tout vient d'Agenda (fetch + filtres centralisés).
 */
export default function AgendaList({
  tab,
  onTabChange,
  tabs,
  buckets,
  loading,
  card,
  preview,
  columns,
  hasMore,
  onLoadMore,
  loadingMore,
  showTabs = true,
  onEventClick,
}: AgendaListProps) {
  const t = useT("modules/agenda");

  // « Charger plus » rendu dès que le flux de l'onglet a une page suivante — bucket vide compris
  // (ex. une page entière d'événements en cours : « À venir » est vide mais la suite du flux existe).
  const loadMore = (tb: AgendaTab) =>
    hasMore?.[tb] ? (
      <div className="mt-6 flex justify-center">
        <Button variant="outline" onClick={() => onLoadMore?.(tb)} disabled={!!loadingMore?.[tb]}>
          {loadingMore?.[tb] ? t("loadingMore") : t("loadMore")}
        </Button>
      </div>
    ) : null;

  const renderBucket = (tb: AgendaTab) =>
    loading && tab === tb ? (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    ) : buckets[tb].length > 0 ? (
      !showTabs ? (
        <>
          <AgendaDayList events={buckets[tb]} onEventClick={onEventClick} />
          {loadMore(tb)}
        </>
      ) : (
        <>
          <SearchListView results={buckets[tb] as unknown as SearchEntity[]} columns={columns} card={card} preview={preview} />
          {loadMore(tb)}
        </>
      )
    ) : (
      <>
        <div className="py-12 text-center text-muted-foreground">{t("empty")}</div>
        {loadMore(tb)}
      </>
    );

  // Teaser : un seul bucket (= onglet par défaut), sans barre d'onglets.
  if (!showTabs) return <div className="mt-2">{renderBucket(tab)}</div>;

  return (
    <Tabs value={tab} onValueChange={(v) => onTabChange(v as AgendaTab)} className="w-full">
      <TabsList>
        {tabs.map((tb) => (
          <TabsTrigger key={tb} value={tb}>{t(`tab.${tb}`)}</TabsTrigger>
        ))}
      </TabsList>

      {tabs.map((tb) => (
        <TabsContent key={tb} value={tb} className="mt-6">
          {renderBucket(tb)}
        </TabsContent>
      ))}
    </Tabs>
  );
}

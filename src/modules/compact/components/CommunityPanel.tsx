import { useMemo, useState } from "react";
import { Search, Users, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useT } from "@/hooks/useT";
import { initiales } from "@/lib/initiales";
import { getBaseUrl } from "@/lib/constant/common";
import { cn } from "@/lib/utils";
import { mediaUrl } from "../lib/compactActions";
import { communityRows } from "../lib/compactCommunity";
import type { CompactAction, CompactDashboardData } from "../types";
import { Panel, type PanelFold } from "./Panel";

interface CommunityPanelProps {
  /** Repli de la colonne vers la gauche (≥ xl). */
  fold?: PanelFold;
  className?: string;
  /** Porte la sélection en cours (fil rouge). */
  active?: boolean;
  community: CompactDashboardData["community"];
  /** Actions de la période : elles donnent l'activité de chaque personne. */
  actions: CompactAction[];
  rangeDays: number;
  selectedPersonId: string | null;
  onSelectPerson: (id: string) => void;
}

type Scope = "active" | "all";

/**
 * Annuaire d'activité : qui fait avancer le travail, et le retrouver vite.
 * Actifs (contributeurs de la période) ou tous les membres, filtre par rôle,
 * recherche par nom ; une ligne par personne, triée par nombre d'actions.
 */
export function CommunityPanel({ fold, className, active, community, actions, rangeDays, selectedPersonId, onSelectPerson }: CommunityPanelProps) {
  const t = useT("modules/compact");
  const baseUrl = getBaseUrl();
  const [scope, setScope] = useState<Scope>("active");
  const [role, setRole] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => communityRows(community, actions, { scope, role, query }), [community, actions, scope, role, query]);
  const maxCount = Math.max(1, ...rows.map((r) => r.actionCount));
  const filtered = role !== null || query !== "";

  const scopes: { value: Scope; label: string; count: number; title: string }[] = [
    { value: "active", label: t("community.scopeActive"), count: community.activeUsers.length, title: t("community.active", undefined, { days: rangeDays }) },
    { value: "all", label: t("community.scopeAll"), count: community.members.length, title: t("community.all") },
  ];

  return (
    <Panel
      fold={fold}
      className={className}
      active={active}
      title={t("community.title")}
      icon={<Users className="size-4" />}
      tools={
        <div role="group" aria-label={t("community.scope")} className="flex rounded-md border p-0.5">
          {scopes.map((s) => (
            <button
              key={s.value}
              type="button"
              title={s.title}
              aria-pressed={scope === s.value}
              onClick={() => setScope(s.value)}
              className={cn(
                "flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                scope === s.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
              <span className="font-mono tabular-nums opacity-80">{s.count}</span>
            </button>
          ))}
        </div>
      }
    >
      <div className="sticky top-0 z-10 -mx-3 flex gap-1.5 bg-card px-3 pb-2.5 pt-1.5">
        <label className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md border bg-background px-2 focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder={t("community.search")}
            aria-label={t("community.search")}
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("community.clearSearch")}
              title={t("community.clearSearch")}
              className="rounded text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </label>
        {community.roles.length > 0 && (
          <select
            value={role ?? ""}
            onChange={(e) => setRole(e.target.value || null)}
            aria-label={t("community.groups")}
            className={cn(
              "h-7 max-w-[45%] shrink-0 truncate rounded-md border bg-background px-1.5 text-xs focus-visible:outline-2 focus-visible:outline-ring",
              role && "border-primary text-primary",
            )}
          >
            <option value="">{t("community.allRoles")}</option>
            {community.roles.map((r) => (
              <option key={r.name} value={r.name}>
                {r.name} ({r.count})
              </option>
            ))}
          </select>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <p className="text-sm text-muted-foreground">{t(filtered ? "community.noMatch" : "community.noPeople")}</p>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setRole(null);
                setQuery("");
              }}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <X className="size-3" />
              {t("community.clearFilters")}
            </button>
          )}
        </div>
      ) : (
        <ul className="-mx-1">
          {rows.map(({ person, roles, actionCount }) => {
            const selected = selectedPersonId === person.id;
            return (
              <li key={person.id}>
                <button
                  type="button"
                  onClick={() => onSelectPerson(person.id)}
                  aria-pressed={selected}
                  className={cn(
                    "grid w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md border-l-2 px-1 py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    selected ? "border-l-primary bg-primary/5" : "border-l-transparent hover:bg-muted",
                  )}
                >
                  <Avatar className="size-7" aria-hidden>
                    <AvatarImage src={mediaUrl(person.image, baseUrl)} alt="" />
                    <AvatarFallback className="text-[10px]">{initiales(person.name) || "?"}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className={cn("block truncate text-[13px] leading-tight", selected && "font-medium text-primary")}>{person.name}</span>
                    {roles.length > 0 && (
                      <span className="block truncate text-[11px] leading-tight text-muted-foreground">{roles.join(" · ")}</span>
                    )}
                  </span>
                  <span
                    className="flex items-center gap-1.5"
                    title={t("community.actionsTitle", undefined, { count: actionCount, days: rangeDays })}
                  >
                    <span className="h-1 w-10 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <span className="block h-full bg-primary" style={{ width: `${(actionCount / maxCount) * 100}%` }} />
                    </span>
                    <span className={cn("w-5 text-right font-mono text-[11px] tabular-nums", actionCount ? "text-foreground" : "text-muted-foreground")}>
                      {actionCount || "–"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

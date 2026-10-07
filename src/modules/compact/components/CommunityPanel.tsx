import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useT } from "@/hooks/useT";
import { initiales } from "@/lib/initiales";
import { getBaseUrl } from "@/lib/constant/common";
import { cn } from "@/lib/utils";
import { mediaUrl } from "../lib/compactActions";
import type { CompactDashboardData } from "../types";
import { CountChip, Panel } from "./Panel";

interface CommunityPanelProps {
  community: CompactDashboardData["community"];
  rangeDays: number;
  selectedPersonId: string | null;
  onSelectPerson: (id: string) => void;
}

/**
 * Groupes (rôles) et personnes. Par défaut : les personnes actives sur la
 * période, comme le legacy ; le second compteur bascule sur tous les membres.
 * Cliquer un groupe restreint les avatars à ses membres.
 */
export function CommunityPanel({ community, rangeDays, selectedPersonId, onSelectPerson }: CommunityPanelProps) {
  const t = useT("modules/compact");
  const [showAll, setShowAll] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const baseUrl = getBaseUrl();

  const people = useMemo(() => {
    const source = showAll || role ? community.members : community.activeUsers;
    if (!role) return source;
    const ids = new Set(community.roles.find((r) => r.name === role)?.memberIds ?? []);
    return source.filter((p) => ids.has(p.id));
  }, [community, showAll, role]);

  return (
    <Panel
      title={t("community.title")}
      icon={<Users className="size-4" />}
      tools={
        <>
          <CountChip active={!showAll} onClick={() => setShowAll(false)} title={t("community.active", undefined, { days: rangeDays })}>
            {community.activeUsers.length}
          </CountChip>
          <CountChip active={showAll} onClick={() => setShowAll(true)} title={t("community.all")}>
            {community.members.length}
          </CountChip>
        </>
      }
    >
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("community.groups")}</h3>
      {community.roles.length === 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">{t("community.noGroups")}</p>
      ) : (
        <ul className="mb-4 grid grid-cols-2 gap-2">
          {community.roles.map((r) => (
            <li key={r.name}>
              <button
                type="button"
                onClick={() => setRole((current) => (current === r.name ? null : r.name))}
                aria-pressed={role === r.name}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left text-sm transition-colors",
                  role === r.name ? "border-primary bg-primary/10" : "hover:bg-muted",
                )}
              >
                <span className="truncate">{r.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{r.count}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("community.people")}</h3>
      {people.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("community.noPeople")}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {people.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => onSelectPerson(person.id)}
                title={person.name}
                aria-label={person.name}
                aria-pressed={selectedPersonId === person.id}
                className={cn(
                  "rounded-full ring-offset-2 ring-offset-card transition-shadow",
                  selectedPersonId === person.id ? "ring-2 ring-primary" : "hover:ring-2 hover:ring-muted-foreground/40",
                )}
              >
                <Avatar className="size-9">
                  <AvatarImage src={mediaUrl(person.image, baseUrl)} alt="" />
                  <AvatarFallback className="text-xs">{initiales(person.name)}</AvatarFallback>
                </Avatar>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

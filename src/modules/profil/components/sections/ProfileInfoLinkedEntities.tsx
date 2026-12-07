import { useMemo } from "react";
import { DynamicIcon, type IconName } from "lucide-react/dynamic";
import NavLink from "@/components/layout/NavLink";
import { useT } from "@/hooks/useT";
import { useProfileEntity } from "../../hooks/useProfileEntity";
import { useLinkedEntitiesQuery } from "../../hooks/useLinkedEntitiesQuery";
import {
  DEFAULT_LINK_FIELD,
  buildLinkedEntityFilter,
  isLinkedEntityQueryEnabled,
  linkedEntityRows,
  parentIdsOf,
} from "../../lib/linkedEntities";
import type { ProfileInfoLinkedEntity } from "../../schema";

/**
 * Lignes « libellé : fiches liées » de la carte Informations (`profile-info.linkedEntities`, opt-in).
 * Logique (filtre, activation, lignes) : `lib/linkedEntities.ts`.
 */
function LinkedRow({ conf }: { conf: ProfileInfoLinkedEntity }) {
  const { entity } = useProfileEntity();
  const t = useT("modules/profil");
  const entityId = String(entity?.id ?? "");
  const parent = (entity?.serverData as Record<string, unknown> | undefined)?.parent;
  const parentIds = useMemo(() => parentIdsOf(parent), [parent]);
  const filters = useMemo(() => buildLinkedEntityFilter(entityId, conf), [entityId, conf]);

  const { items, isLoading } = useLinkedEntitiesQuery({
    filters,
    searchType: conf.searchType ?? "organizations",
    // Le filtre entier discrimine le cache : deux lignes d'une même fiche (porteur / lieu de santé)
    // partagent `searchType` et l'id, seuls `linkField`/`tags` les distinguent.
    cacheKey: [entityId, conf.linkField ?? DEFAULT_LINK_FIELD, ...(conf.tags ?? [])],
    enabled: isLinkedEntityQueryEnabled(entityId, conf, parentIds),
  });

  const rows = useMemo(
    () => linkedEntityRows(items, { onlyParent: conf.onlyParent, parentIds }),
    [items, conf.onlyParent, parentIds],
  );

  if (isLoading || rows.length === 0) return null;

  return (
    <div className="flex items-start gap-3 p-2 hover:bg-muted rounded-lg transition-colors">
      <DynamicIcon name={(conf.icon ?? "building-2") as IconName} className="w-5 h-5 text-primary mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-medium text-foreground text-sm">{t(conf.label)}</p>
        {rows.map((r) =>
          r.slug ? (
            // Slug lu sur la fiche liée : route interne, pas une valeur de config (cf. §20 des
            // bonnes pratiques) — NavLink reste le composant de lien commun du site.
            <NavLink key={r.id} to={`/profil/${r.slug}`} className="block text-sm text-primary hover:underline mt-1 break-words">
              {r.name}
            </NavLink>
          ) : (
            <div key={r.id} className="text-sm text-foreground mt-1 break-words">{r.name}</div>
          ),
        )}
      </div>
    </div>
  );
}

export default function ProfileInfoLinkedEntities({ entries }: { entries?: ProfileInfoLinkedEntity[] }) {
  if (!entries?.length) return null;
  return (
    <>
      {entries.map((conf, i) => (
        <LinkedRow key={`${conf.linkField ?? DEFAULT_LINK_FIELD}:${i}`} conf={conf} />
      ))}
    </>
  );
}

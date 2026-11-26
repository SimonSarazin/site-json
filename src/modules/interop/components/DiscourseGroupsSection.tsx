import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { ProseContent } from "@/components/shared/ProseContent";
import { useLocalization } from "@/hooks/useLocalization";
import { useLoadNamespace } from "@/hooks/useLoadNamespace";
import { useT } from "@/hooks/useT";
import "@/modules/interop/i18n";
import type { DiscourseGroupsSectionProps } from "../schema";

const groupSchema = z.object({
  id: z.number(),
  name: z.string().min(1),
  full_name: z.string().nullable(),
  bio_excerpt: z.string().nullable(),
  user_count: z.number(),
  public_admission: z.boolean(),
  allow_membership_requests: z.boolean(),
});

type Group = z.infer<typeof groupSchema>;

function membership(group: Group) {
  return group.public_admission ? "open" : group.allow_membership_requests ? "request" : "closed";
}

function groupType(name: string) {
  if (/^(?:\d+-)?GT[-_]/i.test(name)) return "working";
  if (/^Commission[-_]/i.test(name)) return "commission";
  if (/^\d+-CAE[-_]/i.test(name)) return "cae";
  if (/^(?:\d+-R[-_]|Reseau[-_])/i.test(name)) return "network";
  if (/^Collectif[-_]/i.test(name)) return "collective";
  if (/^GE[-_]/i.test(name)) return "exchange";
  if (/^\d+-(?:G|Groupe)[-_]/i.test(name)) return "group";
  return "other";
}

const groupTypes = ["working", "commission", "cae", "network", "collective", "exchange", "group", "other"] as const;
const membershipTypes = ["open", "request", "closed"] as const;

async function fetchGroups() {
  const response = await fetch("/api/discourse/groups");
  if (!response.ok) throw new Error(`Discourse groups: HTTP ${response.status}`);
  return z.object({ groups: z.array(groupSchema) }).parse(await response.json()).groups;
}

export default function DiscourseGroupsSection({ id, props }: { id?: string; props: DiscourseGroupsSectionProps }) {
  useLoadNamespace("modules/interop");
  const t = useT("modules/interop");
  const { t: localize } = useLocalization();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [admission, setAdmission] = useState("");
  const [minMembers, setMinMembers] = useState("");
  const query = useQuery({ queryKey: ["discourse-groups"], queryFn: fetchGroups, staleTime: 60_000 });
  const minValid = minMembers === "" || (Number.isInteger(Number(minMembers)) && Number(minMembers) >= 0);
  const filtered = query.data?.filter((group) => (
    minValid &&
    `${group.name} ${group.full_name ?? ""} ${group.bio_excerpt ?? ""}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) &&
    (!type || groupType(group.name) === type) &&
    (!admission || membership(group) === admission) &&
    (minMembers === "" || group.user_count >= Number(minMembers))
  )) ?? [];

  return (
    <section id={id} className="container mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold">{localize(props.title)}</h1>
      {props.description && <p className="mt-3 text-muted-foreground">{localize(props.description)}</p>}
      <p className="mt-3 text-sm text-muted-foreground">{t("groups.joinInfo")}</p>
      <a className="mt-3 inline-block text-primary underline" href="https://agora.les-cae.coop/g" target="_blank" rel="noopener noreferrer">{t("groups.forum")} ↗</a>
      {query.isError ? (
        <div role="alert" className="mt-8 space-y-3">
          <p>{t("groups.error")}</p>
          <Button onClick={() => void query.refetch()}>{t("groups.retry")}</Button>
        </div>
      ) : query.isPending ? (
        <p role="status" className="mt-8">{t("groups.loading")}</p>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1">
              <span>{t("groups.search")}</span>
              <input className="rounded-md border bg-background px-3 py-2" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <label className="flex flex-col gap-1">
              <span>{t("groups.type")}</span>
              <select className="rounded-md border bg-background px-3 py-2" value={type} onChange={(event) => setType(event.target.value)}>
                <option value="">{t("groups.allTypes")}</option>
                {groupTypes.map((value) => <option key={value} value={value}>{t(`groups.types.${value}`)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span>{t("groups.admission")}</span>
              <select className="rounded-md border bg-background px-3 py-2" value={admission} onChange={(event) => setAdmission(event.target.value)}>
                <option value="">{t("groups.allAdmissions")}</option>
                {membershipTypes.map((value) => <option key={value} value={value}>{t(`groups.admissions.${value}`)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span>{t("groups.minMembers")}</span>
              <input type="number" min="0" step="1" className="rounded-md border bg-background px-3 py-2" value={minMembers} onChange={(event) => setMinMembers(event.target.value)} aria-invalid={!minValid} aria-describedby={!minValid ? "groups-min-members-error" : undefined} />
            </label>
            <Button variant="outline" onClick={() => { setSearch(""); setType(""); setAdmission(""); setMinMembers(""); }}>{t("groups.reset")}</Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{t("groups.typeInfo")}</p>
          {!minValid ? <p id="groups-min-members-error" role="alert" className="mt-3 text-destructive">{t("groups.invalidMinMembers")}</p> : (
            <p className="my-6 text-muted-foreground" aria-live="polite">{t("groups.count", undefined, { count: filtered.length })}</p>
          )}
          {minValid && filtered.length === 0 ? <p>{t("groups.empty")}</p> : minValid && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((group) => (
                <article key={group.id} className="flex flex-col rounded-lg border bg-card p-6">
                  <h2 className="text-xl font-semibold">{group.full_name || group.name}</h2>
                  {group.bio_excerpt && <ProseContent text={group.bio_excerpt} className="mt-2 text-sm text-muted-foreground" />}
                  <p className="mt-4 text-sm text-muted-foreground">{t("groups.members", undefined, { count: group.user_count })}</p>
                  <a className="mt-4 text-primary underline" href={`https://agora.les-cae.coop/g/${encodeURIComponent(group.name)}`} target="_blank" rel="noopener noreferrer">
                    {t(membership(group) === "open" ? "groups.join" : membership(group) === "request" ? "groups.request" : "groups.view")} ↗
                  </a>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

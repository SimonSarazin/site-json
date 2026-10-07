import { useState } from "react";
import { Link } from "react-router";
import { AlertCircle, LogIn } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { useCompactActions, useCompactDashboard } from "../hooks/useCompactDashboard";
import { useCompactHeader } from "../hooks/useCompactHeader";
import type { CompactDashboardSectionProps } from "../schema";
import type { CompactActionFilter, CompactFocus } from "../types";
import { ActionsPanel } from "./ActionsPanel";
import { CommunityPanel } from "./CommunityPanel";
import { DashboardHeader } from "./DashboardHeader";
import { ProjectsPanel } from "./ProjectsPanel";

const ALL: CompactFocus = { kind: "all" };

/**
 * Tableau de bord compact : Communauté | Projets | Actions.
 * Sélectionner un projet ou une personne restreint les actions (requête
 * dédiée) ; re-cliquer la même sélection, ou la croix, revient à toutes les
 * actions de la période.
 */
export function CompactDashboard({ props }: { props: CompactDashboardSectionProps }) {
  const t = useT("modules/compact");
  const { me, loading: sessionLoading } = useCocolight();
  const dashboard = useCompactDashboard();
  const [focus, setFocus] = useState<CompactFocus>(ALL);
  const [filter, setFilter] = useState<CompactActionFilter>(props.defaultActionFilter ?? "todo");
  const rangeDays = dashboard.data?.rangeDays ?? 90;
  const focused = useCompactActions(focus, rangeDays);
  const header = useCompactHeader(focus.kind === "project" ? focus.id : null);

  if (!sessionLoading && !me) {
    return (
      <div className="mx-auto max-w-md rounded-lg border bg-card p-8 text-center">
        <LogIn className="mx-auto mb-3 size-8 text-primary" />
        <h2 className="text-lg font-semibold">{t("login.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("login.text")}</p>
        <Button asChild className="mt-4">
          <Link to="/login">{t("login.button")}</Link>
        </Button>
      </div>
    );
  }

  if (dashboard.error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" />
        <AlertTitle>{t("error.title")}</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-3">
          {dashboard.error.message}
          <Button size="sm" variant="outline" onClick={() => void dashboard.refetch()}>
            {t("error.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (!dashboard.data) {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-96 w-full" />
        ))}
      </div>
    );
  }

  const data = dashboard.data;
  const toggle = (next: CompactFocus) =>
    setFocus((current) => (current.kind === next.kind && "id" in current && "id" in next && current.id === next.id ? ALL : next));

  let focusLabel: string | null = null;
  if (focus.kind === "project") {
    focusLabel = data.projects.find((p) => p.id === focus.id)?.name ?? "";
  } else if (focus.kind === "person") {
    const person = [...data.community.activeUsers, ...data.community.members].find((p) => p.id === focus.id);
    focusLabel = person?.name ?? "";
  }

  return (
    <div className="space-y-4">
      <DashboardHeader
        credits={data.me.credits}
        header={header}
        rootLabel={props.title ? t(props.title) : data.context.name}
        focusLabel={focusLabel}
        onClearFocus={() => setFocus(ALL)}
      />
      <div className="grid gap-4 lg:grid-cols-3 lg:[&>*]:max-h-[70vh]">
        <CommunityPanel
          community={data.community}
          rangeDays={data.rangeDays}
          selectedPersonId={focus.kind === "person" ? focus.id : null}
          onSelectPerson={(id) => toggle({ kind: "person", id })}
        />
        <ProjectsPanel
          data={data}
          selectedProjectId={focus.kind === "project" ? focus.id : null}
          onSelectProject={(id) => toggle({ kind: "project", id })}
        />
        <ActionsPanel
          actions={focus.kind === "all" ? data.actions : (focused.data ?? [])}
          loading={focus.kind !== "all" && focused.isPending}
          filter={filter}
          onFilterChange={setFilter}
        />
      </div>
    </div>
  );
}

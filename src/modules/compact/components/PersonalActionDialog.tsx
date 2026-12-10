/**
 * Fiche d'une action personnelle : son nom, son temps passé, « Terminer ». La fiche d'action
 * de cagnotte ne la charge pas (tout y passe par le projet parent) : celle-ci la lit et l'écrit
 * par `me`, et la termine dans le contexte personnel, par les mêmes routes que MyTime.
 *
 * Même habit que la fiche d'une action de projet : ses en-tête, sections, champs et pied
 * (cagnotte `actionFields`), posée à droite du calendrier qui l'ouvre de la même façon.
 */
import { useForm, useWatch } from "react-hook-form";
import { Check, CircleCheck, ListChecks, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useEditAction, type HostCompleteAction } from "@/modules/cagnotte/actions/mutations";
import { EditorStatusDialog } from "@/modules/cagnotte/components/editors/EditorStatusDialog";
import { ActionDialogHeader } from "@/modules/cagnotte/components/sections/parts/actionFields/ActionDialogHeader";
import { ActionFormAlerts, ActionTitleField } from "@/modules/cagnotte/components/sections/parts/actionFields/ActionFormSections";
import { ActionSection } from "@/modules/cagnotte/components/sections/parts/actionFields/ActionSection";
import { ActionTimeSpentFields } from "@/modules/cagnotte/components/sections/parts/actionFields/ActionTimeSpentFields";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import { useActionEntity } from "@/modules/cagnotte/hooks/useActionEntity";
import { COMPACT_QUERY_KEYS } from "../constants/queryKeys";
import { personalActionUpdates, toPersonalAction, type PersonalActionView } from "../lib/personalAction";

const ID = "personal-action";

interface PersonalActionDialogProps {
  /** Action ouverte (montée seulement le temps de son ouverture). */
  actionId: string;
  onClose: () => void;
  /** Clôture compact dans le contexte personnel (cf. `writeContext`). */
  completeAction: HostCompleteAction;
  /** Posée à côté d'une autre fenêtre (cf. lib/dockedDialogs) : en-tête sobre, comme la fiche de projet. */
  docked?: boolean;
  /** Position à côté de la fenêtre qui l'ouvre. */
  className?: string;
}

export function PersonalActionDialog({ actionId, onClose, completeAction, docked = false, className }: PersonalActionDialogProps) {
  const t = useT("modules/compact");
  const tc = useT("modules/cagnotte");
  const { me } = useCocolight();
  const query = useActionEntity(me ?? null, actionId);
  const title = String(tc("ActionsSection.editActionDialog.title"));

  if (query.isLoading) return <EditorStatusDialog title={title} onClose={onClose} className={className} />;
  if (!query.data) return <EditorStatusDialog title={title} message={t("personal.notFound")} onClose={onClose} className={className} />;
  return (
    <PersonalActionForm
      // Remonté à chaque action : le formulaire part de ce qu'elle porte.
      key={actionId}
      actionId={actionId}
      view={toPersonalAction(query.data)}
      completeAction={completeAction}
      onClose={onClose}
      docked={docked}
      className={className}
    />
  );
}

function PersonalActionForm({
  actionId,
  view,
  completeAction,
  onClose,
  docked,
  className,
}: {
  actionId: string;
  view: PersonalActionView;
  completeAction: HostCompleteAction;
  onClose: () => void;
  docked: boolean;
  className?: string;
}) {
  const t = useT("modules/compact");
  const tc = useT("modules/cagnotte");
  const { api, me } = useCocolight();
  const form = useForm<{ name: string; timeSpent: number }>({ defaultValues: { name: view.name, timeSpent: view.minutes } });
  const [name, minutes] = useWatch({ control: form.control, name: ["name", "timeSpent"] });
  const edit = useEditAction({
    api,
    projectId: me?.id ?? "",
    project: me ?? null,
    extraInvalidate: [COMPACT_QUERY_KEYS.ALL_PREFIX(), CAGNOTTE_QUERY_KEYS.ACTION_ENTITY_PREFIX(actionId)],
    statusSource: "compact",
  });
  const updates = personalActionUpdates(view, { name, minutes: Number.isFinite(minutes) ? minutes : 0 });
  const dirty = Object.keys(updates).length > 0;
  const toastName = name.trim() || view.name;

  const save = form.handleSubmit(() => {
    if (!dirty) return;
    edit.mutate({ actionId, name: toastName, updates }, { onSuccess: onClose });
  });
  // Les changements en cours s'enregistrent d'abord : la clôture vérifie le temps déclaré.
  const finish = () =>
    edit.mutate({ actionId, name: toastName, updates: { ...updates, status: "done" }, complete: completeAction }, { onSuccess: onClose });

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        className={cn(
          docked
            ? "flex flex-col gap-0 overflow-hidden border bg-background p-0 sm:max-w-2xl"
            : "flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden border bg-card p-0 sm:max-h-[min(calc(100dvh-2rem),max(calc(100dvh-5rem),30rem))] sm:max-w-2xl",
          className,
        )}
        // Pas de description : le formulaire se lit par ses champs (comme la fiche de projet).
        aria-describedby={undefined}
      >
        <ActionDialogHeader plain={docked} title={view.name || String(tc("ActionsSection.editActionDialog.title"))} overline={t("personal.overline")}>
          <p className="text-sm text-muted-foreground">{t("personal.description")}</p>
        </ActionDialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <form id={`${ID}-form`} onSubmit={save} className="space-y-4">
            <ActionTitleField idPrefix={ID} registration={form.register("name")} disabled={edit.isPending} />
            <ActionSection id={`${ID}-progress`} icon={ListChecks} title={String(tc("ActionFields.sections.progress"))}>
              <ActionTimeSpentFields
                id={`${ID}-time-spent`}
                minutesProps={view.fromTasks ? { value: view.minutes } : form.register("timeSpent", { valueAsNumber: true, min: 0 })}
                fromSubtasks={view.fromTasks}
                // Une action personnelle n'a que soi : rien à partager.
                sharing="split"
                onSharingChange={() => {}}
                showSharing={false}
                disabled={edit.isPending}
              />
            </ActionSection>
          </form>
          <ActionFormAlerts pending={edit.isPending ? String(tc("ActionsSection.editActionDialog.updatingState")) : undefined} />
        </div>

        <DialogFooter
          className={cn("flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6", !docked && "border-primary/25 bg-accent/40 sm:py-4")}
        >
          {view.done ? (
            <span className="mr-auto flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <CircleCheck className="h-4 w-4" aria-hidden />
              {t("personal.done")}
            </span>
          ) : (
            <Button type="button" variant="outline" onClick={finish} disabled={edit.isPending} className="mr-auto">
              <CircleCheck className="h-4 w-4" aria-hidden />
              {t("personal.complete")}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose} disabled={edit.isPending}>
            {String(tc("ActionsSection.editActionDialog.cancel"))}
          </Button>
          <Button type="submit" form={`${ID}-form`} disabled={!dirty || edit.isPending}>
            {edit.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {String(tc(edit.isPending ? "ActionsSection.editActionDialog.submitting" : "ActionsSection.editActionDialog.submit"))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useT } from "@/hooks/useT";
import { useLoadNamespace } from "@/hooks/useLoadNamespace";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ActionEditorDialog } from "@/modules/cagnotte/components/editors";
import { useActionClosingGuard, useActionEditorFields } from "@/modules/cagnotte/hooks/useActionEditorFields";
import { resolveAacActionEntityId } from "@/modules/aac/lib/objectiveHelpers";
import type { CommunObjectivesController } from "./CommunMilestoneDialogs";

/**
 * Dialogues d'action de la fiche (suppression, modale d'action), montés une fois par la page comme
 * `CommunMilestoneDialogs` ; champs de la modale : `cagnotteModuleConfig.actionFields`.
 */
export function CommunActionDialogs({ ctrl }: { ctrl: CommunObjectivesController }) {
    useLoadNamespace("modules/aac");
    const t = useT("modules/aac");
    const features = useActionEditorFields();
    const closingGuard = useActionClosingGuard();

    if (!ctrl.canManageActions) return null;

    const editingActionId =
        ctrl.isEditActionOpen && ctrl.selectedAction ? resolveAacActionEntityId(ctrl.selectedAction) : "";
    const refreshEnvelope = () => {
        void ctrl.refetchFundingEnvelope();
    };

    return (
        <>
            <ConfirmDialog
                open={!!ctrl.pendingDeleteAction}
                onOpenChange={(open) => {
                    if (!open) ctrl.cancelDeleteAction();
                }}
                title={String(t("detail.objectives.deleteActionConfirm.title"))}
                description={
                    ctrl.pendingDeleteAction
                        ? String(t("detail.objectives.deleteActionConfirm.description", undefined, { name: ctrl.pendingDeleteAction.action.name }))
                        : ""
                }
                confirmLabel={String(t("detail.objectives.deleteActionConfirm.confirm"))}
                cancelLabel={String(t("detail.objectives.deleteActionConfirm.cancel"))}
                isDestructive
                isPending={
                    !!ctrl.pendingDeleteAction &&
                    ctrl.loadingIds.deletingActionId === ctrl.pendingDeleteAction.action.id
                }
                onConfirm={ctrl.confirmDeleteAction}
            />
            <ActionEditorDialog
                open={ctrl.isCreateActionOpen || !!editingActionId}
                onOpenChange={(open) => {
                    if (open) return;
                    ctrl.setIsCreateActionOpen(false);
                    ctrl.setIsEditActionOpen(false);
                }}
                projectId={ctrl.actionCtx.projectId}
                actionId={editingActionId || null}
                defaultMilestoneId={ctrl.selectedMilestoneId}
                features={features}
                closingGuard={closingGuard}
                onCreated={refreshEnvelope}
                onDeleted={refreshEnvelope}
            />
        </>
    );
}

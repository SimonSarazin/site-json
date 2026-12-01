/**
 * Candidatures d'une action, contenu de la section « Candidatures » : qui la porte, puis
 * « Candidater » / « Se retirer » pour l'utilisateur connecté, enregistrés aussitôt. L'auteur ou
 * un admin (`canRemoveOthers`) retire aussi les autres contributeurs, d'un clic sur leur ×. Le
 * compte, le maximum et le badge vivent dans l'en-tête de la section ; le backend fait respecter
 * le maximum et le minimum.
 */
import { Loader2, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/useT";
import {
  useCandidateAction,
  useLeaveAction,
  useRemoveActionContributor,
  type ActionMutationContext,
} from "@/modules/cagnotte/actions/mutations";
import type { CandidatureState } from "@/modules/cagnotte/lib/actionCandidatures";
import { initials } from "@/modules/cagnotte/utils/format";

/** Noms et avatars connus de l'hôte, par id d'utilisateur. */
export type CandidatePeople = Readonly<Record<string, { name: string; image?: string | null }>>;

const BADGE_VARIANTS = { open: "default", full: "outline", closed: "secondary" } as const;

/** Ouvert, Complet ou Fermé. */
export function CandidatureBadge({ state }: { state: CandidatureState }) {
  const t = useT("modules/cagnotte");
  return <Badge variant={BADGE_VARIANTS[state]}>{String(t(`ActionFields.candidatures.${state}`))}</Badge>;
}

interface ActionCandidaturesBlockProps {
  actionCtx: ActionMutationContext;
  actionId: string;
  credits: number;
  contributors: ReadonlyArray<{ id: string; name?: string }>;
  people?: CandidatePeople;
  canCandidate: boolean;
  canLeave: boolean;
  /** Retirer les AUTRES contributeurs (auteur ou admin) ; soi-même, c'est « Se retirer ». */
  canRemoveOthers?: boolean;
  currentUserId?: string;
  /** Contributeur retiré par l'auteur ou un admin. */
  onRemoved?: (userId: string) => void;
  /** Candidature, retrait ou désistement enregistré : l'action a changé hors du formulaire. */
  onChanged?: () => void;
}

export function ActionCandidaturesBlock({
  actionCtx,
  actionId,
  credits,
  contributors,
  people,
  canCandidate,
  canLeave,
  canRemoveOthers = false,
  currentUserId,
  onRemoved,
  onChanged,
}: ActionCandidaturesBlockProps) {
  const t = useT("modules/cagnotte");
  const candidate = useCandidateAction(actionCtx);
  const leave = useLeaveAction(actionCtx);
  const remove = useRemoveActionContributor(actionCtx);
  const pending = candidate.isPending || leave.isPending || remove.isPending;

  return (
    <div className="space-y-3">
      {contributors.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={String(t("ActionFields.candidatures.listLabel"))}>
          {contributors.map((contributor) => {
            const person = people?.[contributor.id];
            const name = person?.name || contributor.name || String(t("ActionFields.candidatures.unknown"));
            const removable = canRemoveOthers && contributor.id !== currentUserId;
            return (
              <li
                key={contributor.id}
                className={`inline-flex max-w-full items-center gap-2 rounded-full border bg-card py-1 pl-1 text-sm ${removable ? "pr-1" : "pr-3"}`}
              >
                <Avatar className="h-6 w-6">
                  {person?.image ? <AvatarImage src={person.image} alt="" /> : null}
                  <AvatarFallback className="bg-primary/15 text-[10px] font-semibold">{initials(name)}</AvatarFallback>
                </Avatar>
                <span className="truncate">{name}</span>
                {removable ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label={String(t("ActionFields.candidatures.remove", undefined, { name }))}
                    title={String(t("ActionFields.candidatures.remove", undefined, { name }))}
                    disabled={pending}
                    onClick={() =>
                      remove.mutate(
                        { actionId, userId: contributor.id },
                        {
                          onSuccess: () => {
                            onRemoved?.(contributor.id);
                            onChanged?.();
                          },
                        },
                      )
                    }
                  >
                    {remove.isPending && remove.variables?.userId === contributor.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <X className="h-3.5 w-3.5" />
                    )}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">{String(t("ActionFields.candidatures.empty"))}</p>
      )}

      {canLeave ? (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => leave.mutate({ actionId }, { onSuccess: () => onChanged?.() })}
          disabled={pending}
        >
          {leave.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {String(t("ActionFields.candidatures.leave"))}
        </Button>
      ) : canCandidate ? (
        <Button type="button" className="w-full" onClick={() => candidate.mutate({ actionId }, { onSuccess: () => onChanged?.() })} disabled={pending}>
          {candidate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {credits > 0
            ? String(t("ActionFields.candidatures.applyCredits", undefined, { credits: String(credits) }))
            : String(t("ActionFields.candidatures.apply"))}
        </Button>
      ) : null}
    </div>
  );
}

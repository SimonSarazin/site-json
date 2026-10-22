/**
 * Candidatures d'une action, contenu de la section « Candidatures » : qui la porte, puis
 * « Candidater » / « Se retirer » pour l'utilisateur connecté, enregistrés aussitôt. Le compte,
 * le maximum et le badge vivent dans l'en-tête de la section ; le backend fait respecter le
 * maximum.
 */
import { Loader2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/useT";
import {
  useCandidateAction,
  useLeaveAction,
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
}

export function ActionCandidaturesBlock({
  actionCtx,
  actionId,
  credits,
  contributors,
  people,
  canCandidate,
  canLeave,
}: ActionCandidaturesBlockProps) {
  const t = useT("modules/cagnotte");
  const candidate = useCandidateAction(actionCtx);
  const leave = useLeaveAction(actionCtx);
  const pending = candidate.isPending || leave.isPending;

  return (
    <div className="space-y-3">
      {contributors.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={String(t("ActionFields.candidatures.listLabel"))}>
          {contributors.map((contributor) => {
            const person = people?.[contributor.id];
            const name = person?.name || contributor.name || String(t("ActionFields.candidatures.unknown"));
            return (
              <li
                key={contributor.id}
                className="inline-flex max-w-full items-center gap-2 rounded-full border bg-card py-1 pl-1 pr-3 text-sm"
              >
                <Avatar className="h-6 w-6">
                  {person?.image ? <AvatarImage src={person.image} alt="" /> : null}
                  <AvatarFallback className="bg-primary/15 text-[10px] font-semibold">{initials(name)}</AvatarFallback>
                </Avatar>
                <span className="truncate">{name}</span>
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
          onClick={() => leave.mutate({ actionId })}
          disabled={pending}
        >
          {leave.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {String(t("ActionFields.candidatures.leave"))}
        </Button>
      ) : canCandidate ? (
        <Button type="button" className="w-full" onClick={() => candidate.mutate({ actionId })} disabled={pending}>
          {candidate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {credits > 0
            ? String(t("ActionFields.candidatures.applyCredits", undefined, { credits: String(credits) }))
            : String(t("ActionFields.candidatures.apply"))}
        </Button>
      ) : null}
    </div>
  );
}

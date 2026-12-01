import { Skeleton } from "@/components/ui/skeleton";
import { useLoadNamespace } from "@/hooks/useLoadNamespace";
import { useT } from "@/hooks/useT";
import i18n from "@/i18n";
import { useShowSection } from "../../hooks/useCommunSectionNav";
import type { CommunImpactItem } from "../../lib/communImpact";

export interface CommunImpactListProps {
    items: CommunImpactItem[];
    isLoading: boolean;
}

/** Les indicateurs d'impact d'un commun ; un nombre mène à la liste qui le justifie quand la fiche en a une. */
export function CommunImpactList({ items, isLoading }: CommunImpactListProps) {
    useLoadNamespace("modules/aac");
    const t = useT("modules/aac");
    const showSection = useShowSection();

    if (isLoading) {
        return (
            <div className="mt-3 space-y-3" aria-busy="true">
                {[0, 1, 2].map((index) => (
                    <div key={index} className="space-y-1.5">
                        <Skeleton className="h-3 w-32" />
                        <Skeleton className="h-6 w-12" />
                    </div>
                ))}
            </div>
        );
    }

    if (items.length === 0) {
        return <p className="mt-3 text-sm text-muted-foreground">{String(t("editorial.detail.impactIndicators.empty"))}</p>;
    }

    return (
        <dl className="mt-3 space-y-3">
            {items.map(({ id, value, sectionId }) => {
                const label = String(t(`editorial.detail.impactIndicators.${id}`));
                const formatted = value.toLocaleString(i18n.language);
                return (
                    <div key={id}>
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="font-display text-xl tabular-nums">
                            {sectionId ? (
                                <button
                                    type="button"
                                    aria-label={`${label} : ${formatted}`}
                                    onClick={() => showSection(sectionId)}
                                    className="cursor-pointer underline-offset-4 hover:underline"
                                >
                                    {formatted}
                                </button>
                            ) : (
                                formatted
                            )}
                        </dd>
                    </div>
                );
            })}
        </dl>
    );
}

import type { ReactNode } from "react";
import type { Project } from "@communecter/cocolight-api-client";
import { useIsMounted } from "@/hooks/useIsMounted";
import type { CagnotteFundableItem } from "@/modules/cagnotte/types";
import { MilestoneSpanStrip } from "@/modules/cagnotte/planning/components/MilestoneSpanStrip";
import { buildMilestoneTimeline } from "@/modules/aac/lib/communPlanning";
import { isClosedMilestone } from "@/modules/aac/lib/objectiveHelpers";

/**
 * La frise de période d'un jalon de la liste, ou `undefined` : jalon sans ses deux dates, ou
 * `enabled` faux. Rendue côté client seulement : les jours civils dépendent du fuseau.
 */
export function useCommunMilestoneSpans(
  items: CagnotteFundableItem[],
  project: Project | null | undefined,
  enabled: boolean,
): (item: CagnotteFundableItem, className?: string) => ReactNode | undefined {
  const isClient = useIsMounted();
  const timeline = enabled && isClient ? buildMilestoneTimeline(items, project) : null;

  return (item, className) => {
    const span = timeline?.spans.get(item.itemId);
    const closed = isClosedMilestone(item);
    const range = closed ? timeline?.closedRange : timeline?.openRange;
    return span && range ? <MilestoneSpanStrip span={span} range={range} closed={closed} className={className} /> : undefined;
  };
}

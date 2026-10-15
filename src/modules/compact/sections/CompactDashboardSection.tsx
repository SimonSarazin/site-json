// Side-effect : enregistre le bundle i18n FR/EN dès que la section lazy est chargée.
import "../i18n/i18n";
import type { CSSProperties } from "react";
import { headerStickyOffsetPx } from "@/components/layout/header/headerOffset";
import { usePage } from "@/hooks/usePage";
import { useSite } from "@/hooks/useSite";
import { cn } from "@/lib/utils";
import type { CompactDashboardSectionProps } from "../schema";
import { CompactDashboard } from "../components/CompactDashboard";

interface CompactDashboardSectionWrapperProps {
  id?: string;
  props: CompactDashboardSectionProps;
}

/**
 * Wrapper de la section `compactDashboard` : une application d'un seul écran.
 * À partir de `xl`, la section prend exactement la hauteur du viewport sous
 * l'en-tête collant du site (hauteur dérivée de la config, donc juste dès le
 * SSR) ; seuls les panneaux défilent. Pour une page sans défilement, poser
 * `hideFooter: true` sur la page. En dessous de `xl`, la grille s'empile et
 * la page défile, comme le legacy.
 */
export default function CompactDashboardSection({ id, props }: CompactDashboardSectionWrapperProps) {
  const { config } = useSite();
  const { page } = usePage();
  const headerPx = page.hideHeader ? 0 : headerStickyOffsetPx(config.header);

  return (
    <section
      id={id}
      style={{ "--compact-offset": `${headerPx}px` } as CSSProperties}
      className={cn(
        "flex flex-col bg-background px-3 py-3 xl:h-[calc(100dvh-var(--compact-offset))] xl:overflow-hidden",
        // Tailwind v4 laisse le curseur flèche sur les boutons : tout ce qui se
        // clique dans le tableau de bord prend la main.
        "[&_button:not(:disabled)]:cursor-pointer [&_select]:cursor-pointer [&_label:has(input)]:cursor-text",
        props?.className,
      )}
    >
      <CompactDashboard props={props ?? {}} />
    </section>
  );
}

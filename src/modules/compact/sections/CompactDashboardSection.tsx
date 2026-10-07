// Side-effect : enregistre le bundle i18n FR/EN dès que la section lazy est chargée.
import "../i18n/i18n";
import { cn } from "@/lib/utils";
import type { CompactDashboardSectionProps } from "../schema";
import { CompactDashboard } from "../components/CompactDashboard";

interface CompactDashboardSectionWrapperProps {
  id?: string;
  props: CompactDashboardSectionProps;
}

/** Wrapper de la section `compactDashboard` (largeur de contenu + tableau de bord). */
export default function CompactDashboardSection({ id, props }: CompactDashboardSectionWrapperProps) {
  return (
    <section id={id} className={cn("py-8", props?.className)}>
      <div className="container mx-auto px-4 sm:px-6">
        <CompactDashboard props={props ?? {}} />
      </div>
    </section>
  );
}

// Side-effect : enregistre le bundle i18n FR/EN dès que la section lazy est chargée.
import "../i18n/i18n";
// Toasts des mutations d'action de cagnotte (création, suppression, sous-actions).
import "@/modules/cagnotte/i18n";
import "../styles.css";
import type { CSSProperties } from "react";
import { headerStickyOffsetPx } from "@/components/layout/header/headerOffset";
import { usePage } from "@/hooks/usePage";
import { useSite } from "@/hooks/useSite";
import { cn } from "@/lib/utils";
import type { MyTimeSectionProps } from "../schema";
import { MyTimeApp } from "../components/MyTimeApp";

interface MyTimeSectionWrapperProps {
  id?: string;
  props: MyTimeSectionProps;
}

/**
 * Wrapper de la section `myTime` : une application mobile d'une colonne
 * (max-w-md), centrée sur grand écran, sous le thème de la maquette (scopé
 * à `.mytime`). Son en-tête colle sous celui du site ; sa barre de navigation
 * est fixée en bas de l'écran — poser `hideFooter: true` sur la page.
 */
export default function MyTimeSection({ id, props }: MyTimeSectionWrapperProps) {
  const { config } = useSite();
  const { page } = usePage();
  const headerPx = page.hideHeader ? 0 : headerStickyOffsetPx(config.header);

  return (
    <section
      id={id}
      // Seule conversion du module : les types React ne connaissent pas les propriétés CSS
      // personnalisées (`--…`), qui sont pourtant des valeurs de style valides.
      style={{ "--mytime-offset": `${headerPx}px` } as CSSProperties}
      className={cn("mytime min-h-[calc(100dvh-var(--mytime-offset))]", "[&_button:not(:disabled)]:cursor-pointer", props?.className)}
    >
      <MyTimeApp />
    </section>
  );
}

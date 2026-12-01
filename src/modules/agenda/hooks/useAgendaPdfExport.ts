import { useState } from "react";
import { toast } from "sonner";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { getSiteCostumContext } from "@/lib/siteCostum";
import { downloadBlob } from "@/lib/downloadBlob";
import { buildAgendaPdfExportParams } from "../lib/agendaPdfExportParams";

const COSTUM_TYPES = new Set(["organizations", "projects", "events", "citoyens"]);
type CostumType = "organizations" | "projects" | "events" | "citoyens";

/**
 * Édition PDF imprimable de l'agenda (`AGENDA_GET_PDF`, SDK ≥ 1.0.196) : scope le costum PORTEUR
 * entier (son id/type, pas un événement). Filtres optionnels (`fields`/`nestedFields`/`startDate`)
 * repris TELS QUELS des filtres ACTIFS de la page (facettes du `searchHeader` sœur —
 * territoires/publics/thèmes via `fields`, "Villes" (champ nested `address.addressLocality`) via
 * `nestedFields` ; et date du filtre `fromDate` de `Agenda.tsx`) — pas de sélection à part : exporter,
 * c'est imprimer ce qui est affiché. Réponse binaire (`ArrayBuffer`, cf. JSDoc de la méthode) :
 * empaquetée en `Blob` et téléchargée via `downloadBlob` (mécanique partagée avec `downloadCsv.ts` —
 * seul le `Blob` construit en amont diffère).
 */
export function useAgendaPdfExport() {
  const { api, contextId, contextType } = useCocolight();
  const t = useT("modules/agenda");
  const [isExporting, setIsExporting] = useState(false);

  const costum = getSiteCostumContext({ contextId, contextType });
  const type = costum?.costumType;
  // `useCocolight().contextType` est une chaîne non resserrée (réseau) — l'enum strict du SDK
  // (`AgendaGetPdfData.type`) doit être revérifié ici, pas seulement supposé.
  const canExport = !!api && !!costum?.costumId && typeof type === "string" && COSTUM_TYPES.has(type);

  /**
   * `fields` : un paramètre GET par champ actif (territoires, publics, thèmes…), valeurs jointes en
   * CSV — le backend (`GetPdfAction.php`) filtre tout paramètre GET non réservé en `$in` insensible à
   * la casse sur le champ top-level homonyme du document événement. `nestedFields` : champs NESTED
   * (ex. "Villes" → `address.addressLocality`) routés vers le paramètre `filter` dédié (cf.
   * `agendaPdfExportParams.ts`). `startDate` : borne BASSE (`$gte`) uniquement — le endpoint ne connaît
   * aucune borne de fin à ce jour (pas de modif backend tant qu'elle n'est pas demandée). `labels` :
   * libellé affichable de chaque champ (« Territoires », « Villes »…), repris dans le titre du PDF.
   */
  const exportPdf = async (filters?: {
    fields?: Record<string, string[]>;
    nestedFields?: Record<string, string[]>;
    startDate?: string;
    labels?: Record<string, string>;
  }) => {
    if (!api || !costum?.costumId || !type || !COSTUM_TYPES.has(type)) return;
    setIsExporting(true);
    try {
      const data = await api.endpointApi.agendaGetPdf({
        id: costum.costumId,
        type: type as CostumType,
        costum_slug: costum.costumSlug,
        ...buildAgendaPdfExportParams(filters),
      });
      downloadBlob(new Blob([data as ArrayBuffer], { type: "application/pdf" }), `agenda-${costum.costumSlug}.pdf`);
    } catch {
      toast.error(t("pdfExport.error"));
    } finally {
      setIsExporting(false);
    }
  };

  return { exportPdf, isExporting, canExport };
}

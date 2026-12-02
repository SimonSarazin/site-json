/**
 * Module compact — tableau de bord de pilotage (section `compactDashboard`),
 * portage du bloc CMS costum du même nom.
 * Side-effect : enregistre le bundle i18n FR/EN au chargement du module.
 */
import "./i18n/i18n";

export { CompactDashboardSectionSchema } from "./schema";
export type { CompactDashboardSection, CompactDashboardSectionProps } from "./schema";

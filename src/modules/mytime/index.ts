/**
 * Module MyTime — vue mobile du temps de l'utilisateur connecté (section
 * `myTime`), dérivée de compact dont elle reprend les endpoints.
 * Side-effect : enregistre le bundle i18n FR/EN au chargement du module.
 */
import "./i18n/i18n";

export { MyTimeSectionSchema } from "./schema";
export type { MyTimeSection, MyTimeSectionProps } from "./schema";

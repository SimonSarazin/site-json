import i18n from "@/i18n";
import fr from "./fr.json";
import en from "./en.json";

i18n.addResourceBundle("fr", "modules/compact", fr, true, true);
i18n.addResourceBundle("en", "modules/compact", en, true, true);

export const compactTranslations = { fr, en };
export default compactTranslations;

import i18n from "@/i18n";
import fr from "./fr.json";
import en from "./en.json";

i18n.addResourceBundle("fr", "modules/mytime", fr, true, true);
i18n.addResourceBundle("en", "modules/mytime", en, true, true);

export const mytimeTranslations = { fr, en };
export default mytimeTranslations;

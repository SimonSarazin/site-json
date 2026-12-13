/**
 * Un déploiement a-t-il une entité porteuse ? `getSlug()` renvoie `"default"`
 * (repli de `readEnv`) quand `VITE_SLUG` est absent : c'est le cas d'une app
 * sans organisation, comme MyTime déployé seul. Ce slug-là ne désigne aucune
 * entité — ni à résoudre, ni à estampiller comme costum.
 *
 * Module à part, sans dépendance : les tests qui simulent `constant/common`
 * n'ont pas à le connaître.
 */
export const isCarrierSlug = (slug: string | null | undefined): slug is string => !!slug && slug !== "default";

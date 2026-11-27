import { Helmet } from "@dr.pogodin/react-helmet";
import { useLocalization } from "@/hooks/useLocalization";
import { useSite } from "@/hooks/useSite";

export interface KanbanSeoProps {
  /** Titre PROPRE à la page, déjà traduit (« Kanbans », « Actions », « Rôles »). */
  title: string;
}

/**
 * SEO des pages du module (`/kanban`, `/kanban/actions` et ses vues, `/kanban/roles`). Calqué sur
 * `AuthSeo` / `AacSeo` (Helmet dédié au module) — sans lui, le `<head>` servi par le SSR gardait un
 * `<title>` VIDE (l'onglet affichait le titre de la page précédente) et rien n'interdisait l'indexation
 * d'une page privée qui répond 200 à un anonyme (« Connectez-vous pour ouvrir les kanbans »).
 *
 * Toujours `noindex, nofollow` : un kanban est réservé aux membres du porteur, et son adresse n'a
 * rien à faire dans un moteur. Titre « page — site », comme `AacSeo`.
 */
export function KanbanSeo({ title }: KanbanSeoProps) {
  const { config } = useSite();
  const { currentLocale, t } = useLocalization();
  const siteTitle = config.meta?.title ? String(t(config.meta.title)) : "";
  const pageTitle = siteTitle ? `${title} — ${siteTitle}` : title;

  return (
    <Helmet htmlAttributes={{ lang: currentLocale }}>
      <title>{pageTitle}</title>
      <meta name="robots" content="noindex, nofollow" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:locale" content={currentLocale} />
    </Helmet>
  );
}

export default KanbanSeo;

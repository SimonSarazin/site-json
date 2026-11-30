import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";
import { Outlet } from "react-router";
import { SiteTheme } from "@/components/layout/SiteTheme";
import { IntegrationsLoader } from "@/components/layout/IntegrationsLoader";
import type { SiteConfig } from "@/types/site";
import { I18nBridge } from "@/contexts/I18nBridge";
import { ErrorBoundary } from "@/components/layout/ErrorBoundary";
import { Suspense } from "react";
import { lazy } from "vite-preload";
import { CocolightProvider } from "@/contexts/CocolightProvider";
import { getBaseUrl, getCostumForceLive } from "@/lib/constant/common";
import { GoogleFontsLoader } from "@/components/layout/GoogleFontsLoader";
import { RealtimeBridge } from "@/components/layout/RealtimeBridge";
import { SiteProvider } from "@/contexts/SiteProvider";
import { useSite } from "@/hooks/useSite";
import { CommandPaletteProvider } from "@/modules/commandPalette/contexts/CommandPaletteProvider";
import { AuthModalProvider } from "@/modules/auth/context/AuthModalProvider";
import { useLegacyHashRedirect } from "@/hooks/useLegacyHashRedirect";

// Composants optionnels lazy-loadés : rendus seulement si configurés/activés.
// Évite d'inclure leur code (et leurs dépendances) dans le bundle initial.
const FloatingQRCode = lazy(() => import("@/components/layout/FloatingQRCode"));
const FloatingActionButton = lazy(() => import("@/components/layout/FloatingActionButton"));
const DiscourseGlobalModal = lazy(() => import("@/modules/interop/components/DiscourseGlobalModal"));
const PendingInvitationModal = lazy(() => import("@/modules/profil/components/PendingInvitationModal"));
// Bandeau de consentement global (`config.consent`) : même composant que la section `cookieConsent`.
const CookieConsentBanner = lazy(() => import("@/components/sections/CookieConsentSection"));

const AdminPanel = import.meta.env.DEV
  ? lazy(() => import("@/components/admin/AdminPanel"))
  : null;


function SiteShell() {
  const { config } = useSite();
  // Deep-links en fragment des e-mails legacy (`#page.type.<coll>.id.<id>`) : le fragment n'atteint
  // jamais le serveur, ces liens tombaient donc sur l'accueil. Rattrapage client (docs/24, AXE 2).
  useLegacyHashRedirect();

  return (
    <LocalizationProvider
      defaultLocale={config.meta.defaultLang}
      availableLocales={config.meta.languages}
    >
      <I18nBridge>
        <SiteTheme />
        <GoogleFontsLoader />
        <RealtimeBridge />

        {/* La connexion enveloppe la palette : les fiches qu'elle affiche (équipement et ses
            réservations…) appellent `useAuthModal`, qui exige ce provider au-dessus d'elles. */}
        <AuthModalProvider>
        <CommandPaletteProvider>
        <Outlet />
        <IntegrationsLoader />
        {config.consent && (
          <Suspense fallback={null}>
            <CookieConsentBanner id="site-consent" props={config.consent} />
          </Suspense>
        )}
        <Toaster />
        <DiscourseGlobalModal />
        <PendingInvitationModal />

        {AdminPanel && (
          <Suspense fallback={null}>
            <AdminPanel />
          </Suspense>
        )}

        {config.floatingQRCode?.enabled && (
          <FloatingQRCode
            url={config.floatingQRCode.url}
            position={config.floatingQRCode.position}
            size={config.floatingQRCode.size}
            expandedSize={config.floatingQRCode.expandedSize}
            includeFavicon={config.floatingQRCode.includeFavicon}
            bgColor={config.floatingQRCode.bgColor}
            fgColor={config.floatingQRCode.fgColor}
          />
        )}

        {config.floatingActionButton?.enabled && (
          <FloatingActionButton
            modal={config.floatingActionButton.modal}
            label={config.floatingActionButton.label}
            icon={config.floatingActionButton.icon}
            position={config.floatingActionButton.position}
            condition={config.floatingActionButton.condition}
          />
        )}
        </CommandPaletteProvider>
        </AuthModalProvider>
      </I18nBridge>
    </LocalizationProvider>
  );
}

interface Props {
  config: SiteConfig;
}

function RootLayout({ config }: Props) {
  const defaultTheme = config.theme?.defaultMode || "light";

  return (
    <ErrorBoundary fallback={<p>Une erreur est survenue 😢.</p>}>
      <Suspense fallback={<p>loading</p>}>
        <CocolightProvider clientOptions={{ baseURL: getBaseUrl(), costumForceLive: getCostumForceLive() }}>
          <ThemeProvider attribute="class" defaultTheme={defaultTheme} enableSystem>
            <SiteProvider config={config}>
              <SiteShell />
            </SiteProvider>
          </ThemeProvider>
        </CocolightProvider>
      </Suspense>
    </ErrorBoundary>
  );
}

export default RootLayout;

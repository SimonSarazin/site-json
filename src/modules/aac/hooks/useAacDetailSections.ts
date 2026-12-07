/**
 * Les blocs de prose de la fiche d'un commun, résolus depuis `config.aac.detail`.
 *
 * Aucune requête supplémentaire : `useAacFormMeta` lit la même entrée de cache que
 * le reste du module (`aacConfigQuery`), par un `select` différent — même principe
 * que `useAacDirectoryContext`.
 */
import { useMemo } from "react";
import { useSite } from "@/hooks/useSite";
import { useT } from "@/hooks/useT";
import type { LocalizedString } from "@/types/locale-schema";
import { placeKindSourceKeys, type PlaceKind } from "@/modules/coform/utils/finderFilters";
import { useAacFormMeta } from "./useAacFormMeta";
import {
  resolveAacDetailSections,
  type AacDetailSection,
} from "../lib/resolveAacDetailSections";

interface UseAacDetailSectionsResult {
  sections: AacDetailSection[];
  /**
   * Vrai tant que les métadonnées du formulaire sont en vol. Sans lui, les blocs
   * déclarés — et leurs entrées de sommaire — sont d'abord absents puis surgissent.
   */
  isLoading: boolean;
}

export function useAacDetailSections(formId: string | null): UseAacDetailSectionsResult {
  const { config: siteConfig } = useSite();
  const { meta, isLoading } = useAacFormMeta(formId);
  const t = useT("modules/aac");

  const declared = siteConfig.aac?.detail?.sections;

  const sections = useMemo(
    // `t` traduit les `LocalizedString` de la config ; il est injecté dans la
    // fonction pure plutôt qu'importé par elle, pour la garder testable hors i18n.
    () => resolveAacDetailSections(meta, declared, (v) => (v ? String(t(v as LocalizedString)) : "")),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` est recréé à chaque rendu (cf. useT) : l'inclure annulerait le mémo.
    [meta, declared]
  );

  return { sections, isLoading };
}

/** Le `subKey` des documents de la galerie, déclaré par le site. */
export function useAacGallerySubKey(): string | null {
  const { config: siteConfig } = useSite();
  return siteConfig.aac?.detail?.gallery ?? null;
}

/** Le chemin de la question portant l'adresse externe du commun (`config.aac.detail.link`). */
export function useAacLinkField(): string | null {
  const { config: siteConfig } = useSite();
  return siteConfig.aac?.detail?.link ?? null;
}

/** Blocs de démonstration de la fiche (`config.aac.detail.demoBlocks`), masqués par défaut. */
export function useAacDemoBlocks(): boolean {
  const { config: siteConfig } = useSite();
  return siteConfig.aac?.detail?.demoBlocks === true;
}

/** Frise des paliers (`config.aac.detail.planning`), active par défaut ; `false` la coupe. */
export function useAacPlanningEnabled(): boolean {
  const { config: siteConfig } = useSite();
  return siteConfig.aac?.detail?.planning !== false;
}

/** Le form d'usage dont le finder partagé filtre « J'utilise » (`config.aac.detail.usageFormId`). */
export function useAacUsageFormId(): string | null {
  const { config: siteConfig } = useSite();
  return siteConfig.aac?.detail?.usageFormId ?? null;
}

/**
 * Nature des lieux déduite du `typeCoFinancer` du form AAC : `"cae"` (sans casse) → CAE,
 * toute autre valeur → tiers-lieux, absente → `undefined`.
 */
export function placeKindFromTypeCoFinancer(typeCoFinancer: string | null | undefined): PlaceKind | undefined {
  const valeur = (typeCoFinancer ?? "").trim().toLowerCase();
  if (!valeur) return undefined;
  return valeur === "cae" ? "cae" : "tiersLieu";
}

/**
 * Le périmètre des lieux de « J'utilise », par priorité : `config.aac.detail.placeSourceKeys`,
 * `config.aac.detail.placeKind`, le `typeCoFinancer` du form, puis tiers-lieux.
 */
export function useAacPlaceSourceKeys(typeCoFinancer?: string | null): string[] {
  const { config: siteConfig } = useSite();
  const placeKind = siteConfig.aac?.detail?.placeKind ?? placeKindFromTypeCoFinancer(typeCoFinancer);
  const override = siteConfig.aac?.detail?.placeSourceKeys;
  return useMemo(() => placeKindSourceKeys(placeKind, override), [placeKind, override]);
}

import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ToolCatalogItem } from "@communecter/cocolight-api-client";
import { useCocolight } from "@/hooks/useCocolight";
import { useSite } from "@/hooks/useSite";
import { TOOLS_CATALOG_QUERY_KEYS } from "@/modules/toolsCatalog/constants/queryKeys";
import {
  distinctPlaces,
  findUsageCatalog,
  toolsOfCommun,
  type CommunDeclaredPlace,
} from "../lib/usageCatalog";

/** Taille de page maximale acceptée par le catalogue. */
const CATALOG_PAGE = 200;

const AUCUN_LIEU: CommunDeclaredPlace[] = [];

/**
 * Les lieux ayant déclaré, dans le formulaire d'usage (`config.aac.detail.usageFormId`), un outil
 * rattaché à ce commun. Vide si le site n'a pas de catalogue d'outils sur ce formulaire.
 */
export function useCommunDeclaredPlaces(answerId: string | null | undefined): CommunDeclaredPlace[] {
  const { api, loading } = useCocolight();
  const { config: siteConfig } = useSite();
  const queryClient = useQueryClient();

  const usageFormId = siteConfig.aac?.detail?.usageFormId ?? null;
  const catalog = useMemo(
    () => findUsageCatalog(siteConfig.pages, usageFormId),
    [siteConfig.pages, usageFormId]
  );

  const { data } = useQuery({
    queryKey: TOOLS_CATALOG_QUERY_KEYS.COMMUN_USERS(
      answerId ?? null,
      catalog?.formId ?? null,
      catalog?.step ?? null,
      catalog?.finderPath ?? null
    ),
    enabled: !loading && !!api && !!catalog && !!answerId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<CommunDeclaredPlace[]> => {
      if (!api || !catalog || !answerId) return [];
      const { formId, step, finderPath } = catalog;
      const form = await queryClient.ensureQueryData({
        queryKey: TOOLS_CATALOG_QUERY_KEYS.FORM_INSTANCE(formId),
        queryFn: () => api.form({ id: formId }),
        staleTime: Infinity,
      });

      const tools: ToolCatalogItem[] = [];
      for (;;) {
        const page = await form.toolsCatalog({ step, finderPath, indexMin: tools.length, indexStep: CATALOG_PAGE });
        tools.push(...page.results);
        if (page.results.length === 0 || tools.length >= page.count.total) break;
      }

      const users = await Promise.all(
        toolsOfCommun(tools, answerId).map((tool) =>
          form.getToolUsers({
            step,
            finderPath,
            criteriaIds: tool.criteriaIds,
            inputKeys: tool.inputKeys,
            normalizedName: tool.normalizedName,
          })
        )
      );
      return distinctPlaces(users.flat());
    },
  });

  return data ?? AUCUN_LIEU;
}

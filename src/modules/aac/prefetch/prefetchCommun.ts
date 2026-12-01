/**
 * Préchargement SSR de la fiche d'un commun (`/aac/commun/:answerId`).
 *
 * La fiche est un lien PARTAGEABLE : son `<head>` doit porter le titre, le
 * résumé et l'image du commun au moment où le robot ou l'aperçu de messagerie
 * lit la réponse HTTP — pas après hydratation. Sans rien de préchargé côté
 * serveur, `answerQuery` était en chargement au rendu SSR et la page n'émettait
 * que son SEO de repli (titre générique, ni `og:description` ni `og:image`).
 *
 * Patron identique à `blog/prefetch/prefetchArticle` : un `loader` de route
 * remplit le cache que le rendu lira, puis `entry-server` le déshydrate. Ne sont
 * préchargées QUE des données sérialisables — `serialize(dehydratedState,
 * { isJSON: true })` traverse tout l'état : `answer.serverData` et
 * `form.serverData` sont des documents JSON, pas des instances du SDK.
 */
import type { QueryClient } from "@tanstack/react-query";
import type { Api } from "@communecter/cocolight-api-client";
import { ensureInitApi } from "@/lib/cocolightInitQuery";
import type { CoFormAnswer, CoFormData } from "@/modules/coform/types";
import { isCommunAccessDenied } from "../lib/communVisibility";

/**
 * Les clés des deux requêtes de la fiche — PARTAGÉES avec `AacCommunDetailPage`,
 * qui les lit par ces mêmes fonctions. Précharger sous une clé recopiée à la
 * main, c'est remplir une entrée que la page ne lira jamais.
 *
 * Le dernier segment est le lecteur : `answer.serverData` et
 * `form.serverData.access` portent un `access` calculé POUR LUI (même motif que
 * `COFORM_QUERY_KEYS.FORM`). Au SSR il vaut celui de l'init de la requête —
 * anonyme tant que le serveur ne porte pas de session.
 */
export const COMMUN_ANSWER_QUERY_KEY = (answerId: string | null, userId: string | null = null) =>
  ["aac-commun-detail", answerId, userId] as const;

/** Toutes les entrées d'une réponse, quel que soit le lecteur. */
export const COMMUN_ANSWER_PREFIX = (answerId: string) => ["aac-commun-detail", answerId] as const;

/** Nouvel essai de la lecture, sauf sur le refus d'un commun privé : il ne changera pas. */
export const retryCommunAnswer = (failureCount: number, error: unknown): boolean =>
  !isCommunAccessDenied(error) && failureCount < 3;

/** Le document d'une réponse, tel que la fiche le met en cache. */
export async function fetchCommunAnswer(api: Api, answerId: string): Promise<CoFormAnswer> {
  const res = await api.answer({ id: answerId });
  return res.serverData as unknown as CoFormAnswer;
}

export const COMMUN_FORM_QUERY_KEY = (formId: string | null, userId: string | null = null) =>
  ["aac-commun-form", formId, userId] as const;

/**
 * Précharge la réponse (le commun) puis le formulaire qui fait autorité.
 *
 * @param siteFormId `config.aac.formId` — le formulaire de L'APPEL COURANT, que
 *   la page préfère à celui du dépôt (`answer.form`), exactement comme
 *   `directory.formId ?? originFormId`. Le repli n'est lu qu'à défaut.
 */
export async function prefetchCommunDetail(
  queryClient: QueryClient,
  answerId: string,
  siteFormId: string | null = null
): Promise<void> {
  // L'init API de CETTE requête SSR, partagée avec `entry-server` et les autres loaders
  // (`cocolightInitQuery`) : un aller-retour d'init par requête, pas un par loader.
  const { api, me } = await ensureInitApi(queryClient);
  if (!api) return;

  const userId = me?.id ?? null;

  const answer = await queryClient.ensureQueryData({
    queryKey: COMMUN_ANSWER_QUERY_KEY(answerId, userId),
    queryFn: () => fetchCommunAnswer(api, answerId),
  });

  const formId = siteFormId || answer?.form || null;
  if (!formId) return;

  await queryClient.ensureQueryData({
    queryKey: COMMUN_FORM_QUERY_KEY(formId, userId),
    queryFn: async (): Promise<CoFormData> => {
      const res = await api.form({ id: formId });
      return res.serverData as unknown as CoFormData;
    },
  });
}

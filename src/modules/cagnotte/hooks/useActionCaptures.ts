/** Captures (images) d'une action, lues par `action.getCaptures()`, adresses lues contre le serveur. */
import { useQuery } from "@tanstack/react-query";
import type { Action } from "@communecter/cocolight-api-client";
import { getBaseUrl } from "@/lib/constant/common";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import { captureUrl } from "@/modules/cagnotte/lib/imageCapture";

export function useActionCaptures(action: Action | null) {
  return useQuery({
    queryKey: CAGNOTTE_QUERY_KEYS.ACTION_CAPTURES(action?.id ?? null),
    queryFn: async () => {
      const backendBase = getBaseUrl();
      const captures = await action!.getCaptures();
      return captures.map((capture) => ({ ...capture, url: captureUrl(capture.url, backendBase) }));
    },
    enabled: !!action?.id,
  });
}

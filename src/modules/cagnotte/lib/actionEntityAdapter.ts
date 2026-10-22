/**
 * Contexte d'édition (`EditingActionContext`) lu sur une entité `Action` du SDK — pour un
 * hôte qui ouvre une action par son id, sans passer par l'enveloppe.
 */
import { readVisibleStatus } from "@/modules/cagnotte/lib/actionStatus";
import type { EditingActionContext } from "@/modules/cagnotte/types";
import {
  asRecord,
  getEntityId,
  getServerData,
  normalizeTags,
  readActionMax,
  resolveActionAuthorId,
  toSafeInt,
  toTimestampMs,
} from "@/modules/cagnotte/utils/dataTransform";

/** Contributeurs assignés (`links.contributors.<userId>`), avec leur nom quand le lien le porte. */
function readContributors(data: Record<string, unknown>): Array<{ id: string; name?: string }> {
  const links = asRecord(asRecord(data.links).contributors);
  return Object.entries(links).map(([id, payload]) => {
    const name = asRecord(payload).name;
    return typeof name === "string" && name.trim() ? { id, name: name.trim() } : { id };
  });
}

export function actionEntityToEditingContext(actionLike: unknown): EditingActionContext {
  const data = getServerData(actionLike);
  const importance = typeof data.importance === "string" ? data.importance.trim() : "";

  return {
    milestoneId: String(asRecord(data.milestone).milestoneId ?? "").trim(),
    actionEntityId: getEntityId(actionLike) || getEntityId(data),
    action: {
      name: String(data.name ?? ""),
      credits: toSafeInt(data.credits),
      status: readVisibleStatus(data),
      tags: normalizeTags(data.tags),
      contributors: readContributors(data),
      date_start: toTimestampMs(data.startDate),
      date_end: toTimestampMs(data.endDate),
      ...(importance ? { importance } : {}),
      max: readActionMax(data.max),
      timeSpent: toSafeInt(data.timeSpent),
      timeSharing: data.timeSharing === "each" ? "each" : "split",
      authorId: resolveActionAuthorId(data),
      createdAt: toTimestampMs(data.created),
    },
  };
}

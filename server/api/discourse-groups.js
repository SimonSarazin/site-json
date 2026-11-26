const GROUPS_URL = "https://agora.les-cae.coop/groups.json";

export async function discourseGroupsHandler(_req, res) {
  try {
    const groups = [];
    for (let page = 0; page < 100; page++) {
      const url = new URL(GROUPS_URL);
      url.searchParams.set("page", String(page));
      const response = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: "error" });
      if (!response.ok) throw new Error(`Discourse HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.groups) || !Number.isInteger(data.total_rows_groups) || data.total_rows_groups < 0) {
        throw new Error("Réponse Discourse invalide");
      }
      groups.push(...data.groups);
      if (groups.length >= data.total_rows_groups) {
        res.set("Cache-Control", "public, max-age=60");
        return res.json({ groups });
      }
      if (data.groups.length === 0) throw new Error("Pagination Discourse incomplète");
    }
    throw new Error("Pagination Discourse trop longue");
  } catch (error) {
    console.error("[discourse-groups]", error);
    return res.status(502).json({ error: "Impossible de charger les groupes Discourse" });
  }
}

import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error — module serveur JavaScript
import { discourseGroupsHandler } from "../api/discourse-groups.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function response() {
  const res = {
    set: vi.fn(),
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
}

describe("relais des groupes Discourse", () => {
  it("récupère toutes les pages depuis l'instance autorisée", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ groups: [{ id: 1 }], total_rows_groups: 2 }))
      .mockResolvedValueOnce(Response.json({ groups: [{ id: 2 }], total_rows_groups: 2 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = response();
    await discourseGroupsHandler({}, res);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      "https://agora.les-cae.coop/groups.json?page=0",
      "https://agora.les-cae.coop/groups.json?page=1",
    ]);
    expect(res.json).toHaveBeenCalledWith({ groups: [{ id: 1 }, { id: 2 }] });
  });

  it("signale une pagination incomplète plutôt que de retourner une liste partielle", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ groups: [], total_rows_groups: 1 })));
    const res = response();
    await discourseGroupsHandler({}, res);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ error: "Impossible de charger les groupes Discourse" });
  });

  it("signale une erreur du forum", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    const res = response();
    await discourseGroupsHandler({}, res);
    expect(res.status).toHaveBeenCalledWith(502);
  });
});

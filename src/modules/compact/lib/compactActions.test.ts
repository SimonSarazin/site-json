import { describe, expect, it } from "vitest";
import type { CompactAction, CompactProject } from "../types";
import { completeErrorCode, countActions, filterActions, formatAmount, mediaUrl, opensInEditor, progressModal, visibleProjects } from "./compactActions";

const action = (over: Partial<CompactAction>): CompactAction => ({
  id: "a",
  name: "Action",
  status: "todo",
  parentId: "p",
  parentType: "projects",
  parentName: null,
  startDate: null,
  endDate: null,
  created: null,
  importance: null,
  tags: [],
  milestoneId: null,
  credits: 0,
  paid: 0,
  paymentStatus: null,
  timeSpentMinutes: 0,
  contributorIds: [],
  ...over,
});

const project = (over: Partial<CompactProject>): CompactProject => ({
  id: "p",
  type: "projects",
  name: "Projet",
  slug: "projet",
  image: null,
  progression: 0,
  avancement: null,
  lastActionDate: null,
  financed: 0,
  toPay: 0,
  contributorsCount: 0,
  activeUserIds: [],
  isAdmin: false,
  isFavorite: false,
  showcase: [],
  ...over,
});

describe("filterActions / countActions", () => {
  const actions = [
    action({ id: "1", status: "done" }),
    action({ id: "2", status: "todo", importance: "urgent" }),
    action({ id: "3", status: "tracking" }),
  ];

  it("todo garde tout ce qui n'est pas done, done le reste, all tout", () => {
    expect(filterActions(actions, "todo").map((a) => a.id)).toEqual(["2", "3"]);
    expect(filterActions(actions, "done").map((a) => a.id)).toEqual(["1"]);
    expect(filterActions(actions, "all")).toHaveLength(3);
  });

  it("urgentes seules : en plus du filtre d'avancement", () => {
    expect(filterActions(actions, "all", true).map((a) => a.id)).toEqual(["2"]);
    expect(filterActions(actions, "todo", true).map((a) => a.id)).toEqual(["2"]);
    expect(filterActions(actions, "done", true)).toEqual([]);
  });

  it("compte à finir, terminées et urgentes", () => {
    expect(countActions(actions)).toEqual({ todo: 2, done: 1, urgent: 1 });
  });
});

describe("formatAmount", () => {
  it("abrège les milliers comme le legacy", () => {
    expect(formatAmount(950)).toBe("950");
    expect(formatAmount(1500)).toBe("1.5K");
    expect(formatAmount(2000)).toBe("2K");
    expect(formatAmount(Number.NaN)).toBe("0");
  });
});

describe("mediaUrl", () => {
  it("préfixe les chemins relatifs, garde les URL absolues", () => {
    expect(mediaUrl("/upload/a.png", "http://api.test/")).toBe("http://api.test/upload/a.png");
    expect(mediaUrl("https://cdn.test/a.png", "http://api.test")).toBe("https://cdn.test/a.png");
    expect(mediaUrl(null, "http://api.test")).toBeUndefined();
    expect(mediaUrl("data:image/png;base64,x", "http://api.test")).toBe("data:image/png;base64,x");
  });
});

describe("visibleProjects", () => {
  const projects = [
    project({ id: "org", type: "organizations" }),
    project({ id: "a", avancement: "production", isFavorite: true }),
    project({ id: "b", avancement: "idea" }),
  ];

  it("filtre par avancement sans masquer l'organisation porteuse", () => {
    expect(visibleProjects(projects, { favoritesOnly: false, avancement: "idea" }).map((p) => p.id)).toEqual(["org", "b"]);
  });

  it("favoris seuls", () => {
    expect(visibleProjects(projects, { favoritesOnly: true, avancement: "" }).map((p) => p.id)).toEqual(["a"]);
  });
});

describe("completeErrorCode", () => {
  it("garde les codes de « Terminer » qui ont leur message", () => {
    expect(completeErrorCode(Object.assign(new Error("x"), { code: "noTime" }))).toBe("noTime");
    expect(completeErrorCode(Object.assign(new Error("x"), { code: "forbidden" }))).toBe("forbidden");
  });

  it("sinon null : code inconnu, absent, ou pas une erreur", () => {
    expect(completeErrorCode(Object.assign(new Error("x"), { code: "statusFailed" }))).toBeNull();
    expect(completeErrorCode(new Error("réseau"))).toBeNull();
    expect(completeErrorCode(null)).toBeNull();
  });
});

describe("progressModal", () => {
  it("vue « Avancement » d'une action de projet ; rien hors projet ou sans identifiant", () => {
    expect(progressModal({ projectId: "p1", parentType: "projects", actionId: "a1" })).toEqual({
      kind: "editAction",
      projectId: "p1",
      actionId: "a1",
      view: "progress",
    });
    expect(progressModal({ projectId: "o1", parentType: "organizations", actionId: "a1" })).toBeNull();
    expect(progressModal({ projectId: "u1", parentType: "citoyens", actionId: "a1" })).toEqual({ kind: "personalAction", actionId: "a1" });
    expect(progressModal({ projectId: "e1", parentType: "events", actionId: "a1" })).toEqual({ kind: "personalAction", actionId: "a1" });
    expect(progressModal({ projectId: "u1", parentType: "citoyens", actionId: "" })).toBeNull();
    expect(progressModal({ projectId: "", parentType: "projects", actionId: "a1" })).toBeNull();
  });
});

describe("opensInEditor", () => {
  it("une action de projet ou personnelle s'ouvre ; pas une action d'organisation", () => {
    expect(opensInEditor({ projectId: "p1", parentType: "projects", actionId: "a1" })).toBe(true);
    expect(opensInEditor({ projectId: "u1", parentType: "citoyens", actionId: "a1" })).toBe(true);
    expect(opensInEditor({ projectId: "o1", parentType: "organizations", actionId: "a1" })).toBe(false);
    expect(opensInEditor({ projectId: "p1", parentType: "projects", actionId: "" })).toBe(false);
  });
});

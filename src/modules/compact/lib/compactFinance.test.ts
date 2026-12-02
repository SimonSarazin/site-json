import { describe, expect, it } from "vitest";
import { actionStage, milestoneFunding, pledgeGap, percent, toFinance } from "./compactFinance";

describe("percent", () => {
  it("borne à 0–100 et vaut 0 sans total", () => {
    expect(percent(50, 200)).toBe(25);
    expect(percent(300, 200)).toBe(100);
    expect(percent(10, 0)).toBe(0);
  });
});

describe("toFinance", () => {
  const raw = {
    success: 1,
    name: "Atlas",
    answerId: "",
    progressionPayement: { totalFinancement: 800, totalDepense: 1000, totalPaid: 300, totalSpent: 120 },
    milestonesFinancement: [
      {
        milestoneId: "m1",
        name: "Jalon 1",
        status: "open",
        target: 500,
        raised: 500,
        paid: 300,
        spent: 120,
        answerId: "a1",
        financers: [
          {
            id: "f1",
            name: "Région",
            engaged: 500,
            paid: 300,
            canPay: true,
            answerId: "a1",
            depenseKey: "2",
            finkey: "a-xyz",
            finIndex: 0,
            logs: [
              { amount: 300, date: { sec: 1_700_000_000, usec: 0 }, confirmation: "validated" },
              { amount: 50, date: null, confirmation: "pending" },
            ],
          },
        ],
      },
      { milestoneId: "m2", name: "Clos", status: "Closed", target: 500, raised: 300, paid: 0, spent: 0 },
    ],
  };

  it("lit les totaux du projet et écarte les jalons clôturés", () => {
    const f = toFinance(raw);
    expect(f).toMatchObject({ name: "Atlas", financed: 800, budget: 1000, received: 300, spent: 120, closedCount: 1 });
    expect(f.milestones.map((m) => m.id)).toEqual(["m1"]);
    expect(f.milestones[0].reached).toBe(true);
  });

  it("déduit le reste d'un financeur et lit ses versements", () => {
    const [financer] = toFinance(raw).milestones[0].financers;
    expect(financer.remaining).toBe(200);
    expect(financer.logs).toEqual([
      { amount: 300, date: new Date(1_700_000_000_000).toISOString(), validated: true },
      { amount: 50, date: null, validated: false },
    ]);
  });

  it("garde la cible et le droit de versement d'un financeur", () => {
    const [financer] = toFinance(raw).milestones[0].financers;
    expect(financer.canPay).toBe(true);
    expect(financer.target).toEqual({ answerId: "a1", depenseKey: "2", finkey: "a-xyz", finIndex: 0 });
  });

  it("lit les identités sous lesquelles promettre", () => {
    const f = toFinance({ ...raw, financerIdentities: [{ id: "u1", name: "Moi", type: "citoyens" }, { name: "sans id" }] });
    expect(f.identities).toEqual([{ id: "u1", name: "Moi" }]);
    expect(f.milestones[0].answerId).toBe("a1");
  });

  it("tient le financement pour actif dès qu'un jalon porte une réponse AAP", () => {
    expect(toFinance(raw).financeActive).toBe(true);
    expect(toFinance({ ...raw, milestonesFinancement: [] }).financeActive).toBe(false);
  });

  it("résiste à une réponse sans jalons ni totaux", () => {
    expect(toFinance({})).toMatchObject({ financed: 0, budget: 0, milestones: [], closedCount: 0, financeActive: false });
  });
});

describe("pledgeGap", () => {
  it("propose ce qui manque au budget, jamais moins de zéro", () => {
    expect(pledgeGap({ target: 500, raised: 320 })).toBe(180);
    expect(pledgeGap({ target: 500, raised: 600 })).toBe(0);
  });
});

describe("milestoneFunding", () => {
  it("dit couvert, ce qu'il manque, promis sans budget, ou rien", () => {
    expect(milestoneFunding({ target: 500, raised: 500 })).toEqual({ kind: "covered" });
    expect(milestoneFunding({ target: 500, raised: 120 })).toEqual({ kind: "short", gap: 380 });
    expect(milestoneFunding({ target: 0, raised: 2000 })).toEqual({ kind: "unbudgeted" });
    expect(milestoneFunding({ target: 0, raised: 0 })).toEqual({ kind: "empty" });
  });
});

describe("actionStage", () => {
  it("lit « terminé » au statut, le reste dans les tags", () => {
    expect(actionStage({ status: "done", tags: ["totest"] })).toBe("done");
    expect(actionStage({ status: "todo", tags: ["totest"] })).toBe("totest");
    expect(actionStage({ status: "todo", tags: [] })).toBe("todo");
  });
});

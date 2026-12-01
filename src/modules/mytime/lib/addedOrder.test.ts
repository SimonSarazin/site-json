import { describe, expect, it } from "vitest";
import { addedAt, sortByAdded } from "./addedOrder";

// ObjectId dont les 8 premiers caractères valent `seconds`.
const id = (seconds: number) => seconds.toString(16).padStart(8, "0") + "0".repeat(16);

describe("addedAt", () => {
  it("lit l'instant de création dans l'ObjectId", () => {
    expect(addedAt("65a1b2c3" + "d".repeat(16))).toBe(0x65a1b2c3);
    expect(addedAt("pas-un-objectid")).toBe(0);
  });
});

describe("sortByAdded", () => {
  const actions = [{ actionId: id(200) }, { actionId: id(100) }, { actionId: id(300) }];

  it("met les plus récentes d'abord, ou les plus anciennes", () => {
    expect(sortByAdded(actions, "newest").map((a) => addedAt(a.actionId))).toEqual([300, 200, 100]);
    expect(sortByAdded(actions, "oldest").map((a) => addedAt(a.actionId))).toEqual([100, 200, 300]);
  });

  it("départage deux actions de la même seconde par leur identifiant, quel que soit l'ordre reçu", () => {
    const first = (100).toString(16).padStart(8, "0") + "a".repeat(10) + "000001";
    const second = (100).toString(16).padStart(8, "0") + "a".repeat(10) + "000002";
    const same = [{ actionId: first }, { actionId: second }];
    const swapped = [{ actionId: second }, { actionId: first }];
    expect(sortByAdded(same, "newest").map((a) => a.actionId)).toEqual([second, first]);
    expect(sortByAdded(swapped, "newest").map((a) => a.actionId)).toEqual([second, first]);
    expect(sortByAdded(swapped, "oldest").map((a) => a.actionId)).toEqual([first, second]);
  });

  it("ne touche pas la liste reçue", () => {
    sortByAdded(actions, "oldest");
    expect(addedAt(actions[0].actionId)).toBe(200);
  });
});

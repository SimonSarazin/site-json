import { describe, expect, it } from "vitest";
import { mergeDrafts } from "./actionCommentDrafts";

const marie = { id: "u1", name: "Marie", slug: "marie" };
const paul = { id: "u2", name: "Paul", slug: "paul" };
const image = (id: string) => ({ id, url: `blob:${id}`, thumbUrl: `blob:${id}`, name: `${id}.png` });

describe("mergeDrafts", () => {
  it("un seul brouillon racine : textes joints par une ligne vide, mentions sans doublon, images sans aperçu", () => {
    const draft = mergeDrafts([
      { text: "Penser au devis @marie", mentions: [marie], images: [image("d1")] },
      { text: "", mentions: [], images: [image("d2")] },
      { text: "@marie et @paul", mentions: [marie, paul], images: [] },
    ]);

    expect(draft).toEqual({
      text: "Penser au devis @marie\n\n@marie et @paul",
      mentions: [marie, paul],
      parentId: null,
      images: [
        { id: "d1", url: null, thumbUrl: null, name: "d1.png" },
        { id: "d2", url: null, thumbUrl: null, name: "d2.png" },
      ],
    });
  });
});

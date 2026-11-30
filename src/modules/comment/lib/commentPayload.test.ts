import { describe, expect, it } from "vitest";
import { buildCommentPayload } from "./commentPayload";

describe("buildCommentPayload", () => {
  it("toujours en markdown ; ni `path`, ni mentions, ni images quand il n'y en a pas", () => {
    expect(buildCommentPayload({ text: "Bonjour", mentions: [], imageDocIds: [] }, null)).toEqual({
      text: "Bonjour",
      markdownActive: true,
    });
  });

  it("pose le fil, les mentions et les images jointes", () => {
    const payload = buildCommentPayload(
      { text: "@marie", mentions: [{ id: "u2", name: "Marie", slug: "marie" }], imageDocIds: ["doc-1"] },
      "question.q1",
    );
    expect(payload).toEqual({
      text: "@marie",
      markdownActive: true,
      path: "question.q1",
      mentions: [{ id: "u2", name: "Marie", slug: "marie", type: "citoyens", value: "Marie", count: 1 }],
      mediaImg: { countImages: 1, images: ["doc-1"] },
    });
  });
});

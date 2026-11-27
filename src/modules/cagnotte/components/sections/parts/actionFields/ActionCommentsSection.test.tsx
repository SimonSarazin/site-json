// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Action, Project } from "@communecter/cocolight-api-client";

/**
 * Section « Commentaires » : titre, attente du fil chargé en différé, puis le fil du module
 * comment sur l'action, mentions cherchées dans le projet, écriture selon `canComment`. À la
 * création, les commentaires à publier, chargés de même.
 */

const mocks = vi.hoisted(() => ({ thread: vi.fn(), drafts: vi.fn() }));

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/modules/comment", () => ({
  CommentThread: (props: unknown) => {
    mocks.thread(props);
    return <div data-testid="thread" />;
  },
}));
vi.mock("./ActionCommentDrafts", () => ({
  default: (props: unknown) => {
    mocks.drafts(props);
    return <div data-testid="drafts" />;
  },
}));

const { ActionCommentDraftsSection, ActionCommentsSection } = await import("./ActionCommentsSection");

describe("ActionCommentsSection", () => {
  it("monte le fil de l'action, chargé à l'ouverture", async () => {
    const action = { id: "a1" } as unknown as Action;
    const project = { id: "p1" } as unknown as Project;
    render(<ActionCommentsSection idPrefix="edit-action" comments={{ action, project, canComment: false }} />);

    expect(screen.getByRole("heading", { name: "ActionFields.sections.comments" })).toBeTruthy();
    await screen.findByTestId("thread");
    expect(mocks.thread).toHaveBeenLastCalledWith(
      expect.objectContaining({ entity: action, scopeEntity: project, enabled: false }),
    );
  });

  it("à la création : les commentaires à publier, comptés dans l'en-tête", async () => {
    const project = { id: "p1" } as unknown as Project;
    const drafts = {
      project,
      drafts: [{ text: "Penser au devis", mentions: [], images: [] }],
      onDraftsChange: vi.fn(),
      onPendingChange: vi.fn(),
    };
    render(<ActionCommentDraftsSection idPrefix="new-action" drafts={drafts} />);

    expect(screen.getByRole("heading", { name: "ActionFields.sections.comments" })).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    await screen.findByTestId("drafts");
    expect(mocks.drafts).toHaveBeenLastCalledWith(drafts);
  });
});

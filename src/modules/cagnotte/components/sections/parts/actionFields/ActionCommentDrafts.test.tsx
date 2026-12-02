// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Project } from "@communecter/cocolight-api-client";

/**
 * Commentaires à publier : le composer du fil range chaque message dans la liste, chaque
 * brouillon se retire, et la modale sait qu'un texte ou une image attend encore. Le composer et
 * les images du module comment sont simulés.
 */

const marie = { id: "u2", name: "Marie", slug: "marie" };
const image = { id: "doc-1", url: "blob:1", thumbUrl: "blob:1", name: "plan.png" };

const mocks = vi.hoisted(() => ({
  composer: vi.fn(),
  images: {
    items: [] as unknown[],
    optimisticImages: [] as unknown[],
    reset: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
    supported: true,
    full: false,
    busy: false,
    rejected: [],
  },
}));

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/modules/comment", () => ({
  CommentComposer: (props: {
    onSubmit: (text: string, mentions: unknown[]) => void;
    onEmptyChange: (empty: boolean) => void;
  }) => {
    mocks.composer(props);
    return (
      <div>
        <button type="button" onClick={() => props.onEmptyChange(false)}>taper</button>
        <button type="button" onClick={() => props.onEmptyChange(true)}>effacer</button>
        <button type="button" onClick={() => props.onSubmit("Penser au devis @marie", [marie])}>envoyer</button>
      </div>
    );
  },
  CommentMarkdown: ({ text }: { text: string }) => <p>{text}</p>,
  CommentImages: ({ images }: { images: unknown[] }) => <span>{images.length} image(s)</span>,
  useCommentImages: () => mocks.images,
  useInlineImageUpload: () => undefined,
}));

const { default: ActionCommentDrafts } = await import("./ActionCommentDrafts");

const project = { id: "p1" } as unknown as Project;

function renderDrafts(drafts: Parameters<typeof ActionCommentDrafts>[0]["drafts"] = []) {
  const onDraftsChange = vi.fn();
  const onPendingChange = vi.fn();
  const view = render(
    <ActionCommentDrafts
      project={project}
      drafts={drafts}
      onDraftsChange={onDraftsChange}
      onPendingChange={onPendingChange}
    />,
  );
  return { ...view, onDraftsChange, onPendingChange };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.images.items = [];
  mocks.images.optimisticImages = [];
});

describe("ActionCommentDrafts", () => {
  it("« Ajouter » range le message, ses mentions et ses images dans la liste, puis vide les images", () => {
    mocks.images.optimisticImages = [image];
    const { onDraftsChange } = renderDrafts();

    expect(mocks.composer).toHaveBeenLastCalledWith(
      expect.objectContaining({ entity: project, submitLabel: "ActionFields.comments.drafts.add" }),
    );
    fireEvent.click(screen.getByText("envoyer"));

    expect(onDraftsChange).toHaveBeenCalledWith([{ text: "Penser au devis @marie", mentions: [marie], images: [image] }]);
    expect(mocks.images.reset).toHaveBeenCalled();
  });

  it("chaque brouillon montre son texte et ses images, et se retire par son bouton", () => {
    const first = { text: "Premier", mentions: [], images: [image] };
    const second = { text: "Second", mentions: [], images: [] };
    const { onDraftsChange } = renderDrafts([first, second]);

    expect(screen.getByText("Premier")).toBeTruthy();
    expect(screen.getByText("1 image(s)")).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText("ActionFields.comments.drafts.remove")[0]);

    expect(onDraftsChange).toHaveBeenCalledWith([second]);
  });

  it("en cours : un texte tapé ou une image jointe", () => {
    const { onPendingChange, rerender } = renderDrafts();
    expect(onPendingChange).toHaveBeenLastCalledWith(false);

    fireEvent.click(screen.getByText("taper"));
    expect(onPendingChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByText("effacer"));
    expect(onPendingChange).toHaveBeenLastCalledWith(false);

    mocks.images.items = [{ localId: "img-1" }];
    rerender(
      <ActionCommentDrafts project={project} drafts={[]} onDraftsChange={vi.fn()} onPendingChange={onPendingChange} />,
    );
    expect(onPendingChange).toHaveBeenLastCalledWith(true);
  });
});

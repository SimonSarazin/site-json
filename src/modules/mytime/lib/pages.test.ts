import { describe, expect, it, vi } from "vitest";
import { allPages, type Page } from "./pages";

/** Pages simulées : `sizes[i]` éléments à la page i, `next()` vers la suivante. */
function pages(sizes: number[], from = 0): Page<number> {
  const results = Array.from({ length: sizes[from] }, (_, i) => from * 100 + i);
  const hasNext = from + 1 < sizes.length;
  return { results, hasNext, next: hasNext ? () => Promise.resolve(pages(sizes, from + 1)) : undefined };
}

describe("allPages", () => {
  it("rend une page seule telle quelle", async () => {
    expect(await allPages(pages([3]))).toEqual([0, 1, 2]);
  });

  it("suit `next()` jusqu'à la dernière page (au-delà de 100 éléments)", async () => {
    const items = await allPages(pages([100, 100, 7]));
    expect(items).toHaveLength(207);
    expect(items[items.length - 1]).toBe(206);
  });

  it("s'arrête sans `next`, même si `hasNext` est vrai", async () => {
    expect(await allPages({ results: [1], hasNext: true })).toEqual([1]);
  });

  it("tient sans `results`", async () => {
    expect(await allPages({ hasNext: false })).toEqual([]);
  });

  it("s'arrête au plafond et le signale", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const endless: Page<number> = { results: [1], hasNext: true, next: () => Promise.resolve(endless) };
    expect(await allPages(endless, 3)).toEqual([1, 1, 1]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

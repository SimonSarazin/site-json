// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";
import i18n from "@/i18n";
import { MilestoneSpanStrip } from "./MilestoneSpanStrip";

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day).getTime();
const RANGE = { start: d(2026, 1, 1), end: d(2026, 1, 20) };

beforeAll(async () => {
  await i18n.changeLanguage("fr");
});

const strip = (span: { start: number; end: number }, closed = false) =>
  render(
    <LocalizationProvider>
      <MilestoneSpanStrip span={span} range={RANGE} closed={closed} />
    </LocalizationProvider>,
  );

describe("MilestoneSpanStrip", () => {
  it("segment placé sur l'échelle commune, bornes incluses", () => {
    strip({ start: d(2026, 1, 11), end: d(2026, 1, 20) });
    const segment = screen.getByRole("img");
    expect(segment.style.left).toBe("50%");
    expect(segment.style.width).toBe("50%");
  });

  it("un jalon d'un jour garde une largeur minimale", () => {
    strip({ start: d(2026, 1, 20), end: d(2026, 1, 20) });
    expect(screen.getByRole("img").style.width).toBe("5%");
  });

  it("nom accessible : la période", () => {
    strip({ start: d(2026, 1, 1), end: d(2026, 1, 10) });
    expect(screen.getByRole("img").getAttribute("aria-label")).toMatch(/1 janv\..*10 janv\. 2026/);
  });

  it("jalon clos : estompé", () => {
    strip({ start: d(2026, 1, 1), end: d(2026, 1, 10) }, true);
    expect(screen.getByRole("img").className).toContain("opacity-70");
  });
});

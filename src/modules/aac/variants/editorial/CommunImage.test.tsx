// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

import { CommunImage } from "./CommunImage";

afterEach(cleanup);

describe("CommunImage", () => {
  it("rend l'image, et plus rien si son chargement échoue", () => {
    const { container } = render(<CommunImage src="https://x.test/c1.png" />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://x.test/c1.png");

    fireEvent.error(img!);
    expect(container.querySelector("img")).toBeNull();
  });

  it("une nouvelle URL est retentée", () => {
    const { container, rerender } = render(<CommunImage src="https://x.test/a.png" />);
    fireEvent.error(container.querySelector("img")!);
    rerender(<CommunImage src="https://x.test/b.png" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("https://x.test/b.png");
  });

  it("une image déjà chargée sans largeur naturelle est écartée, sauf un SVG", () => {
    const proto = HTMLImageElement.prototype;
    const origine = ["naturalWidth", "complete"].map((cle) => [cle, Object.getOwnPropertyDescriptor(proto, cle)] as const);
    Object.defineProperty(proto, "naturalWidth", { configurable: true, get: () => 0 });
    Object.defineProperty(proto, "complete", { configurable: true, get: () => true });
    try {
      expect(render(<CommunImage src="https://x.test/c1.png" />).container.querySelector("img")).toBeNull();
      cleanup();
      expect(render(<CommunImage src="https://x.test/logo.svg" />).container.querySelector("img")).not.toBeNull();
    } finally {
      for (const [cle, descripteur] of origine) {
        if (descripteur) Object.defineProperty(proto, cle, descripteur);
        else delete (proto as unknown as Record<string, unknown>)[cle];
      }
    }
  });

  it("sans URL, rien", () => {
    const { container } = render(<CommunImage src={null} />);
    expect(container.querySelector("img")).toBeNull();
  });
});

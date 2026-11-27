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

  it("sans URL, rien", () => {
    const { container } = render(<CommunImage src={null} />);
    expect(container.querySelector("img")).toBeNull();
  });
});

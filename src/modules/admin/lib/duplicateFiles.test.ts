import { describe, it, expect } from "vitest";
import { blobToNamedFile } from "./duplicateFiles";

describe("blobToNamedFile", () => {
  it("garde le nom d'origine quand il est fourni", () => {
    const blob = new Blob(["x"], { type: "image/png" });
    const file = blobToNamedFile(blob, "https://x.test/upload/abc123.png", "logo-reseau.png");
    expect(file.name).toBe("logo-reseau.png");
    expect(file.type).toBe("image/png");
  });

  it("retombe sur le dernier segment du chemin si aucun nom n'est fourni", () => {
    const blob = new Blob(["x"], { type: "application/pdf" });
    const file = blobToNamedFile(blob, "https://x.test/upload/dossier/plaquette.pdf");
    expect(file.name).toBe("plaquette.pdf");
  });

  it("ignore la query string et le fragment du chemin", () => {
    const blob = new Blob(["x"], { type: "image/jpeg" });
    const file = blobToNamedFile(blob, "https://x.test/upload/photo.jpg?token=abc#frag");
    expect(file.name).toBe("photo.jpg");
  });

  it("retombe sur un nom générique si le chemin ne porte aucun segment exploitable", () => {
    const blob = new Blob(["x"], { type: "application/pdf" });
    const file = blobToNamedFile(blob, "https://x.test/");
    expect(file.name).toBe("fichier");
  });

  it("ignore un nom vide ou blanc et retombe sur le chemin", () => {
    const blob = new Blob(["x"], { type: "image/png" });
    const file = blobToNamedFile(blob, "https://x.test/upload/abc.png", "   ");
    expect(file.name).toBe("abc.png");
  });
});

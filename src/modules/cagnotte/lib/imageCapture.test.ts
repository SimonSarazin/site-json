import { afterEach, describe, expect, it, vi } from "vitest";
import { CAPTURE_KEEP_BYTES, captureFiles, captureUrl, fitWidth, needsReencode, prepareCapture, withExtension } from "./imageCapture";

const file = (type: string, name = "capture") => new File(["x"], name, { type });

describe("imageCapture", () => {
  it("garde png, jpeg, webp et gif ; écarte le reste", () => {
    const files = [file("image/png"), file("image/gif"), file("image/svg+xml"), file("application/pdf"), file("image/webp")];
    expect(captureFiles(files).map((f) => f.type)).toEqual(["image/png", "image/gif", "image/webp"]);
    expect(captureFiles(null)).toEqual([]);
  });

  it("réencode une image trop large, trop lourde, ou un gif ; garde le reste", () => {
    expect(needsReencode({ type: "image/png", size: 200_000 }, 1280)).toBe(false);
    expect(needsReencode({ type: "image/png", size: 200_000 }, 2560)).toBe(true);
    expect(needsReencode({ type: "image/jpeg", size: CAPTURE_KEEP_BYTES + 1 }, 800)).toBe(true);
    expect(needsReencode({ type: "image/gif", size: 10_000 }, 300)).toBe(true);
  });

  it("ramène la largeur à 1920 px, proportions gardées", () => {
    expect(fitWidth(3840, 2160)).toEqual({ width: 1920, height: 1080 });
    expect(fitWidth(1024, 768)).toEqual({ width: 1024, height: 768 });
  });

  it("donne au nom l'extension du format envoyé", () => {
    expect(withExtension("Capture d’écran.png", "webp")).toBe("Capture d’écran.webp");
    expect(withExtension("anim.gif", "jpg")).toBe("anim.jpg");
    expect(withExtension("", "webp")).toBe("capture.webp");
  });

  it("lit le chemin relatif d'une capture contre le serveur ; une URL absolue reste telle quelle", () => {
    expect(captureUrl("/upload/communecter/actions/a1/c.png", "https://co.test")).toBe(
      "https://co.test/upload/communecter/actions/a1/c.png",
    );
    expect(captureUrl("https://cdn.test/c.png", "https://co.test")).toBe("https://cdn.test/c.png");
  });

  describe("prepareCapture", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("sans encodeur WebP : JPEG sur fond blanc, posé sous l'image", async () => {
      const steps: string[] = [];
      const context = {
        globalCompositeOperation: "source-over",
        fillStyle: "",
        drawImage: () => steps.push("draw"),
        fillRect: () => steps.push(`fill:${context.globalCompositeOperation}:${context.fillStyle}`),
      };
      // Comme Safari : le WebP demandé sort en PNG.
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => context,
        toBlob: (done: (blob: Blob) => void, type: string) => {
          steps.push(`encode:${type}`);
          done(new Blob(["x"], { type: type === "image/webp" ? "image/png" : type }));
        },
      };
      vi.stubGlobal("createImageBitmap", async () => ({ width: 2560, height: 1440, close: () => {} }));
      vi.stubGlobal("document", { createElement: () => canvas });
      vi.stubGlobal(
        "FileReader",
        class {
          result = "data:image/jpeg;base64,eA==";
          onload: (() => void) | null = null;
          readAsDataURL() {
            this.onload?.();
          }
        },
      );

      const prepared = await prepareCapture(file("image/png", "écran.png"));

      expect(steps).toEqual(["draw", "encode:image/webp", "fill:destination-over:#fff", "encode:image/jpeg"]);
      expect(prepared.name).toBe("écran.jpg");
    });
  });
});

import { describe, expect, it } from "vitest";
import { appleTouchIcon, installablePwa } from "./pwa";

const ICON_192 = { src: "/i/192.png", sizes: "192x192" };
const ICON_512 = { src: "/i/512.png", sizes: "512x512" };

describe("installablePwa", () => {
  it("rend le nom court et les icônes d'un bloc complet", () => {
    expect(installablePwa({ shortName: "MyTime", icons: [ICON_192, ICON_512] }, "Site")).toEqual({ shortName: "MyTime", icons: [ICON_192, ICON_512] });
  });

  // Mêmes cas que `buildWebManifest` (404) : le lien du manifeste ne doit pas être posé.
  it("ne rend rien si le manifeste ne sera pas servi", () => {
    expect(installablePwa(undefined, "Site")).toBeNull();
    expect(installablePwa({ shortName: "S" }, "Site")).toBeNull();
    expect(installablePwa({ shortName: "S", icons: null }, "Site")).toBeNull();
    expect(installablePwa({ shortName: "S", icons: [] }, "Site")).toBeNull();
    expect(installablePwa({ shortName: "S", icons: [null, "x", { src: "/a.png" }] }, "Site")).toBeNull();
  });

  it("écarte une icône mal formée sans écarter les autres", () => {
    expect(installablePwa({ shortName: "S", icons: [null, { sizes: "1x1" }, ICON_192] }, "Site")?.icons).toEqual([ICON_192]);
  });

  it("prend le titre du site sans nom court, comme le manifeste", () => {
    expect(installablePwa({ icons: [ICON_192] }, "Site")?.shortName).toBe("Site");
  });
});

describe("appleTouchIcon", () => {
  it("prend la plus petite icône `any` d'au moins 180 px", () => {
    expect(appleTouchIcon([ICON_512, ICON_192, { src: "/i/96.png", sizes: "96x96" }])).toBe(ICON_192.src);
  });

  it("ignore les icônes `maskable`, que iOS ne recadre pas", () => {
    expect(appleTouchIcon([{ ...ICON_192, purpose: "maskable" }, ICON_512])).toBe(ICON_512.src);
    expect(appleTouchIcon([{ ...ICON_192, purpose: "maskable" }])).toBeUndefined();
  });
});

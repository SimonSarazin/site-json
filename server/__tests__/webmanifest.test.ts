import { describe, expect, it } from "vitest";
import { buildWebManifest } from "../lib/webmanifest.js";

const icons = [
  { src: "/images/myTime/icon-192.png", sizes: "192x192" },
  { src: "/images/myTime/icon-maskable-512.png", sizes: "512x512", purpose: "maskable" },
];

describe("buildWebManifest", () => {
  it("ne sert rien pour un site sans bloc meta.pwa", () => {
    expect(buildWebManifest({ meta: { title: { fr: "Site" } } })).toBeNull();
    expect(buildWebManifest({ meta: { title: "Site", pwa: { shortName: "S", icons: [] } } })).toBeNull();
    expect(buildWebManifest(null)).toBeNull();
    // Config non revalidée à l'exécution : icônes absentes ou mal formées, mêmes cas que `installablePwa`.
    expect(buildWebManifest({ meta: { title: "Site", pwa: { shortName: "S" } } })).toBeNull();
    expect(buildWebManifest({ meta: { title: "Site", pwa: { shortName: "S", icons: [null, { src: "/a.png" }] } } })).toBeNull();
  });

  it("écarte une icône mal formée sans écarter les autres", () => {
    const m = buildWebManifest({ meta: { title: "Site", pwa: { shortName: "S", icons: [null, icons[0]] } } });
    expect(m?.icons).toEqual([{ ...icons[0], type: "image/png" }]);
  });

  it("dérive nom, langue et couleurs de meta, défauts du schéma réappliqués", () => {
    const m = buildWebManifest({
      meta: {
        title: { fr: "Mon temps", en: "My Time" },
        description: { fr: "Ton temps", en: "Your time" },
        defaultLang: "en",
        themeColor: "#1a1530",
        pwa: { shortName: "MyTime", icons },
      },
    });
    expect(m).toEqual({
      name: "My Time",
      short_name: "MyTime",
      description: "Your time",
      lang: "en",
      start_url: "/",
      scope: "/",
      display: "standalone",
      theme_color: "#1a1530",
      background_color: "#1a1530",
      icons: [
        { src: "/images/myTime/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/images/myTime/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    });
  });

  it("garde un fond d'écran de lancement distinct de la couleur de barre", () => {
    const m = buildWebManifest({ meta: { title: "T", themeColor: "#000", pwa: { shortName: "T", backgroundColor: "#111", display: "fullscreen", startUrl: "/app", icons } } });
    expect(m).toMatchObject({ background_color: "#111", theme_color: "#000", display: "fullscreen", start_url: "/app", lang: "fr" });
  });
});

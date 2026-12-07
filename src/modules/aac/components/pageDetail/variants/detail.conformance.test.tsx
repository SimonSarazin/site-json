// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { isValidElement, type ReactElement, Suspense } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { CommunDetailReadyVM } from "../../../hooks/useCommunDetailController";

/**
 * Conformité des interfaces de la fiche, paramétrée sur `AAC_DETAIL_VARIANTS.keys()`.
 * Pour chaque interface, avec un view-model complet :
 *  - la barre d'actions reçoit les props du contrôleur ;
 *  - financement (carte, besoins, cofinanceurs, réactions) ssi `funding !== null` ;
 *  - paliers, contributeurs, actualités et agenda ssi phase `project` ;
 *  - chaque bloc de prose et la galerie sont atteignables (ancre ou onglet) ;
 *  - chaque lien de la carte de financement mène à sa section.
 * Les blocs sont remplacés par des sondes qui notent leurs props.
 */

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => {} }));
vi.mock("react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

/** Les props reçues par chaque sonde, au dernier rendu. */
const received: Record<string, unknown> = {};
const probe = (name: string) => (props: Record<string, unknown>) => {
  received[name] = props;
  return <div data-testid={`probe-${name}`} />;
};

vi.mock("../CommunActionBar.tsx", () => ({ CommunActionBar: probe("action-bar") }));
vi.mock("../CommunHero.tsx", () => ({ CommunHero: probe("hero") }));
/** Les sections vers lesquelles la VRAIE carte de financement a des liens. */
const CARD_LINKS = ["besoins-financiers", "cofinanceurs", "objectifs"] as const;

// La sonde de la carte porte ses liens, par la même navigation que la vraie.
vi.mock("../CommunFinancingCard.tsx", async () => {
  const { useShowSection } = await import("../../../hooks/useCommunSectionNav");
  return {
    CommunFinancingCard: (props: Record<string, unknown>) => {
      received["funding-card"] = props;
      const showSection = useShowSection();
      return (
        <div data-testid="probe-funding-card">
          {CARD_LINKS.map((id) => (
            <button key={id} type="button" onClick={() => showSection(id)}>{`lien-${id}`}</button>
          ))}
        </div>
      );
    },
  };
});
vi.mock("../CommunReactionStats.tsx", () => ({ CommunReactionStats: probe("reactions") }));
vi.mock("../CommunFinancingSection.tsx", () => ({ CommunFinancingSection: probe("funding-section") }));
vi.mock("../CommunCofinancersTable.tsx", () => ({ CommunCofinancersTable: probe("cofinancers") }));
vi.mock("../CommunActionsSection.tsx", () => ({ CommunActionsSection: probe("actions") }));
// Paliers et actions en deux blocs : la liste des paliers tient lieu de « actions ».
vi.mock("../CommunActionsLists.tsx", () => ({
  CommunMilestonesList: probe("actions"),
  CommunActionsFeed: probe("actions-feed"),
}));
vi.mock("../CommunContributorsSection.tsx", () => ({ CommunContributorsSection: probe("contributors") }));
vi.mock("../CommunNewsSection.tsx", () => ({ CommunNewsSection: probe("news") }));
vi.mock("../CommunAgendaSection.tsx", () => ({ CommunAgendaSection: probe("agenda") }));
vi.mock("../CommunProse.tsx", () => ({ CommunProse: probe("prose") }));
vi.mock("../CommunContentSections.tsx", () => ({ GallerySection: probe("gallery") }));
vi.mock("../CommunTocNav.tsx", () => ({ CommunTocNav: () => <nav data-testid="toc" /> }));

// jsdom n'a pas d'IntersectionObserver ; une interface à sommaire en crée un.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const { AAC_DETAIL_VARIANTS } = await import("./registry");

const pack = (name: string) => ({ __pack: name });

/** Un view-model PRÊT et complet : commun financé, projet lié, deux blocs de prose, une galerie. */
function makeVM(overrides: Partial<CommunDetailReadyVM> = {}): CommunDetailReadyVM {
  return {
    status: "ready",
    seo: { title: "Commun", description: "", image: null, path: "/aac/commun/a1" },
    hero: pack("hero"),
    summary: {
      card: {
        id: "a1",
        title: "Commun",
        hasTitle: true,
        description: "",
        tags: ["tag"],
        maturity: null,
        imageUrl: null,
        funds: [],
        totalRequested: 0,
        totalFunded: 0,
        progressPercent: 0,
        hasFundingRequest: false,
        usersCount: 0,
        interestCount: 0,
        isSelected: null,
        usage: { categories: [], subs: [], bySub: {} },
        project: null,
        createdAt: 0,
        updatedAt: 0,
      },
      longDescription: "",
      usageLabels: {},
    },
    funding: {
      card: pack("funding-card"),
      reactions: pack("reactions"),
      section: pack("funding-section"),
      cofinancers: pack("cofinancers"),
    },
    objectives: {
      phase: "project",
      actions: pack("actions"),
      contributors: pack("contributors"),
      news: pack("news"),
      agenda: pack("agenda"),
    },
    prose: [
      { id: "modele", title: "Modèle économique", icon: "layers", paragraphs: ["Un modèle"] },
      { id: "equipe", title: "Équipe", paragraphs: ["Une équipe"] },
    ],
    isProseLoading: false,
    gallery: { images: [{ src: "http://b/a.jpg", alt: "a.jpg" }] },
    demoBlocks: false,
    impact: { items: [{ id: "people", value: 3 }], isLoading: false },
    actions: pack("action-bar"),
    discussion: { answerId: "a1", communTitle: "Commun", scopeEntity: null },
    overlays: { edit: null, editDiscussions: null, milestones: {} },
    ...overrides,
  } as unknown as CommunDetailReadyVM;
}

async function renderVariant(key: string, vm: CommunDetailReadyVM) {
  await act(async () => {
    await AAC_DETAIL_VARIANTS.preload(key);
  });
  const View = AAC_DETAIL_VARIANTS.get(key);
  await act(async () => {
    render(
      <Suspense fallback={<div data-testid="suspended" />}>
        <View vm={vm} />
      </Suspense>
    );
  });
  await waitFor(() => expect(screen.queryByTestId("suspended")).toBeNull());
}

/** Les onglets de l'interface, s'il y en a — activés comme Radix l'attend (`mousedown`). */
function tabs(): HTMLElement[] {
  return screen.queryAllByRole("tab");
}

/** `found()` devient vrai d'emblée, ou après l'activation d'UN des onglets. */
function reachable(found: () => boolean): boolean {
  if (found()) return true;
  for (const tab of tabs()) {
    act(() => {
      fireEvent.mouseDown(tab, { button: 0 });
    });
    if (found()) return true;
  }
  return false;
}

/** Ni d'emblée, ni derrière aucun onglet. */
function nowhere(found: () => boolean): boolean {
  return !reachable(found);
}

const byTestId = (id: string) => () => screen.queryByTestId(id) !== null;
const byAnchor = (id: string) => () => document.getElementById(id) !== null;

/** Les éléments sur lesquels `scrollIntoView` a été appelé — jsdom ne l'implémente pas. */
const scrolled: Element[] = [];

beforeEach(() => {
  for (const k of Object.keys(received)) delete received[k];
  scrolled.length = 0;
  Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
    scrolled.push(this);
  });
});
afterEach(cleanup);

describe.each(AAC_DETAIL_VARIANTS.keys())("interface de fiche « %s »", (key) => {
  it("l'adresse externe du commun est rendue, ou confiée au héros", async () => {
    const externalLink = { href: "https://opaga.fr", label: "opaga.fr" };
    await renderVariant(key, makeVM({ hero: { externalLink } as never }));

    const link = screen.queryByRole("link", { name: /opaga\.fr/ });
    const hero = received["hero"] as { externalLink?: unknown } | undefined;
    expect(link?.getAttribute("href") ?? hero?.externalLink).toEqual(link ? externalLink.href : externalLink);
  });

  it("la barre d'actions reçoit les props du contrôleur", async () => {
    const vm = makeVM();
    await renderVariant(key, vm);

    expect(screen.getByTestId("probe-action-bar")).toBeTruthy();
    // `toMatchObject` : l'interface y ajoute `discussion`, le bouton de l'espace rendu depuis `vm.discussion`.
    expect(received["action-bar"]).toMatchObject(vm.actions);
  });

  it("l'espace de discussion est rendu en tête des actions, avec le paquet du contrôleur", async () => {
    const vm = makeVM();
    await renderVariant(key, vm);

    // La barre est une sonde : elle ne rend pas ses enfants. On lit l'élément qu'elle a reçu.
    const bar = received["action-bar"] as { discussion?: ReactElement<Record<string, unknown>> };
    expect(isValidElement(bar.discussion)).toBe(true);
    expect(bar.discussion!.props).toMatchObject(vm.discussion);
    // `key` = le commun : d'un commun à l'autre, le bouton et sa modale repartent de zéro.
    expect(bar.discussion!.key).toBe(vm.discussion.answerId);
  });

  it("financement déclaré : les trois blocs sont atteignables, avec leurs props", async () => {
    const vm = makeVM();
    await renderVariant(key, vm);

    for (const [probeName, field] of [
      ["funding-card", "card"],
      ["funding-section", "section"],
      ["cofinancers", "cofinancers"],
    ] as const) {
      expect(reachable(byTestId(`probe-${probeName}`)), `${probeName} introuvable`).toBe(true);
      // `toMatchObject` : une interface peut AJOUTER des props de présentation
      // (`layout`, `secondaryAction`), jamais changer celles du contrôleur.
      expect(received[probeName]).toMatchObject(vm.funding?.[field] ?? {});
    }
  });

  it("réactions rendues à part : avec le paquet du contrôleur", async () => {
    const vm = makeVM();
    await renderVariant(key, vm);

    if (!reachable(byTestId("probe-reactions"))) return; // rendues par la carte elle-même
    expect(received.reactions).toMatchObject(vm.funding!.reactions);
  });

  it("sans étape de financement : aucun des trois blocs, nulle part", async () => {
    await renderVariant(key, makeVM({ funding: null }));

    for (const probeName of ["funding-card", "funding-section", "cofinancers", "reactions"]) {
      expect(nowhere(byTestId(`probe-${probeName}`)), `${probeName} rendu sans financement`).toBe(true);
    }
  });

  it("phase projet : paliers et contributeurs atteignables", async () => {
    const vm = makeVM();
    await renderVariant(key, vm);

    expect(reachable(byTestId("probe-actions"))).toBe(true);
    expect(reachable(byTestId("probe-contributors"))).toBe(true);
    if (vm.objectives.phase !== "project") throw new Error("vm de test hors phase projet");
    // Les listes reçoivent le paquet entier, plus le filtre par palier.
    expect(received.actions).toMatchObject(vm.objectives.actions);
    // Liste des actions à part : mêmes props que les paliers.
    if (reachable(byTestId("probe-actions-feed"))) expect(received["actions-feed"]).toMatchObject(vm.objectives.actions);
  });

  it("sans projet lié, ou phase en résolution : ni paliers, ni contributeurs", async () => {
    await renderVariant(key, makeVM({ objectives: { phase: "none" } }));
    expect(nowhere(byTestId("probe-actions"))).toBe(true);
    expect(nowhere(byTestId("probe-actions-feed"))).toBe(true);
    expect(nowhere(byTestId("probe-contributors"))).toBe(true);
    cleanup();

    await renderVariant(key, makeVM({ objectives: { phase: "unresolved", isProjectPhase: true } }));
    expect(nowhere(byTestId("probe-actions"))).toBe(true);
    expect(nowhere(byTestId("probe-actions-feed"))).toBe(true);
    expect(nowhere(byTestId("probe-contributors"))).toBe(true);
  });

  it("actualités et agenda rendus : avec les props du contrôleur, et seulement en phase projet", async () => {
    const vm = makeVM();
    await renderVariant(key, vm);

    if (!reachable(byTestId("probe-news"))) return; // interface sans actualités ni agenda
    expect(reachable(byTestId("probe-agenda"))).toBe(true);
    if (vm.objectives.phase !== "project") throw new Error("vm de test hors phase projet");
    expect(received.news).toEqual(vm.objectives.news);
    expect(received.agenda).toEqual(vm.objectives.agenda);
    cleanup();

    for (const objectives of [{ phase: "none" }, { phase: "unresolved", isProjectPhase: true }] as const) {
      await renderVariant(key, makeVM({ objectives }));
      expect(nowhere(byTestId("probe-news")), `actualités en phase ${objectives.phase}`).toBe(true);
      expect(nowhere(byTestId("probe-agenda")), `agenda en phase ${objectives.phase}`).toBe(true);
      cleanup();
    }
  });

  it("chaque bloc de prose est atteignable par son ancre", async () => {
    const vm = makeVM();
    await renderVariant(key, vm);

    for (const block of vm.prose) {
      expect(reachable(byAnchor(block.id)), `bloc « ${block.id} » introuvable`).toBe(true);
    }
  });

  it("chaque lien de la carte de financement mène à sa section", async () => {
    await renderVariant(key, makeVM());
    expect(reachable(byTestId("probe-funding-card"))).toBe(true);

    for (const id of CARD_LINKS) {
      scrolled.length = 0;
      fireEvent.click(screen.getByRole("button", { name: `lien-${id}` }));
      expect(scrolled.map((el) => el.id), `lien « ${id} »`).toEqual([id]);
      expect(document.getElementById(id), `ancre « ${id} » absente après le clic`).not.toBeNull();
    }
  });

  it("la galerie est atteignable si le site en déclare une, absente sinon", async () => {
    await renderVariant(key, makeVM());
    expect(reachable(byTestId("probe-gallery"))).toBe(true);
    cleanup();

    await renderVariant(key, makeVM({ gallery: null }));
    expect(nowhere(byTestId("probe-gallery"))).toBe(true);
  });

  it("sans `demoBlocks` : aucun contenu de démonstration, nulle part", async () => {
    await renderVariant(key, makeVM());

    expect(nowhere(() => document.querySelector("[data-demo-notice]") !== null)).toBe(true);
  });
});

describe("interface « editorial » — contenu de démonstration", () => {
  const demoTabs = () =>
    ["editorial.detail.tabs.maturation", "editorial.detail.tabs.cooperations"].filter(
      (label) => screen.queryByText(label) !== null
    );

  it("`demoBlocks` coupé : ni onglet Maturation ni onglet Coopérations", async () => {
    await renderVariant("editorial", makeVM());

    expect(demoTabs()).toEqual([]);
  });

  it("`demoBlocks` allumé : onglets et blocs marqués « Exemple »", async () => {
    await renderVariant("editorial", makeVM({ demoBlocks: true }));

    expect(demoTabs()).toHaveLength(2);
    expect(document.querySelector("[data-demo-notice]")).not.toBeNull();
  });

  it("indicateurs d'impact réels, sans `demoBlocks` ni bandeau « Exemple »", async () => {
    await renderVariant("editorial", makeVM());

    expect(screen.getByText("editorial.detail.impactIndicators.people")).toBeTruthy();
    const bloc = document.getElementById("impact");
    expect(bloc).not.toBeNull();
    expect(bloc!.querySelector("[data-demo-notice]")).toBeNull();
  });

  it("aucun indicateur : le bloc reste, avec son message", async () => {
    await renderVariant("editorial", makeVM({ impact: { items: [], isLoading: false } }));

    expect(screen.getByText("editorial.detail.impactIndicators.empty")).toBeTruthy();
  });

  it("sans projet lié, `demoBlocks` coupé : l'onglet Communauté n'est pas vide", async () => {
    await renderVariant("editorial", makeVM({ objectives: { phase: "none" } }));

    expect(reachable(() => screen.queryByText("editorial.detail.noProjectCommunity") !== null)).toBe(true);
  });
});

describe("interface « editorial » — filtrer sur un jalon montre ses actions", () => {
  type MilestoneListProps = { onSelectMilestone: (itemId: string | null) => void };

  /** Onglet « Passage à l'action » ouvert, haut de la section « Actions » à `top` px du haut de l'écran. */
  async function ouvrir(top: number) {
    await renderVariant("editorial", makeVM());
    act(() => {
      fireEvent.mouseDown(screen.getByRole("tab", { name: "editorial.detail.tabs.action" }), { button: 0 });
    });
    const actions = document.getElementById("actions")!;
    actions.getBoundingClientRect = () => ({ top }) as DOMRect;
    return actions;
  }
  const choisir = (itemId: string | null) =>
    act(() => {
      (received.actions as MilestoneListProps).onSelectMilestone(itemId);
    });

  it("actions hors de vue (sous les jalons) : le filtre est posé et la page y défile", async () => {
    const actions = await ouvrir(window.innerHeight + 400);
    choisir("it1");

    expect((received["actions-feed"] as { milestoneFilter: string | null }).milestoneFilter).toBe("it1");
    expect(scrolled).toEqual([actions]);
  });

  it("actions déjà visibles (carte collée en haut) : pas de défilement", async () => {
    await ouvrir(96);
    choisir("it1");

    expect(scrolled).toEqual([]);
  });

  it("désélectionner un jalon ne fait pas défiler", async () => {
    await ouvrir(window.innerHeight + 400);
    choisir(null);

    expect(scrolled).toEqual([]);
  });
});

describe("registre des interfaces de fiche", () => {
  it("une clé inconnue retombe sur l'interface par défaut", () => {
    expect(AAC_DETAIL_VARIANTS.get("nexistepas")).toBe(AAC_DETAIL_VARIANTS.get("default"));
  });
});

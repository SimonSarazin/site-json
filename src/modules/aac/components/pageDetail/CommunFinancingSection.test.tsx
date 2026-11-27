// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";
import type { AacResolvedConfig } from "../../types";
import type { CommunObjectivesController } from "./CommunMilestoneDialogs";

/**
 * « Besoins financiers » sur la fiche d'un commun (review MR 53, lot 2).
 *
 * Le contrôleur est un STUB : ses handlers et ses permissions n'entrent pas
 * dans ce qui est vérifié ici — seul le rendu de la liste des paliers l'est.
 */

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, fallback?: string, params?: Record<string, unknown>) => {
    const base = fallback ?? key;
    if (!params) return base;
    return Object.entries(params).reduce((acc, [k, v]) => acc.replace(`{{${k}}}`, String(v)), base);
  },
}));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => {} }));

let depenses: Array<Record<string, unknown>> = [];
const useCommunRawDepenses = vi.fn(() => ({ data: depenses }));
vi.mock("@/modules/aac/hooks/useCommunRawDepenses", () => ({
  useCommunRawDepenses: (...args: unknown[]) => useCommunRawDepenses(...(args as [])),
}));

const { CommunFinancingSection } = await import("./CommunFinancingSection");

function makeConfig(depenseStepKey: string | null): AacResolvedConfig {
  return {
    formId: "f1",
    configId: null,
    aapType: "aac",
    steps: [],
    roles: { depenseStepKey, evalStepKey: null, evalStepKeyFound: null, financementStepKey: null, suiviStepKey: null },
    criteria: [],
    criteriaSource: "none",
    gates: {
      active: true,
      onlyMemberAccess: false,
      oneAnswerPerPers: false,
      canReadOtherAnswers: false,
      showAnswers: false,
      coremu: true,
      anyOnewithLinkCanAnswer: false,
    },
    campaigns: [],
    typeCoFinancer: null,
  };
}

let retractStateFor: (fund: { finkey?: string }, depenseName: string) => unknown = () => null;
const openRetract = vi.fn();
let depenseInProgress: (item: { milestoneId?: string }) => boolean = () => false;
let showDepenseProgress = false;
let canDeleteMilestone: (args: { hasTransactions?: boolean }) => boolean = () => false;

/** Le strict nécessaire du contrôleur pour rendre la liste — aucun droit de gestion. */
function makeCtrl(): CommunObjectivesController {
  return {
    resolvedAnswerId: "a1",
    pledgeRetraction: {
      stateFor: (fund: { finkey?: string }, depenseName: string) => retractStateFor(fund, depenseName),
      open: openRetract,
      depenseInProgress: (item: { milestoneId?: string }) => depenseInProgress(item),
      showDepenseProgress,
    },
    cagnottePerms: {
      canCreateMilestone: false,
      canEditMilestone: () => false,
      canCloseMilestone: () => false,
      canDeleteMilestone: (args: { hasTransactions?: boolean }) => canDeleteMilestone(args),
      // Restauration d'un palier clos (lot 2, G6/H7) : le composant la consulte aussi.
      canRestoreMilestone: () => false,
    },
    openCreateMilestoneModal: vi.fn(),
    openEditMilestoneModal: vi.fn(),
    handleCloseMilestone: vi.fn(),
    handleRestoreMilestone: vi.fn(),
    handleDeleteMilestone: vi.fn(),
    loadingIds: { deletingItemId: "", closingItemId: "", restoringItemId: "" },
  } as unknown as CommunObjectivesController;
}

function renderSection(over: Partial<Parameters<typeof CommunFinancingSection>[0]> = {}) {
  return render(
    <LocalizationProvider>
      <CommunFinancingSection
        formData={{ id: "f1", name: "Appel", inputs: {} } as never}
        aacConfig={makeConfig("etapeA")}
        funding={null}
        ctrl={makeCtrl()}
        {...over}
      />
    </LocalizationProvider>,
  );
}

beforeEach(() => {
  depenses = [];
  useCommunRawDepenses.mockClear();
  retractStateFor = () => null;
  openRetract.mockClear();
  depenseInProgress = () => false;
  showDepenseProgress = false;
  canDeleteMilestone = () => false;
});

describe("CommunFinancingSection — l'étape des dépenses est celle que la page a résolue (M13)", () => {
  it("passe `roles.depenseStepKey` à `useCommunRawDepenses`, jamais `aapStep1` en dur", () => {
    renderSection({ aacConfig: makeConfig("etapeA") });
    expect(useCommunRawDepenses).toHaveBeenCalledWith("a1", "etapeA");
  });
});

describe("CommunFinancingSection — un palier clos est marqué comme tel (M17)", () => {
  /**
   * La carte et la table des cofinanceurs excluent les paliers clos de leurs
   * totaux ; la liste, elle, les gardait sans aucun marqueur — le lecteur
   * additionnait « 900 € / 900 € » absents du « 0 € sur 100 € » annoncé au-dessus.
   * Le palier reste listé (c'est là qu'on le restaure), mais badgé.
   */
  it("badge « clos » sur le palier `include: false`, aucun sur le palier ouvert", () => {
    depenses = [
      { poste: "Ouvert", priceInt: 100 },
      { poste: "Clos", priceInt: 900, include: false, financer: [{ id: "u1", amount: 900 }] },
    ];
    renderSection();

    // Le palier clos est rangé sous les paliers en cours, masqué jusqu'au clic.
    expect(screen.getByText("Ouvert")).toBeTruthy();
    expect(screen.queryByText("Clos")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "detail.objectives.closedToggle.show" }));
    expect(screen.getByText("Clos")).toBeTruthy();
    const badges = screen.getAllByText("detail.objectives.closedBadge");
    expect(badges).toHaveLength(1);
    // Le badge est dans la carte du palier CLOS, pas dans celle du palier ouvert.
    expect(badges[0].closest("button")?.textContent).toContain("Clos");
    expect(badges[0].closest("button")?.textContent).not.toContain("Ouvert");
  });
});

describe("CommunFinancingSection — rendu `list` (interface editorial)", () => {
  const PAYE = { logs: [{ amount: 300, confirmation: "validated" }] };

  it("une ligne par dépense ; le clic révèle l'historique de ses financements", () => {
    depenses = [
      { poste: "Local", priceInt: 1000, financer: [{ id: "r1", name: "Région", amount: 300, payment: PAYE }] },
      { poste: "Site web", priceInt: 250 },
    ];
    renderSection({ layout: "list" });

    const local = screen.getByRole("button", { name: /Local/ });
    expect(local.textContent).toMatch(/1\D?000/);
    expect(local.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Région")).toBeNull();

    fireEvent.click(local);

    expect(local.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Région")).toBeTruthy();
    expect(screen.getByText("detail.objectives.paid")).toBeTruthy();
  });

  it("sans financement, le panneau le dit", () => {
    depenses = [{ poste: "Site web", priceInt: 250 }];
    renderSection({ layout: "list" });

    fireEvent.click(screen.getByRole("button", { name: /Site web/ }));

    expect(screen.getByText("detail.objectives.noFundingYet")).toBeTruthy();
  });

  it("badge « clos » sur la seule dépense close, exclue du total", () => {
    depenses = [
      { poste: "Ouvert", priceInt: 100 },
      { poste: "Autre", priceInt: 250 },
      { poste: "Clos", priceInt: 900, include: false },
    ];
    renderSection({ layout: "list" });
    fireEvent.click(screen.getByRole("button", { name: "detail.financing.closedToggle.show" }));

    const badges = screen.getAllByText("detail.objectives.closedBadge");
    expect(badges).toHaveLength(1);
    expect(badges[0].closest("button")?.textContent).toContain("Clos");
    const total = screen.getByText("detail.financing.expensesTotal").closest("p");
    expect(total?.textContent).toMatch(/350/);
  });

  it("dépenses closes masquées par défaut, sous le total ; le bouton les affiche", () => {
    depenses = [
      { poste: "Ouvert", priceInt: 100 },
      { poste: "Clos", priceInt: 900, include: false },
    ];
    renderSection({ layout: "list" });

    expect(screen.queryByText("Clos")).toBeNull();
    const total = screen.getByText("detail.financing.expensesTotal").closest("p")!;
    expect(total.textContent).toMatch(/100/);

    const bascule = screen.getByRole("button", { name: "detail.financing.closedToggle.show" });
    expect(bascule.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(bascule);

    expect(bascule.getAttribute("aria-expanded")).toBe("true");
    expect(bascule.textContent).toBe("detail.financing.closedToggle.hide");
    const clos = screen.getByText("Clos");
    expect(total.compareDocumentPosition(clos) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(total.textContent).toMatch(/100/);
  });
});

describe("CommunFinancingSection — description du palier", () => {
  const toggleOf = (title: string) => screen.getByText(title).closest("button") as HTMLButtonElement;
  const panelOf = (title: string) =>
    document.getElementById(toggleOf(title).getAttribute("aria-controls") ?? "") as HTMLElement;

  beforeEach(() => {
    depenses = [
      { poste: "Avec", priceInt: 100, description: "Achat du matériel" },
      { poste: "Sans", priceInt: 200, description: "  " },
    ];
  });

  it("replié : aperçu sous le titre, tronqué et hors du nom accessible du bouton", () => {
    renderSection();

    const preview = screen.getByText("Achat du matériel");
    expect(toggleOf("Avec").contains(preview)).toBe(true);
    expect(preview.getAttribute("aria-hidden")).toBe("true");
    expect(preview.className).toContain("line-clamp-2");
    // `display: block` annulerait le `-webkit-box` dont dépend la troncature.
    expect(preview.className).not.toMatch(/\bblock\b/);
  });

  it("déplié : texte complet dans le panneau que contrôle le bouton, plus dans le bouton", () => {
    renderSection();
    fireEvent.click(toggleOf("Avec"));

    const full = screen.getByText("Achat du matériel");
    expect(toggleOf("Avec").contains(full)).toBe(false);
    expect(panelOf("Avec").contains(full)).toBe(true);
    expect(full.getAttribute("aria-hidden")).toBeNull();
  });

  it("description vide : ni aperçu ni paragraphe dans le panneau", () => {
    renderSection();

    // Libellé du palier + titre, rien d'autre.
    expect(screen.getByText("Sans").parentElement?.children).toHaveLength(2);
    expect(screen.getByText("Avec").parentElement?.children).toHaveLength(3);

    fireEvent.click(toggleOf("Sans"));
    expect(panelOf("Sans").querySelector("p")).toBeNull();
  });
});

/**
 * Un fil de discussion par palier (parité de « Commenter » sur chaque carte de la liste des
 * dépenses du legacy). La section ne connaît pas l'espace de discussion : elle demande le bouton à
 * la page, en lui donnant ce qui désigne le fil — la CLÉ de la ligne dans le document.
 */
describe("CommunFinancingSection — le bouton de discussion d'un palier", () => {
  const bouton = vi.fn(({ lineKey, name }: { lineKey: string; name: string }) => (
    <button type="button" data-discussion-de={lineKey}>{`discuter:${name}`}</button>
  ));
  const demandes = () => bouton.mock.calls.map(([palier]) => palier);
  const bascule = (titre: string) => screen.getByText(titre).closest("button") as HTMLButtonElement;
  // La fiche lit ici ses dépenses à `aapStep1` : la liste que l'espace de discussion connaît. Et le
  // contrôleur porte le DOCUMENT des dépenses, comme en vrai : c'est en lui que se lit la clé.
  const avecDocument = (document: unknown) => ({ ...makeCtrl(), depensesDocument: document }) as unknown as CommunObjectivesController;
  const monter = (over: Partial<Parameters<typeof CommunFinancingSection>[0]> = {}) =>
    renderSection({
      aacConfig: makeConfig("aapStep1"), renderMilestoneDiscussion: bouton,
      ctrl: avecDocument([{ poste: "Local" }, { poste: "Matériel" }]), ...over,
    });

  beforeEach(() => {
    bouton.mockClear();
    depenses = [{ poste: "Local", priceInt: 100 }, { poste: "Matériel", priceInt: 200 }];
  });

  it("demande à la page le bouton de CHAQUE palier, par la clé de sa ligne et par son nom", () => {
    monter();
    expect(demandes()).toEqual([{ lineKey: "0", name: "Local" }, { lineKey: "1", name: "Matériel" }]);
  });

  /**
   * Une position n'est pas une clé (revue du 16/10) : retomber sur elle inventait la clé que
   * `depenseKey.ts` interdit — et un palier pouvait ouvrir le fil d'une AUTRE dépense. Sans clé
   * lisible au document, pas de bouton.
   */
  it("document pas encore là : aucun bouton — la position ne vaut pas clé", () => {
    monter({ ctrl: makeCtrl() });
    expect(demandes()).toEqual([]);
  });

  it("un palier dont la position manque au document n'a pas de bouton ; les autres, si", () => {
    depenses = [{ poste: "Local", priceInt: 100 }, { poste: "Matériel", priceInt: 200 }, { poste: "Transport", priceInt: 50 }];
    monter({ ctrl: avecDocument([{ poste: "Local" }, { poste: "Matériel" }]) });
    expect(demandes()).toEqual([{ lineKey: "0", name: "Local" }, { lineKey: "1", name: "Matériel" }]);
  });

  it("la clé se lit dans le DOCUMENT : des dépenses en objet à clés creuses ne se numérotent pas par position", () => {
    const ctrl = { ...makeCtrl(), depensesDocument: { "0": { poste: "Local" }, "3": { poste: "Matériel" } } } as unknown as CommunObjectivesController;
    monter({ ctrl });
    expect(demandes()).toEqual([{ lineKey: "0", name: "Local" }, { lineKey: "3", name: "Matériel" }]);
  });

  it("un tableau à trou garde ses rangs : la ligne d'après un trou ne recule pas", () => {
    depenses = [{ poste: "Local", priceInt: 100 }, {}, { poste: "Matériel", priceInt: 200 }];
    const ctrl = { ...makeCtrl(), depensesDocument: [{ poste: "Local" }, null, { poste: "Matériel" }] } as unknown as CommunObjectivesController;
    monter({ ctrl });
    expect(demandes().map(palier => palier.lineKey)).toEqual(["0", "1", "2"]);
  });

  it("le pose dans l'en-tête de la carte, HORS du bouton qui la déplie — un bouton ne s'imbrique pas dans un autre", () => {
    monter();
    const discuter = screen.getByText("discuter:Local");
    expect(bascule("Local").contains(discuter)).toBe(false);
    expect(discuter.closest("[data-milestone-discussion-slot]")).not.toBeNull();
    // Même ligne d'en-tête : l'emplacement est le voisin immédiat du bouton qui déplie.
    expect(discuter.closest("[data-milestone-discussion-slot]")!.previousElementSibling).toBe(bascule("Local"));
  });

  it("cliquer « discuter » ne déplie pas la carte, et la déplier ne retire pas le bouton", () => {
    monter();
    fireEvent.click(screen.getByText("discuter:Local"));
    expect(bascule("Local").getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(bascule("Local"));
    expect(bascule("Local").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("discuter:Local")).toBeTruthy();
  });

  it("sans étape résolue, c'est `aapStep1` : le bouton est demandé", () => {
    monter({ aacConfig: makeConfig(null) });
    expect(demandes().map(palier => palier.lineKey)).toEqual(["0", "1"]);
  });

  it("dépenses lues à une AUTRE étape : aucun bouton n'est demandé — par la clé seule, il ouvrirait le fil d'une autre ligne", () => {
    monter({ aacConfig: makeConfig("etapeA") });
    expect(bouton).not.toHaveBeenCalled();
    for (const emplacement of document.querySelectorAll("[data-milestone-discussion-slot]")) {
      expect(emplacement.childNodes).toHaveLength(0);
    }
    // … et la liste, elle, s'affiche toujours.
    expect(screen.getByText("Local")).toBeTruthy();
  });

  it("l'emplacement réservé suit la taille du bouton : étroit sous 80 rem, large au-delà", () => {
    monter();
    const classes = document.querySelector("[data-milestone-discussion-slot]")!.className.split(/\s+/);
    const reserve = "group-has-[[data-milestone-discussion-slot]:not(:empty)]/paliers:";
    expect(classes).toContain(`sm:${reserve}min-w-20`);
    expect(classes).toContain(`xl:${reserve}min-w-40`);
    expect(classes).not.toContain(`sm:${reserve}min-w-40`);
  });

  it.each([
    ["la page n'en demande pas", undefined],
    ["le bouton n'a rien à montrer", () => null],
  ])("quand %s, l'emplacement reste VIDE — c'est ce qui le fait s'effacer", (_cas, rendu) => {
    renderSection({ aacConfig: makeConfig("aapStep1"), renderMilestoneDiscussion: rendu });
    const emplacements = [...document.querySelectorAll("[data-milestone-discussion-slot]")];
    expect(emplacements).toHaveLength(2);
    for (const emplacement of emplacements) {
      expect(emplacement.childNodes).toHaveLength(0);
      expect(emplacement.className).toContain("empty:hidden");
    }
  });

  it("rendu `list` : le bouton se pose sous la ligne, HORS du bouton qui la déplie", () => {
    monter({ layout: "list" });
    const discuter = screen.getByText("discuter:Local");
    expect(bascule("Local").contains(discuter)).toBe(false);
    expect(discuter.closest("[data-milestone-discussion-slot]")!.previousElementSibling).toBe(bascule("Local"));
  });

  /**
   * L'interface editorial passe TOUJOURS un élément : c'est le bouton qui décide, au rendu, s'il a
   * quelque chose à montrer (`CommunMilestoneDiscussionButton` rend `null` sans fil, ou sans message
   * ni session). L'emplacement est alors vide dans le DOM ; sans `empty:hidden`, il laissait sa marge
   * sous chaque ligne de dépense.
   */
  it("rendu `list` : un bouton qui ne rend rien laisse un emplacement VIDE, qui s'efface", () => {
    const Rien = () => null;
    monter({ layout: "list", renderMilestoneDiscussion: () => <Rien /> });
    const emplacements = [...document.querySelectorAll("[data-milestone-discussion-slot]")];
    expect(emplacements).toHaveLength(2);
    for (const emplacement of emplacements) {
      expect(emplacement.childNodes).toHaveLength(0);
      expect(emplacement.className).toContain("empty:hidden");
    }
  });
});

describe("CommunFinancingSection — retrait d'une promesse", () => {
  const demande = { answerId: "a1", depenseKey: "0", financerId: "u1", finkey: "a-1", financerName: "Alice", amount: 200, depenseName: "Local" };
  const retirer = () => screen.queryAllByRole("button", { name: "PledgeRetract.aria" });

  beforeEach(() => {
    depenses = [{
      poste: "Local",
      priceInt: 1000,
      financer: [
        { id: "u1", name: "Alice", amount: 200, finkey: "a-1", payment: { logs: [] } },
        { id: "r1", name: "Région", amount: 300, finkey: "a-2", payment: { logs: [{ amount: 300, confirmation: "validated" }] } },
      ],
    }];
  });

  it("rendu `cards` : « Retirer » sur la seule ligne que le contrôleur accepte, qui ouvre la confirmation", () => {
    const vus: Array<[string | undefined, string]> = [];
    retractStateFor = (fund, depenseName) => {
      vus.push([fund.finkey, depenseName]);
      return fund.finkey === "a-1" ? { request: demande, paymentInProgress: false } : null;
    };
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: /Local/ }));

    expect(vus).toEqual(expect.arrayContaining([["a-1", "Local"], ["a-2", "Local"]]));
    expect(retirer()).toHaveLength(1);
    fireEvent.click(retirer()[0]);
    expect(openRetract).toHaveBeenCalledWith(demande);
  });

  it("rendu `list` : même bouton, à côté du montant", () => {
    retractStateFor = (fund) => (fund.finkey === "a-1" ? { request: demande, paymentInProgress: false } : null);
    renderSection({ layout: "list" });
    fireEvent.click(screen.getByRole("button", { name: /Local/ }));

    expect(retirer()).toHaveLength(1);
    fireEvent.click(retirer()[0]);
    expect(openRetract).toHaveBeenCalledWith(demande);
  });

  it("aucune ligne retirable : aucun bouton", () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: /Local/ }));

    expect(screen.getByText("Alice")).toBeTruthy();
    expect(retirer()).toHaveLength(0);
  });

  it.each(["cards", "list"] as const)("paiement en cours (rendu `%s`) : signalé à la place du statut, sans bouton", (layout) => {
    retractStateFor = (fund) => (fund.finkey === "a-1" ? { request: demande, paymentInProgress: true } : null);
    renderSection({ layout });
    fireEvent.click(screen.getByRole("button", { name: /Local/ }));

    expect(screen.getByText("PledgeRetract.inProgress")).toBeTruthy();
    expect(screen.queryAllByText("detail.objectives.pledged")).toHaveLength(0);
    expect(retirer()).toHaveLength(0);
  });
});

describe("CommunFinancingSection — contribution en cours sur un palier", () => {
  const supprimer = () => screen.queryAllByRole("button", { name: /MilestoneManageActions\.delete/ });

  beforeEach(() => {
    depenses = [
      { poste: "Local", priceInt: 1000, milestone: "m1" },
      { poste: "Matériel", priceInt: 500, milestone: "m2" },
    ];
    depenseInProgress = (item) => item.milestoneId === "m1";
  });

  it.each(["cards", "list"] as const)("rendu `%s` : le palier visé porte « Paiement en cours » dans son en-tête", (layout) => {
    showDepenseProgress = true;
    renderSection({ layout });

    expect(screen.getAllByText("PledgeRetract.inProgress")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Local/ }).textContent).toContain("PledgeRetract.inProgress");
  });

  it("clé du site inactive : rien n'est signalé", () => {
    renderSection();

    expect(screen.queryAllByText("PledgeRetract.inProgress")).toHaveLength(0);
  });

  it.each(["cards", "list"] as const)("rendu `%s` : « Supprimer » disparaît du palier visé, même clé inactive", (layout) => {
    canDeleteMilestone = ({ hasTransactions }) => hasTransactions !== true;
    renderSection({ layout });

    expect(supprimer()).toHaveLength(1);
  });
});

describe("CommunFinancingSection — frise des paliers (rendu `list`)", () => {
  const MILESTONES = [
    { milestoneId: "m1", startDate: "2026-01-01", endDate: "2026-01-10" },
    { milestoneId: "m2", startDate: "2026-01-11", endDate: "2026-01-20" },
    { milestoneId: "m3", startDate: "2025-01-01", endDate: "2025-02-01" },
  ];
  const gestionnaire = (over: Record<string, unknown> = {}) =>
    ({ ...makeCtrl(), canManageActions: true, projectEntity: { serverData: { oceco: { milestones: MILESTONES } } }, ...over }) as unknown as CommunObjectivesController;
  const frises = () => document.querySelectorAll("[data-milestone-span-strip]");

  beforeEach(() => {
    depenses = [
      { milestone: "m1", poste: "Local", priceInt: 100, date: "2025-12-01T10:00:00Z" },
      { milestone: "m2", poste: "Matériel", priceInt: 200, date: "2025-12-01T10:00:00Z" },
      { milestone: "m9", poste: "Sans dates", priceInt: 50, date: "2025-12-01T10:00:00Z" },
    ];
  });

  it("une frise par palier daté, aucune sur le palier sans ses deux dates", () => {
    renderSection({ layout: "list", showTimeline: true, ctrl: gestionnaire() });
    const [local, materiel] = screen.getAllByRole("img");
    expect(frises()).toHaveLength(2);
    expect(local.style.left).toBe("0%");
    expect(materiel.style.left).toBe("50%");
    expect(screen.getByText("Sans dates").closest("li")!.querySelector("[data-milestone-span-strip]")).toBeNull();
  });

  it("sans `showTimeline`, sans projet lié, ou en rendu `cards` : aucune frise", () => {
    const { unmount } = renderSection({ layout: "list", ctrl: gestionnaire() });
    expect(frises()).toHaveLength(0);
    unmount();
    const second = renderSection({ layout: "list", showTimeline: true, ctrl: gestionnaire({ canManageActions: false }) });
    expect(frises()).toHaveLength(0);
    second.unmount();
    renderSection({ showTimeline: true, ctrl: gestionnaire() });
    expect(frises()).toHaveLength(0);
  });

  it("un palier clos n'étire pas l'échelle des paliers en cours", () => {
    depenses = [...depenses, { milestone: "m3", poste: "Ancien", priceInt: 50, include: false }];
    renderSection({ layout: "list", showTimeline: true, ctrl: gestionnaire() });
    expect(screen.getAllByRole("img")[0].style.left).toBe("0%");
    fireEvent.click(screen.getByRole("button", { name: "detail.financing.closedToggle.show" }));
    const ancien = screen.getByText("Ancien").closest("li")!.querySelector('[role="img"]') as HTMLElement;
    expect(ancien.style.left).toBe("0%");
    expect(ancien.style.width).toBe("100%");
  });

  it("le bouton de discussion reste dans son emplacement, à droite de la frise", () => {
    renderSection({
      layout: "list",
      showTimeline: true,
      aacConfig: makeConfig("aapStep1"),
      ctrl: gestionnaire({ depensesDocument: [{ poste: "Local" }, { poste: "Matériel" }, { poste: "Sans dates" }] }),
      renderMilestoneDiscussion: ({ name }) => <button type="button">{`discuter:${name}`}</button>,
    });
    const slot = screen.getByText("discuter:Local").closest("[data-milestone-discussion-slot]")!;
    expect(slot.previousElementSibling?.hasAttribute("data-milestone-span-strip")).toBe(true);
    // Sans frise, l'emplacement garde sa place sous l'en-tête.
    const seul = screen.getByText("discuter:Sans dates").closest("[data-milestone-discussion-slot]")!;
    expect(seul.previousElementSibling?.tagName).toBe("BUTTON");
  });
});

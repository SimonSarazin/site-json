// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";

/**
 * L'ORDRE des gardes de la fiche, tenu par le contrôleur — et non par chaque
 * interface. Le test de page observe le rendu ; celui-ci grave la séquence :
 * réponse absente → chargement → commun privé refusé → erreur de données →
 * erreur de config → introuvable → prête. Une erreur de config ne masque pas une
 * erreur de données.
 */

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => {} }));
vi.mock("@/lib/constant/common", () => ({ getBaseUrl: () => "http://backend.test" }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

let answerId: string | undefined = "a1";
vi.mock("react-router", () => ({
  useParams: () => ({ answerId }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/hooks/useCocolight", () => ({
  useCocolight: () => ({ api: {}, loading: false, entity: { id: "host", isAdmin: () => false }, me: { id: "u1" }, refreshMe: vi.fn() }),
}));

type Q = { data: unknown; isLoading: boolean; error: Error | null };
let answerQ: Q;
/** État de la réponse dans le cache, tel que le loader SSR l'a laissé. */
let cachedAnswerState: { error: unknown } | undefined;
let formQ: Q;
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({
    ...(queryKey[0] === "aac-commun-detail" ? answerQ : formQ),
    refetch: vi.fn(),
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn(), removeQueries: vi.fn(), getQueryState: () => cachedAnswerState }),
}));

let configState: { config: unknown; isLoading: boolean; error: Error | null };
vi.mock("./useAacConfig", () => ({ useAacConfig: () => configState }));
// Référence stable, comme le contexte réel (`fields` mémoïsé).
const directory = { formId: "f1", fields: {}, contextId: "ctx", context: null, variants: { detail: "editorial" } };
vi.mock("./useAacDirectoryContext", () => ({
  useAacDirectoryContext: () => directory,
}));
vi.mock("./useCommunFundingContext", () => ({ useCommunFundingContext: () => ({ context: null }) }));
vi.mock("./useCommunFundingHost", () => ({ useCommunFundingHost: () => ({ hostEntity: null, isLoading: false }) }));
vi.mock("./useAacFundingResource", () => ({
  useAacFundingResource: () => ({ targetResource: null, projectSlug: null, isLoading: false }),
}));
vi.mock("./useCommunObjectivesController", () => ({ useCommunObjectivesController: () => ({}) }));
vi.mock("./useAacFormMeta", () => ({
  useAacFormMeta: () => ({ meta: null, isLoading: false, error: null }),
  useAacFormParams: () => undefined,
}));
vi.mock("./useAacDetailSections", () => ({
  useAacDetailSections: () => ({ sections: [], isLoading: false }),
  useAacGallerySubKey: () => null,
  useAacLinkField: () => linkField,
  useAacDemoBlocks: () => false,
  useAacPlanningEnabled: () => false,
}));
let linkField: string | null = null;
const declaredPlaces: Array<{ id: string; name: string }> = [];
vi.mock("./useCommunDeclaredPlaces", () => ({ useCommunDeclaredPlaces: () => declaredPlaces }));
let hydrated = true;
vi.mock("@/hooks/useIsMounted", () => ({ useIsMounted: () => hydrated }));

const { useCommunDetailController } = await import("./useCommunDetailController");

const ok = (data: unknown): Q => ({ data, isLoading: false, error: null });
const boom = new Error("boom");
/** Le refus de `findanswered` sur un commun privé, tel que le SDK le lève. */
const refusPrive = Object.assign(new Error("refus"), { status: 403, details: { reason: "private_commun" } });

beforeEach(() => {
  hydrated = true;
  cachedAnswerState = undefined;
  linkField = null;
  answerId = "a1";
  answerQ = ok({ _id: { $id: "a1" }, form: "f1", answers: {}, documents: [] });
  formQ = ok({ id: "f1", name: "Appel test" });
  configState = { config: null, isLoading: false, error: null };
});

const statusOf = () => {
  const { result } = renderHook(() => useCommunDetailController());
  const vm = result.current;
  return vm.status === "error" ? `error:${vm.kind}` : vm.status;
};

describe("useCommunDetailController — l'ordre des gardes", () => {
  it("sans answerId, rien d'autre ne compte", () => {
    answerId = undefined;
    configState = { config: null, isLoading: true, error: boom };
    expect(statusOf()).toBe("missing-answer");
  });

  it("le chargement passe avant toute erreur — config comprise", () => {
    configState = { config: null, isLoading: true, error: null };
    answerQ = { ...answerQ, error: boom };
    expect(statusOf()).toBe("loading");
  });

  it("une erreur de DONNÉES passe avant une erreur de config", () => {
    answerQ = { data: undefined, isLoading: false, error: boom };
    configState = { config: null, isLoading: false, error: boom };
    expect(statusOf()).toBe("error:data");
  });

  it("une erreur de config passe avant « introuvable »", () => {
    formQ = ok(undefined);
    configState = { config: null, isLoading: false, error: boom };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(statusOf()).toBe("error:config");
  });

  it("sans réponse ni formulaire : introuvable", () => {
    formQ = ok(undefined);
    expect(statusOf()).toBe("error:not-found");
  });

  it("l'interface choisie par le site est connue dès le chargement — la coquille en préchauffe le chunk", () => {
    configState = { config: null, isLoading: true, error: null };
    const { result } = renderHook(() => useCommunDetailController());
    expect(result.current.status).toBe("loading");
    expect(result.current.pageVariant).toBe("editorial");
  });

  it("commun privé refusé : « restricted » après le chargement, avant les erreurs de config", () => {
    answerQ = { data: undefined, isLoading: false, error: refusPrive };
    configState = { config: null, isLoading: false, error: boom };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useCommunDetailController());
    expect(result.current.status).toBe("restricted");
    expect(result.current.seo.noindex).toBe(true);

    configState = { config: null, isLoading: true, error: null };
    expect(statusOf()).toBe("loading");
  });

  it("avant hydratation, un refus reste un chargement : le SSR est anonyme", () => {
    hydrated = false;
    answerQ = { data: undefined, isLoading: false, error: refusPrive };
    expect(statusOf()).toBe("loading");
  });

  it("au SSR, le refus laissé en cache par le loader rend la fiche non indexée", () => {
    hydrated = false;
    // `useQuery` relance au montage : chargement, sans erreur.
    answerQ = { data: undefined, isLoading: true, error: null };
    cachedAnswerState = { error: refusPrive };
    const { result } = renderHook(() => useCommunDetailController());
    expect(result.current.status).toBe("loading");
    expect(result.current.seo.noindex).toBe(true);

    cachedAnswerState = { error: boom };
    expect(renderHook(() => useCommunDetailController()).result.current.seo.noindex).toBe(false);
  });

  it("un autre 403 reste une erreur de données", () => {
    answerQ = { data: undefined, isLoading: false, error: Object.assign(new Error("x"), { status: 403 }) };
    expect(statusOf()).toBe("error:data");
  });

  it("commun privé lisible : prête, non indexée, et la barre connaît son état", () => {
    answerQ = ok({ _id: { $id: "a1" }, form: "f1", answers: {}, documents: [], preferences: { private: true } });
    const { result } = renderHook(() => useCommunDetailController());
    const vm = result.current;
    if (vm.status !== "ready") throw new Error(`fiche non prête : ${vm.status}`);
    expect(vm.seo.noindex).toBe(true);
    expect(vm.actions.visibility.isPrivate).toBe(true);
    expect(vm.summary.card.isPrivate).toBe(true);
  });

  it("sinon : prête, et le SEO est présent dans TOUS les états", () => {
    expect(statusOf()).toBe("ready");
    answerId = undefined;
    const { result } = renderHook(() => useCommunDetailController());
    expect(result.current.seo.path).toBe("/aac");
  });
});

describe("useCommunDetailController — lectures de la réponse mémoïsées", () => {
  const readyVM = (vm: ReturnType<typeof useCommunDetailController>) => {
    if (vm.status !== "ready") throw new Error(`fiche non prête : ${vm.status}`);
    return vm;
  };

  it("un re-rendu garde la même carte et les mêmes libellés : les mémos des vues ne repartent pas", () => {
    const { result, rerender } = renderHook(() => useCommunDetailController());
    const first = readyVM(result.current);
    rerender();
    const second = readyVM(result.current);

    expect(second.summary.card).toBe(first.summary.card);
    expect(second.summary.usageLabels).toBe(first.summary.usageLabels);
  });

  it("une nouvelle réponse donne une nouvelle carte", () => {
    const { result, rerender } = renderHook(() => useCommunDetailController());
    const first = readyVM(result.current);
    answerQ = ok({ _id: { $id: "a1" }, form: "f1", answers: { aapStep1: { titre: "Renommé" } }, documents: [] });
    rerender();

    expect(readyVM(result.current).summary.card).not.toBe(first.summary.card);
  });
});

describe("useCommunDetailController — indicateurs d'impact", () => {
  const COEDITEUR = "c0ed17000000000000000001";

  it("se calculent sur la réponse : structures, personnes impliquées sans doublon, bénévoles", () => {
    answerQ = ok({
      _id: { $id: "a1" },
      form: "f1",
      user: "auteur",
      answers: {},
      documents: [],
      // Co-éditeur : un identifiant Mongo, seule forme que lit le finder.
      links: { tls: { org1: {} }, contributors: { u1: {} }, canEdit: { [COEDITEUR]: { name: "Co" } } },
      vote: { u1: { status: "love" }, u2: { status: "love" } },
    });
    const { result } = renderHook(() => useCommunDetailController());
    const vm = result.current;
    if (vm.status !== "ready") throw new Error(`fiche non prête : ${vm.status}`);

    // org1, u1, u2, auteur, coediteur — sans projet lié, aucune section.
    expect(vm.impact).toEqual({
      items: [
        { id: "structures", value: 1 },
        { id: "people", value: 5 },
        { id: "volunteers", value: 1 },
      ],
      isLoading: false,
    });
  });
});

describe("useCommunDetailController — l'adresse externe du commun", () => {
  const linkOf = () => {
    const { result } = renderHook(() => useCommunDetailController());
    return result.current.status === "ready" ? result.current.hero.externalLink : undefined;
  };

  it("est lue au chemin déclaré par le site", () => {
    answerQ = ok({ _id: { $id: "a1" }, form: "f1", answers: { etape: { lien: "https://opaga.fr" } }, documents: [] });
    linkField = "answers.etape.lien";
    expect(linkOf()).toEqual({ href: "https://opaga.fr", label: "opaga.fr" });
  });

  it("sans déclaration, rien", () => {
    answerQ = ok({ _id: { $id: "a1" }, form: "f1", answers: { etape: { lien: "https://opaga.fr" } }, documents: [] });
    expect(linkOf()).toBeNull();
  });
});

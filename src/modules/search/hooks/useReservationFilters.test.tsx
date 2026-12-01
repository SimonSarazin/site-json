// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter, useSearchParams } from "react-router";
import { PageFiltersProvider, usePageFiltersOptional } from "../contexts/pageFilters";
import type { Reservation } from "../lib/reservations";
import { EXCLUDE_TYPE, INCLUDE_TYPE } from "../lib/searchByFieldsToQuery";
import type { ReservationFiltersConf } from "../schema";

/**
 * `useReservationFilters` : les valeurs demandées se lisent dans l'URL et ne sont PUBLIÉES dans l'état de la page —
 * les organisations retenues — qu'une fois les réservations et le périmètre lus. La logique pure dessous a ses
 * propres tests (`reservationFilters.test.ts`). Requêtes simulées par des objets STABLES, comme le cache du vrai
 * hook : un objet neuf à chaque rendu relancerait l'effet de publication en boucle.
 */
const requete = vi.hoisted(() => ({
  etat: { data: undefined as unknown[] | undefined, isError: false, refetch: vi.fn() },
  actif: false,
}));
vi.mock("./useSlotReservationsQuery", () => ({
  useSlotReservationsQuery: (_conf: unknown, enabled: boolean) => {
    requete.actif = enabled;
    return requete.etat;
  },
}));
const perimetre = vi.hoisted(() => ({
  etat: { allowed: null as string[] | null, isLoading: false, isError: false, refetch: vi.fn() },
}));
vi.mock("./useResourcesInPerimeterQuery", () => ({ useResourcesInPerimeterQuery: () => perimetre.etat }));
const libelles = vi.hoisted(() => ({ table: new Map<string, string>() }));
vi.mock("./useResourceLabelsQuery", () => ({ useResourceLabelsQuery: () => libelles.table }));

import { useReservationFilters } from "./useReservationFilters";

const CONF: ReservationFiltersConf = {
  reservations: { form: "f", step: "e", fields: { finder: "F", user: "U", activity: "A", slots: "S" } },
  filters: [
    { id: "activite", label: { fr: "Activité" }, by: "activity" },
    { id: "equipement", label: { fr: "Équipement" }, by: "resource" },
    { id: "creneaux", label: { fr: "Créneaux" }, by: "planned" },
  ],
};
const resa = (id: string, userId: string, resource: [string, string], activity: string): Reservation => ({
  id,
  resources: [{ id: resource[0], name: resource[1] }],
  resourceIds: [resource[0]],
  user: "",
  userId,
  activity,
  periodStart: "2026-08-17",
  periodEnd: "2027-07-02",
  slots: [{ day: "monday", start: "18:00", end: "20:00", startMinutes: 1080, endMinutes: 1200 }],
});
const RESERVATIONS = [resa("r1", "A", ["gym", "Gymnase"], "DANSE"), resa("r2", "B", ["salle", "Salle"], "KARATE")];

const rendre = (url: string, conf: ReservationFiltersConf = CONF) =>
  renderHook(
    () => ({ filtres: useReservationFilters(conf), page: usePageFiltersOptional(), url: useSearchParams()[0] }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[url]}>
          <PageFiltersProvider>{children}</PageFiltersProvider>
        </MemoryRouter>
      ),
    },
  );
const entree = (page: ReturnType<typeof usePageFiltersOptional>, key: string) => page?.searchByFields[key];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 23, 10, 0));
  requete.etat = { data: undefined, isError: false, refetch: vi.fn() };
  perimetre.etat = { allowed: null, isLoading: false, isError: false, refetch: vi.fn() };
  libelles.table = new Map();
});
afterEach(() => vi.useRealTimers());

describe("useReservationFilters", () => {
  it("sans valeur dans l'URL : options lues dans les réservations, rien de publié", () => {
    requete.etat.data = RESERVATIONS;
    const { result } = rendre("/annuaire");
    expect(requete.actif).toBe(true);
    const [activite, equipement, creneaux] = result.current.filtres.filters;
    expect(activite.options).toEqual([
      { value: "danse", label: "DANSE" },
      { value: "karate", label: "KARATE" },
    ]);
    expect(equipement.options).toEqual([
      { value: "gym", label: "Gymnase" },
      { value: "salle", label: "Salle" },
    ]);
    expect(creneaux.options.map((o) => o.value)).toEqual(["avec", "sans"]);
    expect(result.current.page?.searchByFields).toEqual({});
    expect(result.current.filtres.appliedCount).toBe(0);
  });

  it("valeurs demandées : publiées seulement une fois les réservations lues", () => {
    const { result, rerender } = rendre("/annuaire?activite=karate");
    expect(result.current.filtres.filters[0]).toMatchObject({ selected: ["karate"], applied: [], pending: true });
    expect(result.current.page?.searchByFields).toEqual({});

    requete.etat = { ...requete.etat, data: RESERVATIONS };
    rerender();
    expect(entree(result.current.page, "activite:karate")).toEqual({ field: "_id", type: INCLUDE_TYPE, value: ["B"] });
    expect(result.current.filtres.filters[0]).toMatchObject({ applied: ["karate"], pending: false });
    expect(result.current.filtres.appliedCount).toBe(1);
  });

  it("activité écrite dans une autre casse : la même option, cochée, et le même filtre", () => {
    requete.etat.data = RESERVATIONS;
    const { result } = rendre("/annuaire?activite=Karate,KARATE");
    expect(result.current.filtres.filters[0]).toMatchObject({ selected: ["karate"], applied: ["karate"], pending: false });
    expect(entree(result.current.page, "activite:karate")?.value).toEqual(["B"]);
  });

  it("périmètre en chargement : rien de publié ; ensuite, seuls ses équipements comptent", () => {
    requete.etat.data = RESERVATIONS;
    perimetre.etat = { ...perimetre.etat, allowed: [], isLoading: true };
    const { result, rerender } = rendre("/annuaire?creneaux=sans", { ...CONF, poiFilters: { type: "x" } });
    expect(result.current.filtres.loading).toBe(true);
    expect(result.current.page?.searchByFields).toEqual({});

    perimetre.etat = { ...perimetre.etat, allowed: ["gym"], isLoading: false };
    rerender();
    expect(entree(result.current.page, "creneaux:sans")).toEqual({ field: "_id", type: EXCLUDE_TYPE, value: ["A"] });
  });

  it("équipements : le libellé de la fiche (nom et établissement) remplace le nom du finder", () => {
    requete.etat.data = RESERVATIONS;
    libelles.table = new Map([["gym", "Gymnase · Lycée Vue Belle"]]);
    const { result } = rendre("/annuaire");
    expect(result.current.filtres.filters[1].options[0]).toEqual({ value: "gym", label: "Gymnase · Lycée Vue Belle" });
  });

  it("apply écrit l'URL, valeurs triées ; vide, le param et l'entrée disparaissent", () => {
    requete.etat.data = RESERVATIONS;
    const { result } = rendre("/annuaire");
    act(() => result.current.filtres.apply("activite", ["karate", "danse"]));
    expect(result.current.url.get("activite")).toBe("danse,karate");
    expect(entree(result.current.page, "activite:danse,karate")?.value).toEqual(["A", "B"]);

    act(() => result.current.filtres.apply("activite", []));
    expect(result.current.url.has("activite")).toBe(false);
    expect(result.current.page?.searchByFields).toEqual({});
  });

  it("« avec » et « sans » ensemble, ou une valeur inconnue : pas de filtre, et pas d'attente sans fin", () => {
    requete.etat.data = RESERVATIONS;
    for (const url of ["/annuaire?creneaux=avec,sans", "/annuaire?creneaux=foo"]) {
      const { result, unmount } = rendre(url);
      expect(result.current.page?.searchByFields).toEqual({});
      expect(result.current.filtres.filters[2].pending).toBe(false);
      unmount();
    }
  });

  it("échec : rien de publié, « Réessayer » relance ce qui a échoué", () => {
    requete.etat = { ...requete.etat, isError: true };
    const { result } = rendre("/annuaire?activite=KARATE");
    expect(result.current.filtres.error).toBe(true);
    expect(result.current.filtres.filters[0].pending).toBe(false);
    act(() => result.current.filtres.retry());
    expect(requete.etat.refetch).toHaveBeenCalledTimes(1);
    expect(perimetre.etat.refetch).not.toHaveBeenCalled();
  });
});

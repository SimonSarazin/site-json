/**
 * Garde de SOUMISSION des modales de création — second consommateur du bloc `duplicateCheck` (le
 * premier est le slot `slot:entityDuplicates`, qui alerte pendant la saisie). Quand une fiche porte
 * déjà le nom saisi, la création demande confirmation, ou est bloquée si le serveur la refuserait
 * (règle : `checkAtSubmit`).
 *
 * Vit dans `EntityFormModal`, pas dans le slot : en wizard le slot de l'étape « nom » est démonté
 * à la dernière étape, et il peut l'avoir été avant que le debounce du nom FINAL ait cherché. La
 * décision se prend donc sur les valeurs soumises, par une recherche dédiée.
 *
 * Usage :
 *   const dup = useDuplicateSubmitGuard(effMode === "add" ? config.duplicateCheck : undefined, open);
 *   const onSubmit = async (values) => { if (await dup.intercept(values, () => commit(values))) return; await commit(values); };
 *   <GenericForm submitting={mutation.isPending || dup.checking} />  {dup.confirmDialog}
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SearchEntity } from "@communecter/cocolight-api-client";

import { useCocolight } from "@/hooks/useCocolight";
import { useSite } from "@/hooks/useSite";
import { buildSearchPayload } from "@/modules/search/lib/buildSearchPayload";

import { buildDuplicateBaseParams, withSameName } from "../lib/duplicateSearch";
import { DUPLICATE_MIN_CHARS, checkAtSubmit, isSearchableName, rankDuplicates, type SubmitCheck } from "../lib/entityDuplicates";
import { DuplicateSubmitDialog } from "./DuplicateSubmitDialog";
import type { DuplicateCheckSpec } from "./entityModalSpec";

/**
 * Pages lues avant de conclure : le tri par mise à jour rejette hors de la 1re une fiche ancienne
 * d'un nom courant. Une soumission, unique, peut se permettre trois requêtes.
 */
const MAX_PAGES = 3;

/** Commune saisie : champ plat écrit par le widget `location`. */
const LOCALITY_FIELD = "addressLocality";

export interface DuplicateSubmitGuard {
  /** Recherche de vérification en cours : le bouton de soumission doit rester désactivé (une
   *  attente avant la mutation laisserait sinon passer un second clic, donc une double création). */
  checking: boolean;
  /**
   * `true` = la soumission est PRISE EN CHARGE par la garde — l'appelant s'arrête : soit la boîte est
   * ouverte (`proceed` sera appelé si l'utilisateur crée quand même), soit la modale a été fermée
   * pendant la vérification et la soumission est abandonnée. `false` = aucune fiche de même nom à
   * montrer, l'appelant poursuit lui-même.
   */
  intercept: (values: Record<string, unknown>, proceed: () => Promise<void>) => Promise<boolean>;
  confirmDialog: ReactNode;
}

/**
 * @param params bloc `duplicateCheck` du formulaire ; `undefined` = garde inerte (édition, formulaire non concerné)
 * @param open   la modale hôte est ouverte — elle peut rester MONTÉE une fois fermée, la garde doit donc
 *               savoir qu'une vérification en vol ne concerne plus personne
 */
export function useDuplicateSubmitGuard(params: DuplicateCheckSpec | undefined, open: boolean): DuplicateSubmitGuard {
  const { entity } = useCocolight();
  const { config } = useSite();
  const [checking, setChecking] = useState(false);
  // Gardées pendant l'animation de fermeture, pour que la liste ne disparaisse pas avant la boîte.
  const [shown, setShown] = useState<{ check: SubmitCheck<SearchEntity>; open: boolean } | null>(null);
  // Ce qui n'est pas un état de rendu : la création à relancer, le bouton à refocaliser, et le
  // numéro de la soumission en cours (changé quand la modale se ferme ou se démonte : une réponse qui
  // arrive après ne doit ni ouvrir une boîte sur une page vide, ni créer une fiche abandonnée).
  const proceedRef = useRef<(() => Promise<void>) | null>(null);
  const focusRef = useRef<HTMLElement | null>(null);
  const runRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    return () => {
      runRef.current += 1;
      proceedRef.current = null;
    };
  }, [open]);
  // État ajusté au rendu plutôt que dans l'effet : pas de rendu intermédiaire avec la boîte ouverte.
  if (!open && shown?.open) setShown({ ...shown, open: false });

  const intercept: DuplicateSubmitGuard["intercept"] = async (values, proceed) => {
    if (!params?.confirmOnSubmit || !params.postalCodeField || !entity) return false;
    const input = {
      name: values[params.nameField],
      postalCode: values[params.postalCodeField],
      locality: values[LOCALITY_FIELD],
    };
    if (!isSearchableName(input.name, params.minChars ?? DUPLICATE_MIN_CHARS)) return false;
    const baseParams = buildDuplicateBaseParams(params.search, config, params.fetchLimit);
    if (!baseParams) return false;

    const run = runRef.current;
    // Le bouton de soumission va être désactivé (`checking`) et perdre le focus : on retient où il était.
    focusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setChecking(true);
    try {
      const payload = buildSearchPayload(withSameName(baseParams, input.name), {
        name: "",
        type: baseParams.defaultTypes,
        indexStep: baseParams.indexStepList,
      });
      let page = await entity.searchCostum(payload);
      const found: SearchEntity[] = [...(page?.results ?? [])];
      for (let read = 1; read < MAX_PAGES && page?.hasNext && typeof page.next === "function"; read += 1) {
        page = await page.next();
        found.push(...(page?.results ?? []));
      }
      if (run !== runRef.current) return true; // modale fermée entre-temps : soumission abandonnée
      const ranked = rankDuplicates(input, found, { limit: Number.MAX_SAFE_INTEGER });
      // Le serveur ne refuse un doublon exact que pour une organisation.
      const check = checkAtSubmit(input, ranked, { blockExact: params.search.types.every((type) => type === "organizations") });
      if (!check) return false;
      proceedRef.current = proceed;
      setShown({ check, open: true });
      return true;
    } catch (error) {
      if (run !== runRef.current) return true;
      // Une vérification qui échoue (réseau) ne doit pas empêcher de créer.
      console.warn("[useDuplicateSubmitGuard] vérification des doublons en échec — création poursuivie.", error);
      return false;
    } finally {
      setChecking(false);
    }
  };

  // La boîte se ferme dès le clic (le bouton d'action d'un AlertDialog ferme toujours) : pendant la
  // création, c'est le bouton de soumission du formulaire qui porte l'état d'attente.
  const close = () => setShown((current) => (current ? { ...current, open: false } : current));
  const dismiss = () => {
    // `proceedRef` vidé = l'utilisateur vient de créer quand même : la fermeture qui suit n'est pas un retour.
    if (!proceedRef.current) return;
    proceedRef.current = null;
    close();
    // Boîte sans déclencheur connu de Radix : le focus retomberait sur <body>.
    const target = focusRef.current;
    requestAnimationFrame(() => { if (target?.isConnected && !target.hasAttribute("disabled")) target.focus(); });
  };
  const create = () => {
    const proceed = proceedRef.current;
    proceedRef.current = null;
    close();
    // Hors du `handleSubmit` du formulaire : le rejet doit être capturé ICI. Le toast d'erreur est
    // déjà émis par la mutation ; la modale reste ouverte, comme sur un échec de soumission normal.
    if (proceed) void proceed().catch(() => undefined);
  };

  const confirmDialog = shown && (
    <DuplicateSubmitDialog open={shown.open} check={shown.check} onDismiss={dismiss} onCreate={create} />
  );

  return { checking, intercept, confirmDialog };
}

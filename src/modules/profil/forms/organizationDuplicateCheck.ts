import type { DuplicateCheckSpec } from "./entityModalSpec";

/**
 * Contrôle des homonymes à la création d'une organisation, sur tout le réseau et pas seulement le
 * site : formulaire standard, et formulaires de site qui ne déclarent pas le leur (`specToConfig`).
 */
export const ORGANIZATION_DUPLICATE_CHECK: DuplicateCheckSpec = {
  nameField: "name",
  postalCodeField: "postalCode",
  confirmOnSubmit: true,
  search: { types: ["organizations"], notSourceKey: true },
};

import type { SelectMemberValue } from "@/components/form/SelectMember";
import type { ActionEditorField } from "@/modules/cagnotte/types";
import type { CompactPerson } from "../types";

/** Champs par défaut de la modale d'action de compact. */
export const DEFAULT_ACTION_EDITOR_FIELDS: readonly ActionEditorField[] = ["milestone", "dates", "contributors"];

/**
 * Personne filtrée, proposée en contributeur de l'action créée. Il lui faut un username :
 * la création assigne les contributeurs par mention.
 */
export function contributorsFromPerson(person: CompactPerson | null): SelectMemberValue[] {
  return person?.username ? [{ id: person.id, type: "citoyens", name: person.name, username: person.username }] : [];
}

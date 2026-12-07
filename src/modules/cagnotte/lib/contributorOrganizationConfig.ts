import type { FormDescriptor } from "@/modules/formEngine";
import type { EntityModalConfig } from "@/modules/profil/forms/EntityFormModal";
import { addOrganizationConfig } from "@/modules/profil/forms/configs/addStandard";
import { MERGED_ADD_ORGANIZATION } from "@/modules/profil/forms/profilMerged";

/** Le formulaire sans le choix du rôle. */
function withoutRole(base: FormDescriptor): FormDescriptor {
  const { role: _role, ...fields } = base.fields;
  const keep = (names: string[]) => names.filter((name) => name !== "role");
  return {
    ...base,
    id: "add-contributor-organization",
    fields,
    sections: base.sections.map((section) => ({
      ...section,
      ...(section.fields ? { fields: keep(section.fields) } : {}),
      ...(section.groups ? { groups: section.groups.map((group) => ({ ...group, fields: keep(group.fields) })) } : {}),
    })),
  };
}

const descriptor = withoutRole(MERGED_ADD_ORGANIZATION);

/**
 * Création d'une organisation depuis la cagnotte, pour contribuer en son nom : son créateur en est
 * admin (le serveur refuse tout autre financeur) et elle ne rejoint pas les annuaires du site.
 * Le reste, dont la vérification des homonymes, est celui du formulaire standard.
 */
export const contributorOrganizationConfig: EntityModalConfig = {
  ...addOrganizationConfig,
  descriptor,
  buildSpec: (ctx) => {
    const spec = addOrganizationConfig.buildSpec(ctx);
    return {
      ...spec,
      ambientCostum: false,
      inject: { ...spec.inject, role: false, extraFields: { ...spec.inject?.extraFields, role: "admin" } },
      errorContext: "ContributorOrganizationModal · ADD_ORGANIZATION",
    };
  },
};

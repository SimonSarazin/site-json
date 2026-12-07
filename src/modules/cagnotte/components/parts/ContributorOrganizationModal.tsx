import { useMemo } from "react";
import type { EntityTypes, Organization } from "@communecter/cocolight-api-client";
import "@/modules/profil/i18n";
import { isOrganization } from "@/lib/getTypedEntity";
import { EntityFormModal } from "@/modules/profil/forms/EntityFormModal";
import { contributorOrganizationConfig } from "@/modules/cagnotte/lib/contributorOrganizationConfig";

interface ContributorOrganizationModalProps {
    /** Nom cherché par le contributeur, semé dans le formulaire. */
    name: string;
    onOpenChange: (open: boolean) => void;
    onCreated: (organization: Organization) => void;
}

/** Formulaire de création de l'organisation au nom de laquelle contribuer. */
export default function ContributorOrganizationModal({ name, onOpenChange, onCreated }: ContributorOrganizationModalProps) {
    const createDefaults = useMemo(() => (name ? { name } : undefined), [name]);

    return (
        <EntityFormModal
            config={contributorOrganizationConfig}
            open
            onOpenChange={onOpenChange}
            mode="add"
            createDefaults={createDefaults}
            onCreated={(entity: EntityTypes) => {
                if (isOrganization(entity)) onCreated(entity);
            }}
        />
    );
}

import { ExternalLink } from "lucide-react";
import NavLink from "@/components/layout/NavLink";
import { classifyHref } from "@/lib/linkKind";

interface LinkRowProps {
  label: string;
  href: string;
  cta: string;
}

/**
 * Une ligne « libellé : lien ». Le lien peut désigner une page de ce site (`/aac/commun/<id>`) :
 * `NavLink` l'ouvre alors dans l'onglet courant, et en nouvel onglet sinon (`classifyHref`).
 */
export function LinkRow({ label, href, cta }: LinkRowProps) {
  return (
    <p className="text-sm text-muted-foreground">
      {label}:{" "}
      <NavLink to={href} className="inline-flex items-center gap-0.5 text-primary hover:underline">
        {cta}
        {classifyHref(href) === "external" && <ExternalLink className="h-3 w-3" />}
      </NavLink>
    </p>
  );
}

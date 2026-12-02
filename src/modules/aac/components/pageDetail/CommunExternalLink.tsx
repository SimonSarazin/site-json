import { ExternalLink, Globe } from "lucide-react";
import { useLoadNamespace } from "@/hooks/useLoadNamespace";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import type { CommunLink } from "../../lib/communLink";

/** L'adresse externe du commun, sous son nom. Rien sans adresse valable. */
export function CommunExternalLink({ link, className }: { link?: CommunLink | null; className?: string }) {
  useLoadNamespace("modules/aac");
  const t = useT("modules/aac");
  if (!link) return null;
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      title={link.href}
      className={cn(
        "inline-flex max-w-full items-center gap-2 text-lg font-semibold text-primary hover:underline",
        className
      )}
    >
      <Globe className="size-5 shrink-0" aria-hidden="true" />
      <span className="truncate">{link.label}</span>
      <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only"> {String(t("detail.externalLink.newTab"))}</span>
    </a>
  );
}

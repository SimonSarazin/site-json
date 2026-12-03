/** Briques visuelles partagées par les écrans de MyTime (cartes « verre », tuiles, barres). */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/hooks/useT";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatDuration, parseDuration } from "../lib/format";

/**
 * Étoile d'un favori, à côté de son nom.
 *
 * `relative` : le texte `sr-only` est en `position: absolute`. Sans ancêtre positionné, il se
 * place par rapport à la page, hors de tout conteneur défilant : dans la rangée horizontale
 * des organisations (écran Contexte), l'étoile la plus à droite élargissait le document et
 * dézoomait tout l'écran sur mobile.
 */
export function StarMark({ className }: { className?: string }) {
  const t = useT("modules/mytime");
  return (
    <span title={t("favorite")} className="relative inline-flex shrink-0">
      <Star aria-hidden className={cn("size-3.5 fill-current text-amber-400", className)} />
      <span className="sr-only">{t("favorite")}</span>
    </span>
  );
}

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("text-xs uppercase tracking-widest text-muted-foreground", className)}>{children}</h2>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("mt-glass rounded-3xl p-4", className)}>{children}</section>;
}

export function StatTile({ icon, label, value, loading }: { icon: ReactNode; label: string; value: string; loading?: boolean }) {
  return (
    <div className="mt-glass rounded-2xl p-3" aria-busy={loading || undefined}>
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      {loading ? <Shimmer className="mt-2 h-6 w-16 rounded-md" /> : <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{value}</p>}
    </div>
  );
}

/** Bloc fantôme au reflet glissant (cf. `.mt-shimmer`). */
export function Shimmer({ className }: { className?: string }) {
  return <div aria-hidden className={cn("mt-shimmer rounded-md", className)} />;
}

/** Petite roue de chargement, pour une valeur attendue dans une ligne. */
export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-hidden className={cn("size-3.5 shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none", className)} />;
}

/**
 * Cartes d'action fantômes, à la forme d'`ActionCard` (anneau, titre, puis durée,
 * projet et horaire) : la liste garde sa hauteur pendant le chargement, sans saut.
 * `label` est lu par les lecteurs d'écran à la place des fantômes.
 */
export function ActionCardSkeleton({ count = 3, label }: { count?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="mt-glass flex gap-3 rounded-2xl p-3 pb-2">
          <Shimmer className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2.5 pt-2">
            <Shimmer className={cn("h-3.5 rounded", i % 2 ? "w-1/2" : "w-3/4")} />
            <div className="flex items-center justify-between gap-2">
              <Shimmer className="h-2.5 w-1/3 rounded" />
              <Shimmer className="h-8 w-8 shrink-0 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Écran en cours de téléchargement (écrans chargés à la demande) : titre et deux cartes. */
export function ScreenSkeleton() {
  const t = useT("modules/mytime");
  return (
    <div role="status" aria-label={t("loading.data")} className="space-y-5 pt-2">
      <Shimmer className="h-8 w-40 rounded-lg" />
      <Shimmer className="h-32 w-full rounded-3xl" />
      <Shimmer className="h-24 w-full rounded-3xl" />
    </div>
  );
}

/**
 * Squelette de l'app entière : ce que rendent le SSR et le premier rendu navigateur, avant
 * de savoir qui est connecté. Identique des deux côtés (ni `me`, ni heure locale).
 */
export function AppSkeleton() {
  const t = useT("modules/mytime");
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-3">
      <div className="flex items-center justify-between pb-2">
        <Shimmer className="h-5 w-20 rounded" />
        <Shimmer className="h-8 w-36 rounded-full" />
      </div>
      <Shimmer className="mt-6 h-8 w-32 rounded-lg" />
      <div className="mt-6">
        <ActionCardSkeleton label={t("loading.data")} />
      </div>
    </div>
  );
}

/** Lignes fantômes d'une liste de choix (pastille + nom), pour les menus du sélecteur. */
export function OptionsSkeleton({ count = 4, label, badge = true }: { count?: number; label: string; badge?: boolean }) {
  return (
    <div role="status" aria-label={label} className="space-y-1 p-1">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-2.5 px-1.5 py-1.5">
          {badge ? <Shimmer className="size-6 shrink-0 rounded-lg" /> : <Shimmer className="size-4 shrink-0 rounded" />}
          <Shimmer className={cn("h-3 rounded", ["w-2/3", "w-1/2", "w-3/5", "w-2/5"][i % 4])} />
        </div>
      ))}
    </div>
  );
}

/** Pastille d'un projet ou d'une organisation : son image, sinon son initiale. */
export function EntityBadge({ name, image, className }: { name: string; image: string | null; className?: string }) {
  return (
    <span className={cn("mt-elevated grid shrink-0 place-items-center overflow-hidden rounded-xl font-semibold uppercase", className ?? "size-8 text-sm")}>
      {image ? <img src={image} alt="" className="size-full object-cover" loading="lazy" /> : (name.trim()[0] ?? "•")}
    </span>
  );
}

/** Histogramme en barres (minutes par jour). */
export function DayBars({ days, height = "h-28", label }: { days: { key: string; label: string; minutes: number }[]; height?: string; label: (d: { minutes: number; label: string }) => string }) {
  const max = Math.max(1, ...days.map((d) => d.minutes));
  return (
    <div className={cn("flex items-end gap-1", height)}>
      {days.map((d) => (
        <div key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={label(d)}>
          <div className="mt-gradient w-full rounded-t-md" style={{ height: `${(d.minutes / max) * 100}%`, minHeight: d.minutes > 0 ? 4 : 2 }} />
          <span className="w-full truncate text-center text-[10px] text-muted-foreground">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Durée cliquable, modifiable sur place (« 1h30 », « 90m », « 45 ») ; sans
 * `onCommit`, simple lecture. `onStart` : l'édition s'ouvre (de quoi préparer l'écriture
 * pendant la saisie).
 */
export function DurationEdit({
  minutes,
  onCommit,
  onStart,
  className,
}: {
  minutes: number;
  onCommit?: (minutes: number) => void;
  onStart?: () => void;
  className?: string;
}) {
  const t = useT("modules/mytime");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  // Saisie déjà tranchée (Entrée, Échap) : le champ qui disparaît avec le focus émet encore un
  // blur, qui ne doit ni enregistrer ce qu'Échap abandonne, ni écrire une seconde fois après
  // Entrée (`minutes` n'est pas encore relu à ce moment-là).
  const settled = useRef(false);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  if (!onCommit) return <span className={cn("font-mono tabular-nums", className)}>{formatDuration(minutes)}</span>;

  const commit = () => {
    if (settled.current) return;
    settled.current = true;
    const value = parseDuration(draft);
    setEditing(false);
    if (value === null) {
      toast.error(t("track.invalidDuration"));
      return;
    }
    if (value !== minutes) onCommit(value);
  };

  return editing ? (
    <Input
      ref={input}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") {
          settled.current = true;
          setEditing(false);
        }
      }}
      placeholder={t("track.durationPlaceholder")}
      aria-label={t("track.editDuration")}
      className={cn("mt-elevated h-7 w-24 rounded-md border-0 px-1.5 py-0.5 font-mono text-xs shadow-none md:text-xs", className)}
    />
  ) : (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        settled.current = false;
        setDraft(formatDuration(minutes));
        setEditing(true);
        onStart?.();
      }}
      title={t("track.editDuration")}
      className={cn("-mx-1 rounded-md px-1 font-mono tabular-nums transition-colors hover:bg-[var(--mt-surface-elevated)]", className)}
    >
      {formatDuration(minutes)}
    </button>
  );
}

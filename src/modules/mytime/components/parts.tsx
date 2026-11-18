/** Briques visuelles partagées par les écrans de MyTime (cartes « verre », tuiles, barres). */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { formatDuration, parseDuration } from "../lib/format";

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("text-xs uppercase tracking-widest text-muted-foreground", className)}>{children}</h2>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("mt-glass rounded-3xl p-4", className)}>{children}</section>;
}

export function StatTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="mt-glass rounded-2xl p-3">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{value}</p>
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
 * `onCommit`, simple lecture.
 */
export function DurationEdit({ minutes, onCommit, className }: { minutes: number; onCommit?: (minutes: number) => void; className?: string }) {
  const t = useT("modules/mytime");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  if (!onCommit) return <span className={cn("font-mono tabular-nums", className)}>{formatDuration(minutes)}</span>;

  const commit = () => {
    const value = parseDuration(draft);
    setEditing(false);
    if (value === null) {
      toast.error(t("track.invalidDuration"));
      return;
    }
    if (value !== minutes) onCommit(value);
  };

  return editing ? (
    <input
      ref={input}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setEditing(false);
      }}
      placeholder={t("track.durationPlaceholder")}
      aria-label={t("track.editDuration")}
      className={cn("mt-elevated w-24 rounded-md px-1.5 py-0.5 font-mono outline-none focus:ring-2 focus:ring-primary", className)}
    />
  ) : (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setDraft(formatDuration(minutes));
        setEditing(true);
      }}
      title={t("track.editDuration")}
      className={cn("-mx-1 rounded-md px-1 font-mono tabular-nums transition-colors hover:bg-[var(--mt-surface-elevated)]", className)}
    >
      {formatDuration(minutes)}
    </button>
  );
}

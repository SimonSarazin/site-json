/**
 * Période d'un jalon sur une frise d'une ligne, à l'échelle commune `range` : posée sous chaque
 * jalon d'une liste, les jalons successifs se lisent en escalier. Dates en infobulle.
 */
import { addDays } from "date-fns";
import { cn } from "@/lib/utils";
import { useDateFnsLocale } from "@/hooks/useDateFnsLocale";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatSpan } from "../lib/planningText";

/** Largeur minimale du segment, en % de la frise. */
const MIN_WIDTH = 1.5;

export interface MilestoneSpanStripProps {
  /** Période du jalon (minuits locaux, bornes incluses). */
  span: { start: number; end: number };
  /** Échelle commune à toutes les lignes, mêmes unités. */
  range: { start: number; end: number };
  closed?: boolean;
  className?: string;
}

export function MilestoneSpanStrip({ span, range, closed = false, className }: MilestoneSpanStripProps) {
  const locale = useDateFnsLocale();

  const total = addDays(range.end, 1).getTime() - range.start;
  const left = ((span.start - range.start) / total) * 100;
  const width = Math.max(((addDays(span.end, 1).getTime() - span.start) / total) * 100, MIN_WIDTH);
  const label = formatSpan(span, locale);
  const dot = "absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-primary";

  return (
    <div className={cn("relative h-3 min-w-0", className)} data-milestone-span-strip>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* `z-10` : au-dessus d'une ligne rendue cliquable par un `::after` étendu. */}
          <span
            role="img"
            tabIndex={0}
            aria-label={label}
            className={cn(
              "absolute inset-y-0 z-10 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              closed && "opacity-70",
            )}
            style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
          >
            <span aria-hidden className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-primary" />
            <span aria-hidden className={cn(dot, "left-0 -translate-x-1/2")} />
            <span aria-hidden className={cn(dot, "right-0 translate-x-1/2")} />
          </span>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          className="max-w-xs border border-border bg-popover text-left text-popover-foreground shadow-md [&_svg]:bg-popover [&_svg]:fill-popover"
        >
          <p className="text-xs font-medium tabular-nums">{label}</p>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

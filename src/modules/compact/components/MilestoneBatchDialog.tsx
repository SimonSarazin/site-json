import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Check, ListPlus, Loader2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import type { SelectMemberValue } from "@/components/form/SelectMember";
import {
  ActionContributorsField,
  contributorUsernames,
  createProjectAction,
  generateTaskId,
  useProjectActionPermissions,
} from "@/modules/cagnotte/components/editors";
import { COMPACT_QUERY_KEYS } from "../constants/queryKeys";
import { batchToText, parseBatch, stageTags, type BatchItem, type BatchStage } from "../lib/batchActions";
import { CompactSelect } from "./CompactSelect";

export interface BatchTarget {
  projectId: string;
  milestoneId: string;
  name: string;
}

interface Report {
  total: number;
  created: number;
  /** Créées, mais une partie des sous-tâches manque. */
  partial: string[];
  failed: BatchItem[];
}

/**
 * Ajout en lot d'actions sur un jalon (legacy) : on colle une liste à puces,
 * on voit ce qui sera créé, on règle statut, priorité et crédits pour tout le
 * lot, ainsi que les personnes à assigner à chaque action. Les créations
 * partent une par une par le même chemin que la création à l'unité
 * (createProjectAction : sous-tâches écrites par chemin, jamais par
 * editaction). Pendant l'envoi, la fenêtre ne se ferme pas — on perdrait le
 * compte rendu — et à la fin seules les lignes en échec restent à relancer.
 */
export function MilestoneBatchDialog({ target, onClose }: { target: BatchTarget | null; onClose: () => void }) {
  const t = useT("modules/compact");
  const [running, setRunning] = useState(false);
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !running && onClose()}>
      <DialogContent
        className="flex max-h-[88dvh] w-[min(44rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none"
        onEscapeKeyDown={(e) => running && e.preventDefault()}
        onPointerDownOutside={(e) => running && e.preventDefault()}
      >
        {target && <BatchView target={target} running={running} setRunning={setRunning} onClose={onClose} />}
        <DialogDescription className="sr-only">{t("batch.description")}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

const STAGES: BatchStage[] = ["todo", "next", "discuter"];
const PRIORITIES = ["low", "medium", "urgent"] as const;

function BatchView({ target, running, setRunning, onClose }: { target: BatchTarget; running: boolean; setRunning: (v: boolean) => void; onClose: () => void }) {
  const t = useT("modules/compact");
  const { me } = useCocolight();
  const queryClient = useQueryClient();
  const { project } = useProjectActionPermissions(target.projectId);
  const [text, setText] = useState("");
  const [stage, setStage] = useState<BatchStage>("todo");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>("low");
  const [credits, setCredits] = useState("1");
  // Assignées à chaque action du lot, comme le champ « Contributeurs » de la création à l'unité.
  const [contributors, setContributors] = useState<SelectMemberValue[]>([]);
  const [progress, setProgress] = useState<{ index: number; name: string } | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const parsed = parseBatch(text);
  const taskCount = parsed.items.reduce((n, i) => n + i.tasks.length, 0);

  const run = async () => {
    if (!project || parsed.items.length === 0 || running) return;
    setRunning(true);
    setReport(null);
    const result: Report = { total: parsed.items.length, created: 0, partial: [], failed: [] };
    const usernames = contributorUsernames(contributors);
    for (const [index, item] of parsed.items.entries()) {
      setProgress({ index: index + 1, name: item.name });
      try {
        const res = await createProjectAction(project, {
          name: item.name,
          status: "todo",
          credits: Math.max(0, Math.round(Number(credits)) || 0),
          milestoneId: target.milestoneId,
          importance: priority,
          tags: stageTags(stage),
          contributorUsernames: usernames,
          subtasks: item.tasks.map((task) => ({ taskId: generateTaskId(), task, checked: false, timeSpent: 0 })),
          userId: me?.id ?? "",
        });
        if (!res.actionId) result.failed.push(item);
        else {
          result.created += 1;
          if (res.subtasksNotSaved) result.partial.push(item.name);
        }
      } catch {
        result.failed.push(item);
      }
    }
    setProgress(null);
    setRunning(false);
    setReport(result);
    // Ne reste à relancer que ce qui a échoué : relancer le tout recréerait les actions déjà là.
    setText(batchToText(result.failed));
    void queryClient.invalidateQueries({ queryKey: COMPACT_QUERY_KEYS.ALL_PREFIX() });
    if (result.failed.length) toast.warning(t("batch.toastFailed", undefined, { count: result.failed.length }));
    else toast.success(t("batch.toastDone", undefined, { count: result.created, name: target.name }));
  };

  const errorText = (kind: string) => t(`batch.error_${kind}`);

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pr-6">
          <ListPlus className="size-5 text-primary" />
          {t("batch.title")}
          <span className="min-w-0 basis-full truncate text-sm font-normal text-muted-foreground sm:basis-auto">{target.name}</span>
        </DialogTitle>
      </DialogHeader>

      <div className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto", running && "pointer-events-none opacity-70")} aria-busy={running}>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="compact-batch-text">{t("batch.label")}</Label>
          <Textarea
            id="compact-batch-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={running}
            rows={7}
            spellCheck={false}
            autoFocus
            placeholder={t("batch.placeholder")}
            aria-describedby="compact-batch-hint"
            className="field-sizing-fixed min-h-32 resize-y bg-background font-mono text-[13px] leading-relaxed md:text-[13px]"
          />
          <span id="compact-batch-hint" className="text-xs text-muted-foreground">
            {t("batch.hint")}
          </span>
        </div>

        {/* Ces réglages valent pour tout le lot : des tâches de même nature, saisies d'un coup. */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="compact-batch-stage" className="text-xs text-muted-foreground">
              {t("batch.stage")}
            </Label>
            <CompactSelect
              id="compact-batch-stage"
              value={stage}
              onChange={setStage}
              disabled={running}
              options={STAGES.map((s) => ({ value: s, label: t(`news.status.${s}`) }))}
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="compact-batch-priority" className="text-xs text-muted-foreground">
              {t("batch.priority")}
            </Label>
            <CompactSelect
              id="compact-batch-priority"
              value={priority}
              onChange={setPriority}
              disabled={running}
              options={PRIORITIES.map((p) => ({ value: p, label: t(`batch.priority_${p}`) }))}
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="compact-batch-credits" className="text-xs text-muted-foreground">
              {t("batch.credits")}
            </Label>
            <Input
              id="compact-batch-credits"
              type="number"
              min={0}
              step={1}
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
              disabled={running}
              className="h-8 bg-background px-2 font-mono tabular-nums"
            />
          </div>
        </div>
        <ActionContributorsField idPrefix="compact-batch" project={project} value={contributors} onChange={setContributors} disabled={running} />

        <section aria-label={t("batch.preview")} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">{t("batch.preview")}</h3>
            <span className="text-xs text-muted-foreground">
              {parsed.items.length === 0 ? t("batch.nothing") : t("batch.count", undefined, { count: parsed.items.length, tasks: taskCount })}
            </span>
          </div>
          {parsed.items.length > 0 && (
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
              {parsed.items.map((item, i) => (
                <li key={i} className="text-sm">
                  <span className="font-medium">{item.name}</span>
                  {item.tasks.length > 0 && (
                    <ul className="ml-4 mt-0.5 list-disc pl-3 text-xs text-muted-foreground marker:text-muted-foreground/50">
                      {item.tasks.map((task, j) => (
                        <li key={j}>{task}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
          {parsed.errors.length > 0 && (
            <ul className="space-y-0.5 text-xs text-destructive">
              {parsed.errors.map((e, i) => (
                <li key={i}>{t("batch.errorLine", undefined, { line: e.line, msg: errorText(e.kind) })}</li>
              ))}
            </ul>
          )}
        </section>

        {report && (
          <section role="status" className="space-y-1 rounded-md border px-3 py-2 text-sm">
            <p className="flex items-center gap-1.5 font-medium">
              <Check className="size-4 text-primary" aria-hidden />
              {t("batch.reportCreated", undefined, { count: report.created, total: report.total })}
            </p>
            {report.partial.map((name) => (
              <p key={name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <AlertTriangle className="size-3.5 text-primary" aria-hidden />
                {t("batch.reportPartial", undefined, { name })}
              </p>
            ))}
            {report.failed.map((item) => (
              <p key={item.name} className="flex items-center gap-1.5 text-xs text-destructive">
                <X className="size-3.5" aria-hidden />
                {t("batch.reportFailed", undefined, { name: item.name })}
              </p>
            ))}
            {report.failed.length > 0 && <p className="text-xs text-muted-foreground">{t("batch.reportRetry")}</p>}
          </section>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t pt-3">
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" aria-live="polite">
          {progress && t("batch.progress", undefined, { index: progress.index, total: parsed.items.length, name: progress.name })}
        </span>
        <button type="button" onClick={onClose} disabled={running} className="h-8 rounded-md border px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
          {t("batch.close")}
        </button>
        <button
          type="button"
          onClick={() => void run()}
          disabled={running || !project || parsed.items.length === 0}
          className="flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
        >
          {running && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
          {parsed.items.length > 0 ? t("batch.submitCount", undefined, { count: parsed.items.length }) : t("batch.submit")}
        </button>
      </div>
    </>
  );
}

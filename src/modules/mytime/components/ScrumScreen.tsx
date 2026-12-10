/**
 * Écran « Scrum » : le scrum du jour pré-rempli depuis le temps déclaré
 * (« Fait ») et la file « Next » (« Demain »), à retoucher puis copier.
 * Pas encore d'enregistrement : il attend un endpoint dédié.
 */
import { useMemo, useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useHydrated } from "@/hooks/useHydrated";
import { useLocalization } from "@/hooks/useLocalization";
import { useT } from "@/hooks/useT";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { useMyActions, useMyPeriod } from "../hooks/useMyTime";
import { dayKey } from "../lib/format";
import { doneText, nextText, scrumMessage } from "../lib/scrum";
import { inScope } from "../lib/selection";

export default function ScrumScreen() {
  const t = useT("modules/mytime");
  const { currentLocale } = useLocalization();
  const { scope } = useMyTimeContext();
  const today = useMyPeriod(1);
  const next = useMyActions("next");
  const hydrated = useHydrated();
  const dateLabel = hydrated ? new Date().toLocaleDateString(currentLocale, { weekday: "long", day: "numeric", month: "long" }) : "";

  const generatedDone = useMemo(() => {
    const actions = (today.data?.actions ?? []).filter((a) => inScope(scope, a.projectId));
    return doneText(actions, dayKey(new Date())) || t("scrum.nothingTracked");
  }, [today.data, scope, t]);
  const generatedNext = useMemo(() => nextText((next.data ?? []).filter((a) => inScope(scope, a.parentId))), [next.data, scope]);

  // `null` : le texte généré, qui suit les données ; une saisie le remplace.
  const [doneDraft, setDone] = useState<string | null>(null);
  const [nextDraft, setTomorrow] = useState<string | null>(null);
  const [blockers, setBlockers] = useState("");
  const [copied, setCopied] = useState(false);
  const done = doneDraft ?? (today.data ? generatedDone : "");
  const tomorrow = nextDraft ?? generatedNext;

  const copy = async () => {
    const message = scrumMessage(
      { title: t("scrum.message.title", undefined, { date: dateLabel }), done: t("scrum.message.done"), next: t("scrum.message.next"), blockers: t("scrum.message.blockers") },
      { done, next: tomorrow, blockers },
    );
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error(t("scrum.copyFailed"));
    }
  };

  return (
    <div className="space-y-4 pb-6">
      <header className="pt-2">
        <h1 className="text-3xl font-bold">{t("scrum.title")}</h1>
        <p className="min-h-5 text-sm text-muted-foreground first-letter:uppercase">{dateLabel}</p>
      </header>

      <button
        type="button"
        onClick={() => {
          setDone(null);
          setTomorrow(null);
        }}
        className="mt-glass flex w-full items-center justify-center gap-2 rounded-2xl p-3 text-sm font-medium text-primary"
      >
        <Sparkles className="size-4" /> {t("scrum.regenerate")}
      </button>

      <Field label={t("scrum.done")} value={done} onChange={setDone} rows={6} mono />
      <Field label={t("scrum.next")} value={tomorrow} onChange={setTomorrow} rows={3} placeholder={t("scrum.nextPlaceholder")} />
      <Field label={t("scrum.blockers")} value={blockers} onChange={setBlockers} rows={2} placeholder={t("scrum.blockersPlaceholder")} />

      <button type="button" onClick={() => void copy()} className="mt-gradient mt-glow inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3 font-semibold active:scale-[0.98]">
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? t("scrum.copied") : t("scrum.copy")}
      </button>
    </div>
  );
}

function Field({ label, value, onChange, rows, mono, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows: number; mono?: boolean; placeholder?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // Grandit avec la liste (une ligne par action ou sous-tâche), plafonnée.
        rows={Math.min(Math.max(rows, value.split("\n").length + 1), 16)}
        placeholder={placeholder}
        className={cn("mt-glass mt-1.5 field-sizing-fixed resize-none rounded-2xl p-3 text-sm shadow-none md:text-sm", mono && "font-mono text-xs leading-relaxed md:text-xs")}
      />
    </label>
  );
}

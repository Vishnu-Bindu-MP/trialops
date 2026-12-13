// Shared look for all TrialOps pages: colours with meaning, pills, page heading

export type Tone = "critical" | "warn" | "good" | "neutral" | "info";

export const TONE = {
  critical: { edge: "border-l-critical-bar", text: "text-critical", soft: "bg-critical-soft", bar: "bg-critical-bar" },
  warn: { edge: "border-l-warn-bar", text: "text-warn", soft: "bg-warn-soft", bar: "bg-warn-bar" },
  good: { edge: "border-l-good-bar", text: "text-good", soft: "bg-good-soft", bar: "bg-good-bar" },
  neutral: { edge: "border-l-neutral-bar", text: "text-neutral", soft: "bg-neutral-soft", bar: "bg-neutral-bar" },
  info: { edge: "border-l-info-bar", text: "text-ink", soft: "bg-neutral-soft", bar: "bg-info-bar" },
};

// Small coloured label, always icon + word (never colour alone)
export function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${t.text} ${t.soft}`}>
      {children}
    </span>
  );
}

// Same 40% rule everywhere: 40%+ on track, 25-39% behind, under 25% far behind
export function siteStatus(pct: number): { tone: Tone; icon: string; label: string } {
  if (pct >= 40) return { tone: "good", icon: "✓", label: "On track" };
  if (pct >= 25) return { tone: "warn", icon: "▲", label: "Behind" };
  return { tone: "critical", icon: "!", label: "Far behind" };
}

// Page heading: "Title · Accent" in the serif font, with a grey line under it
export function PageHeader({ title, accent, subtitle, children }: {
  title: string; accent?: string; subtitle?: string; children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end gap-3">
      <div className="mr-auto flex flex-col gap-1">
        <h1 className="font-serif text-[32px] font-semibold leading-tight">
          {title}
          {accent ? <> · <span className="italic text-brand">{accent}</span></> : null}
        </h1>
        {subtitle ? <span className="text-sm text-ink-2">{subtitle}</span> : null}
      </div>
      {children}
    </header>
  );
}
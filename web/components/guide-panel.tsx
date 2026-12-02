// The five waiting lines as one plain panel: what is happening, how long, whether you must act, whether you
// can leave, and where the money is.

import { cx } from "@/lib/cx";
import type { Guide } from "@/lib/guide";

export function GuidePanel({ guide, compact, className }: { guide: Guide; compact?: boolean; className?: string }) {
  const rows: [string, string][] = [
    ["What", guide.what],
    ["How long", guide.howLong],
    ["You", guide.needYou],
    ["Leave?", guide.canLeave],
    ["Money", guide.money],
  ];
  return (
    <section className={cx(compact ? "" : "panel p-4", className)} aria-label={guide.title}>
      {!compact && <h3 className="head mb-2 text-lg">{guide.title}</h3>}
      <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="smallcaps pt-0.5 text-ink-3">{k}</dt>
            <dd className="text-ink-2">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

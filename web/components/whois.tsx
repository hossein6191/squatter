// A WHOIS-style record: registry fields in monospace, one per ruled line, with the registry stamp across the
// top right. And the stamp on its own, for lists.

import Link from "next/link";
import * as React from "react";

import { cx } from "@/lib/cx";
import type { Stamp as StampT } from "@/lib/standard";

export function Stamp({ stamp, size = "md", className }: { stamp: StampT; size?: "sm" | "md" | "lg"; className?: string }) {
  return <span className={cx("stamp", `stamp-${stamp.tone}`, size === "sm" ? "text-[12px] !border-2 !px-2" : size === "lg" ? "text-[26px] sm:text-[32px]" : "text-[18px]", className)}>{stamp.text}</span>;
}

export type Field = [string, React.ReactNode];

export function Whois({ title, fields, stamp, href, className }: { title?: string; fields: Field[]; stamp?: StampT; href?: string; className?: string }) {
  return (
    <div className={cx("whois overflow-hidden px-4 py-2 sm:px-5", className)}>
      {stamp && (
        <div className="pointer-events-none absolute right-3 bottom-3 sm:right-6 sm:bottom-5">
          <Stamp stamp={stamp} size="lg" />
        </div>
      )}
      {title && <p className="text-ink-3">{href ? <Link href={href} className="link">{title}</Link> : title}</p>}
      <dl>
        {fields.map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-wrap gap-x-2">
            <dt className="whois-key shrink-0">{k}:</dt>
            <dd className="min-w-0 break-all">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

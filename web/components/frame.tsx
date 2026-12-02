"use client";

// The browser window every page sits in: a tab strip with the page's title, an address bar that carries the
// route (the wallet sits at its right like an extension), and a bookmarks bar that is the site's navigation.

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

import { IconBack, IconLock, IconReload, IconStar } from "@/components/icons";
import { WalletButton, WrongChainBanner } from "@/components/wallet";
import { contractAddress, addressUrl } from "@/lib/chain";
import { EVIDENCE_CONTRACT, REPO_URL } from "@/lib/config";
import { cx } from "@/lib/cx";

const MARKS: [string, string][] = [
  ["/", "Home"],
  ["/try", "Try it"],
  ["/complaints", "Complaints"],
  ["/mine", "My complaints"],
  ["/standard", "The standard"],
];

const TITLES: [RegExp, string][] = [
  [/^\/$/, "Squatter: domain disputes, read by the network"],
  [/^\/try/, "Try it: file, answer, decide"],
  [/^\/complaints/, "Every complaint"],
  [/^\/complaint\//, "Complaint record"],
  [/^\/domain\//, "Domain record"],
  [/^\/mine/, "My complaints"],
  [/^\/standard/, "The standard"],
];

export function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const title = TITLES.find(([re]) => re.test(path))?.[1] ?? "Squatter";
  return (
    <div className="mx-auto w-full max-w-[1160px] px-0 py-0 sm:px-5 sm:py-6">
      <div className="window min-h-screen sm:min-h-0">
        {/* tab strip */}
        <div className="flex items-end gap-2 bg-chrome px-3 pt-2">
          <span className="mb-2.5 hidden gap-1.5 sm:flex" aria-hidden="true">
            <i className="size-3 rounded-full bg-[#ef6a5e]" />
            <i className="size-3 rounded-full bg-[#f5bf4f]" />
            <i className="size-3 rounded-full bg-[#61c554]" />
          </span>
          <div className="flex min-w-0 max-w-[22rem] flex-1 items-center gap-2 rounded-t-lg bg-chrome-2 px-3 py-1.5 text-[13px]">
            <Favicon />
            <span className="truncate">{title}</span>
          </div>
        </div>
        {/* toolbar */}
        <div className="flex items-center gap-2 border-b border-rule bg-chrome-2 px-2 py-1.5 sm:px-3">
          <button type="button" onClick={() => history.back()} className="hidden rounded-full p-1.5 text-ink-2 hover:bg-chrome sm:block" aria-label="Back">
            <IconBack />
          </button>
          <button type="button" onClick={() => location.reload()} className="hidden rounded-full p-1.5 text-ink-2 hover:bg-chrome sm:block" aria-label="Reload">
            <IconReload />
          </button>
          <div className="omnibox flex min-w-0 flex-1 items-center gap-2 px-3 py-1 text-[13.5px]">
            <IconLock size={13} className="shrink-0 text-ink-3" />
            <span className="mono min-w-0 truncate">
              <span className="text-ink-3">squatter/</span>
              {decodeURIComponent(path.slice(1))}
            </span>
            <IconStar size={13} className="ml-auto hidden shrink-0 text-ink-3 sm:block" />
          </div>
          <WalletButton />
        </div>
        {/* bookmarks bar */}
        <nav className="flex gap-1 overflow-x-auto border-b border-rule bg-page px-2 py-1 text-[13px] sm:px-3" aria-label="Site">
          {MARKS.map(([href, label]) => {
            const on = href === "/" ? path === "/" : path.startsWith(href) || (href === "/complaints" && path.startsWith("/complaint/"));
            return (
              <Link key={href} href={href} className={cx("flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1", on ? "bg-link-wash font-semibold text-link" : "text-ink-2 hover:bg-chrome-2")}>
                <span aria-hidden="true" className={cx("size-1.5 rounded-full", on ? "bg-link" : "bg-ink-3/50")} />
                {label}
              </Link>
            );
          })}
        </nav>
        <WrongChainBanner />
        <main id="main" className="px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-rule bg-chrome-2 px-4 py-4 text-xs text-ink-3 sm:px-8">
          <p>
            GenLayer Studio, chain 61999. Demo register{" "}
            <a className="mono link" href={addressUrl(contractAddress())} target="_blank" rel="noreferrer">
              {contractAddress().slice(0, 10)}…
            </a>{" "}
            and the evidence register{" "}
            <a className="mono link" href={addressUrl(EVIDENCE_CONTRACT)} target="_blank" rel="noreferrer">
              {EVIDENCE_CONTRACT.slice(0, 10)}…
            </a>{" "}
            run the same code. Every name here is fictional (.example). &ldquo;Transfer ordered&rdquo; is an on-chain record, not a registrar transfer.
            {REPO_URL && (
              <>
                {" "}
                <a className="link" href={REPO_URL} target="_blank" rel="noreferrer">
                  Source
                </a>
                .
              </>
            )}
          </p>
        </footer>
      </div>
    </div>
  );
}

export function Favicon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="14" fill="#1b1f24" />
      <rect x="10" y="16" width="44" height="10" rx="5" fill="#fcfcfa" />
      <rect x="10" y="32" width="26" height="4" rx="2" fill="#aab3bf" />
      <rect x="10" y="41" width="20" height="4" rx="2" fill="#aab3bf" />
      <g transform="rotate(-12 46 44)">
        <rect x="34" y="35" width="24" height="16" rx="2" fill="none" stroke="#e0473d" strokeWidth="3.5" />
      </g>
    </svg>
  );
}

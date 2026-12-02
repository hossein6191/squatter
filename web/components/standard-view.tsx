"use client";

// rules() word for word, as the demo register returns it: the seven questions, how they combine, who may do
// what, where the money goes.

import { ReadProblem } from "@/components/read-problem";
import { useRead } from "@/components/use-read";
import { Whois } from "@/components/whois";
import { readRules } from "@/lib/chain";

const text = (v: unknown): string => (typeof v === "string" ? v : Array.isArray(v) ? v.map(text).join(", ") : v && typeof v === "object" ? JSON.stringify(v) : String(v ?? ""));
const entries = (v: unknown): [string, string][] => (v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, text(x)]) : []);

export function StandardView() {
  const state = useRead(readRules, ["rules"]);
  const r = state.data;
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="head text-3xl">The standard</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          Below is <span className="mono">rules()</span> from the demo register, word for word. It is closed: the validators answer these seven questions about the page and nothing else, and code (not a model) turns the answers into an outcome.
        </p>
      </header>
      {!r ? (
        <ReadProblem state={state} what="the rules" />
      ) : (
        <>
          <section>
            <h2 className="head mb-2 text-xl">The seven questions</h2>
            <ol className="flex flex-col gap-2">
              {entries(r.standard).map(([k, q], i) => (
                <li key={k} className="panel flex gap-3 p-3 text-sm">
                  <span className="mono w-20 shrink-0 font-bold">{k}</span>
                  <span>
                    {q} <span className="text-ink-3">({i < 4 ? "bad faith" : "legitimate use"})</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          {(["outcomes", "letters", "answers", "who", "money", "sizes"] as const).map((key) => (
            <section key={key}>
              <h2 className="head mb-2 text-xl capitalize">{key}</h2>
              <Whois fields={entries(r[key])} />
            </section>
          ))}
          <section>
            <h2 className="head mb-2 text-xl">How it is read</h2>
            <Whois fields={(["mask", "askings", "compared", "not_asked", "page", "where", "untrusted", "transfer"] as const).map((k) => [k, text(r[k])])} />
          </section>
        </>
      )}
    </div>
  );
}

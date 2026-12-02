// Small formatters the pages share. Pure, so node runs them in tests/unit.

export const GEN = 10n ** 18n;

/** "0.2 GEN": up to `decimals` decimals, trailing zeros dropped. Accepts atto as bigint or a decimal string. */
export function gen(atto: bigint | string, decimals = 4): string {
  let v: bigint;
  try {
    v = typeof atto === "bigint" ? atto : BigInt(atto || "0");
  } catch {
    v = 0n;
  }
  const neg = v < 0n;
  if (neg) v = -v;
  const whole = v / GEN;
  const frac = (v % GEN).toString().padStart(18, "0").slice(0, decimals).replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""} GEN`;
}

/** "0.25" (GEN, as typed) into atto; null when it is not a plain positive decimal with at most 18 places. */
export function parseGen(text: string): bigint | null {
  const t = text.trim();
  if (!/^\d{1,6}(\.\d{1,18})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  return BigInt(w) * GEN + BigInt(f.padEnd(18, "0"));
}

/** A sentence: first letter capital, one full stop at the end. */
export function sentence(text: string): string {
  const t = String(text ?? "").trim().replace(/\s+/g, " ");
  if (!t) return "";
  const s = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(s) ? s : s + ".";
}

/** Seconds as "14 min 05 s", "2 h 10 min", "45 s"; "0 s" for anything not positive. */
export function span(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")} min`;
  return `${Math.floor(s / 86400)} d ${Math.floor((s % 86400) / 3600)} h`;
}

/** A chain instant (seconds) as "2026-11-27 14:05 UTC"; "—" for 0. */
export function utc(seconds: number): string {
  if (!seconds) return "—";
  const d = new Date(seconds * 1000);
  return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

export const short = (a: string) => (a && a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-4) : a);

/** "D12" → 12; anything else 0. */
export const idNumber = (id: string) => (/^D[1-9]\d{0,8}$/.test(id) ? Number(id.slice(1)) : 0);

/** A complaint id as typed or linked: "d7", " D7 " → "D7"; anything else "". */
export function parseComplaintId(raw: string): string {
  const t = String(raw ?? "").trim().toUpperCase();
  return /^D[1-9]\d{0,8}$/.test(t) ? t : "";
}

/** A domain name as typed or linked, lowercase; "" when it is not a plain name the contract would take. */
export function parseDomain(raw: string): string {
  const t = decodeURIComponent(String(raw ?? "")).trim().toLowerCase();
  if (t.length > 80) return "";
  const labels = t.split(".");
  if (labels.length < 2 || labels.length > 4) return "";
  if (!labels.every((l) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l))) return "";
  return /^[a-z]+$/.test(labels[labels.length - 1]) ? t : "";
}

export const isAddress = (a: string) => /^0x[0-9a-f]{40}$/.test(String(a ?? "").trim().toLowerCase());

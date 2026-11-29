import type { ReactNode } from "react";
import { cx } from "./ui";

export const inputClass =
  "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-[15px] outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary disabled:opacity-60";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Message({ tone, children }: { tone: "good" | "bad" | "warn"; children: ReactNode }) {
  return (
    <p
      className={cx(
        "rounded-xl px-3.5 py-2.5 text-sm",
        tone === "good" ? "bg-income/10 text-income" : tone === "bad" ? "bg-danger/10 text-danger" : "bg-warn/10 text-warn"
      )}
    >
      {children}
    </p>
  );
}
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(" ");

// ─── Icons (drawn here, so no icon library can break) ─────────
export type IconName =
  | "home" | "wallet" | "users" | "list" | "more" | "bell" | "plus" | "send" | "down" | "vault" | "chart"
  | "calendar" | "split" | "settings" | "logout" | "x" | "check" | "chevron" | "alert" | "shield" | "loans";

const PATHS: Record<IconName, ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  wallet: (<><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M3 10h18" /><circle cx="16.5" cy="15" r="1" /></>),
  users: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14.2c2.6.2 4.5 2 4.5 4.8" /></>),
  list: (<><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>),
  more: (<><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>),
  bell: (<><path d="M6 9a6 6 0 1 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9z" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  plus: <path d="M12 5v14M5 12h14" />,
  send: <path d="M7 17 17 7M8 7h9v9" />,
  down: <path d="M17 7 7 17M16 17H7V8" />,
  vault: (<><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>),
  chart: <path d="M4 20V11M10 20V5M16 20v-8M3 20h18" />,
  calendar: (<><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>),
  split: (<><path d="M12 4v6M12 10l-6 6M12 10l6 6" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>),
  settings: (<><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>),
  logout: <path d="M15 8l4 4-4 4M19 12H9M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.5 10 17.5 19 7.5" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  alert: (<><path d="M12 4 3 20h18z" /><path d="M12 10v4M12 17.5v.01" /></>),
  shield: <path d="M12 3 4.5 6v5.5c0 4.5 3.2 7.8 7.5 9.5 4.3-1.7 7.5-5 7.5-9.5V6z" />,
  loans: (<><path d="M3 10 12 4l9 6z" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></>),
};

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}

// ─── Small building blocks ────────────────────────────────────
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx("inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)}
      role="status"
      aria-label="Loading"
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-muted/70", className)} />;
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
const BUTTON: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primaryHover",
  secondary: "border border-border bg-secondary text-foreground hover:bg-secondary/70",
  ghost: "text-muted-foreground hover:bg-secondary hover:text-foreground",
  danger: "bg-danger/10 text-danger hover:bg-danger/20",
};

export function Button({
  variant = "primary",
  loading = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        BUTTON[variant],
        className
      )}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

type Tone = "neutral" | "good" | "warn" | "bad" | "info";
const PILL: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  good: "bg-income/10 text-income",
  warn: "bg-warn/10 text-warn",
  bad: "bg-danger/10 text-danger",
  info: "bg-primary/10 text-primary",
};

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", PILL[tone])}>{children}</span>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="text-base font-medium">{title}</p>
      {text && <p className="max-w-xs text-sm text-muted-foreground">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
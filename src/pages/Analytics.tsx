/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { analyticsAPI, errorText } from "../services/api";
import { Button, EmptyState, Skeleton, cx } from "../components/shared/ui";
import { kes, shortDate } from "../lib/format";

// Category colours. Changed in this one place when the new theme is agreed.
const PALETTE = ["#4c8dff", "#8b7bff", "#f5b544", "#2fd38a", "#ff8a5c", "#5ad1e6", "#c58bff", "#8a97b5"];

type Period = "month" | "last_month" | "30d" | "all";
const PERIODS: { key: Period; label: string }[] = [
  { key: "month", label: "This month" },
  { key: "last_month", label: "Last month" },
  { key: "30d", label: "30 days" },
  { key: "all", label: "All time" },
];

const SAMPLE = [3, 5, 4, 7, 6, 9, 8, 11, 9, 12].map((v, i) => ({ i, v }));

const compact = (n: number): string =>
  n >= 1_000_000 ? `${Math.round(n / 100_000) / 10}M` : n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n));

const monthLabel = (m: string): string => new Date(`${m}-01T12:00:00`).toLocaleDateString("en-KE", { month: "short" });

const AXIS = { fill: "var(--muted-foreground)", fontSize: 11 };

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { key: T; label: string }[]; onChange: (k: T) => void }) {
  return (
    <div className="inline-flex rounded-xl bg-secondary p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.key}
          role="tab"
          aria-selected={value === o.key}
          onClick={() => onChange(o.key)}
          className={cx(
            "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
            value === o.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Card({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, note, warn }: { label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="num mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {note && <p className={cx("mt-1 text-xs", warn ? "text-warn" : "text-muted-foreground")}>{note}</p>}
    </div>
  );
}

function ChartTip({ active, payload, label, format }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-card">
      <p className="text-muted-foreground">{format ? format(label) : label}</p>
      <p className="num mt-0.5 text-sm font-semibold">{kes(payload[0].value)}</p>
    </div>
  );
}

// A ring that fills as a limit is used up.
function Ring({ title, limit, spent, reset }: { title: string; limit: number; spent: number; reset: string }) {
  const pct = limit > 0 ? (spent / limit) * 100 : 0;
  const v = Math.min(100, Math.max(0, pct));
  const r = 34;
  const c = 2 * Math.PI * r;
  const color = v >= 100 ? "var(--destructive)" : v >= 80 ? "var(--color-warn)" : "var(--primary)";
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-20 w-20 shrink-0">
        <svg viewBox="0 0 84 84" className="h-20 w-20 -rotate-90">
          <circle cx="42" cy="42" r={r} fill="none" stroke="var(--secondary)" strokeWidth="8" />
          <circle cx="42" cy="42" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} />
        </svg>
        <span className="num absolute inset-0 grid place-items-center text-sm font-semibold">{Math.round(pct)}%</span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="num text-sm text-muted-foreground">
          {kes(spent)} of {kes(limit)}
        </p>
        <p className="text-xs text-muted-foreground">{reset}</p>
      </div>
    </div>
  );
}

interface Props {
  summary?: any;
  [key: string]: unknown;
}

export function AnalyticsPage({ summary }: Props) {
  const [overview, setOverview] = useState<any | null>(null);
  const [groups, setGroups] = useState<any | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [view, setView] = useState<"days" | "months">("days");
  const [period, setPeriod] = useState<Period>("month");
  const [cats, setCats] = useState<any | null>(null);
  const [catsFailed, setCatsFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(null);
    setOverview(null);
    const [ov, gr] = await Promise.allSettled([analyticsAPI.getOverview(), analyticsAPI.groups()]);
    if (ov.status === "rejected") {
      setFailed(errorText(ov.reason));
      return;
    }
    setOverview(ov.value);
    setGroups(gr.status === "fulfilled" ? gr.value : null);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let alive = true;
    setCats(null);
    setCatsFailed(false);
    analyticsAPI
      .categories(period)
      .then((d: any) => {
        if (alive) setCats(d);
      })
      .catch(() => {
        if (alive) setCatsFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [period]);

  const title = <h2 className="text-2xl font-semibold tracking-tight lg:hidden">Spending insights</h2>;

  if (failed) {
    return (
      <div className="space-y-6">
        {title}
        <div className="rounded-2xl border border-border bg-card">
          <EmptyState title="We couldn't load your insights" text={failed} action={<Button onClick={() => void load()}>Try again</Button>} />
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="space-y-6">
        {title}
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const s = overview.summary ?? {};
  const change: number | null = s.spendChangePercent ?? null;
  const days: { date: string; amount: number }[] = overview.dailySpending ?? [];
  const months = (overview.monthlySpending ?? []).map((m: any) => ({ ...m, label: monthLabel(m.month) }));
  const hasSpending = days.some((d) => d.amount > 0) || months.some((m: any) => m.amount > 0);

  const changeNote =
    change === null ? "Nothing was spent last month to compare" : change === 0 ? "The same as last month" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than last month`;

  const top = period === "month" && cats?.categories?.[0] && cats.categories[0].name !== "No category" ? cats.categories[0].name : null;
  const sentence = !hasSpending
    ? "Once you start spending, a short summary of your month appears here."
    : `You spent ${kes(s.monthlySpend ?? 0)} this month${change !== null && change !== 0 ? `, ${Math.abs(change)}% ${change > 0 ? "more" : "less"} than last month` : ""}.${top ? ` ${top} was your biggest category.` : ""}`;

  const lim = summary?.limits;
  const g = groups?.totals;
  const groupList: any[] = groups?.groups ?? [];
  const groupBars = g
    ? [
        { name: "You paid in", v: g.contributed },
        { name: "Payouts received", v: g.payoutsReceived },
        { name: "Borrowed", v: g.borrowed },
        { name: "Still owed", v: g.stillOwed },
      ]
    : [];

  return (
    <div className="space-y-6">
      {title}

      <p className="text-[15px] text-muted-foreground">{sentence}</p>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Spent this month" value={kes(s.monthlySpend ?? 0)} note={changeNote} warn={change !== null && change > 0} />
        <Stat label="Money in, all time" value={kes(s.moneyIn ?? 0)} />
        <Stat label="Fees paid, all time" value={kes(s.feesPaid ?? 0)} />
      </div>

      <Card
        title="Your spending"
        right={
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { key: "days", label: "Days this month" },
              { key: "months", label: "Last 6 months" },
            ]}
          />
        }
      >
        <div className="relative h-60 w-full">
          {hasSpending ? (
            <ResponsiveContainer width="100%" height="100%">
              {view === "days" ? (
                <AreaChart data={days} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(8)} tickLine={false} axisLine={false} tick={AXIS} interval="preserveStartEnd" minTickGap={14} />
                  <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={AXIS} width={48} />
                  <Tooltip content={<ChartTip format={(d: string) => shortDate(d)} />} cursor={{ stroke: "var(--border)" }} />
                  <Area type="monotone" dataKey="amount" stroke="var(--primary)" strokeWidth={2} fill="url(#spendFill)" />
                </AreaChart>
              ) : (
                <BarChart data={months} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} />
                  <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={AXIS} width={48} />
                  <Tooltip content={<ChartTip format={(l: string) => l} />} cursor={{ fill: "var(--secondary)" }} />
                  <Bar dataKey="amount" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          ) : (
            <>
              <div className="h-full w-full opacity-30">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={SAMPLE} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                    <Area type="monotone" dataKey="v" stroke="var(--muted-foreground)" strokeWidth={2} fill="var(--muted-foreground)" fillOpacity={0.15} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-base font-medium">Your spending will appear here</p>
                  <p className="mt-1 text-sm text-muted-foreground">Send money, withdraw or pay a shared expense to start.</p>
                </div>
              </div>
            </>
          )}
        </div>
      </Card>

      <Card title="Where your money went" right={<Segmented value={period} onChange={setPeriod} options={PERIODS} />}>
        {catsFailed ? (
          <EmptyState title="We couldn't load this" text="Check your connection and pick a period again." />
        ) : !cats ? (
          <Skeleton className="h-44 w-full" />
        ) : cats.categories.length === 0 ? (
          <div className="flex flex-col items-center gap-5 py-4 sm:flex-row sm:gap-8">
            <div className="h-44 w-44 shrink-0 rounded-full border-[18px] border-secondary" />
            <div className="text-center sm:text-left">
              <p className="text-base font-medium">Nothing spent in this period</p>
              <p className="mt-1 text-sm text-muted-foreground">Tag your payments with a category to see where your money goes.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
            <div className="relative h-44 w-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={cats.categories} dataKey="amount" nameKey="name" innerRadius="66%" outerRadius="100%" paddingAngle={cats.categories.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false}>
                    {cats.categories.map((c: any, i: number) => (
                      <Cell key={c.categoryId ?? "none"} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-xs text-muted-foreground">Total spent</p>
                  <p className="num text-base font-semibold">{kes(cats.total)}</p>
                </div>
              </div>
            </div>
            <ul className="w-full flex-1 space-y-3">
              {cats.categories.map((c: any, i: number) => (
                <li key={c.categoryId ?? "none"} className="flex items-center gap-3 text-[15px]">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="num font-medium">{kes(c.amount)}</span>
                  <span className="num w-12 text-right text-xs text-muted-foreground">{c.percent}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {lim?.daily && lim?.monthly && (
        <Card title="Your spending limits">
          <div className="grid gap-6 sm:grid-cols-2">
            <Ring title="Daily limit" limit={Number(lim.daily.limit)} spent={Number(lim.daily.spent)} reset="Resets at midnight" />
            <Ring title="Monthly limit" limit={Number(lim.monthly.limit)} spent={Number(lim.monthly.spent)} reset="Resets on the 1st" />
          </div>
        </Card>
      )}

      {groupList.length > 0 && g && (
        <Card title="Your groups">
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupBars} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} tick={AXIS} width={110} />
                <Tooltip content={<ChartTip format={(l: string) => l} />} cursor={{ fill: "var(--secondary)" }} />
                <Bar dataKey="v" fill="var(--primary)" radius={[0, 6, 6, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-4 divide-y divide-border">
            {groupList.map((gr: any) => (
              <li key={gr.groupId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium">{gr.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {gr.paidContributions} paid{gr.missedContributions > 0 ? `, ${gr.missedContributions} missed` : ""}
                  </p>
                </div>
                <p className="num text-[15px] font-semibold">{kes(gr.contributed)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {overview.definition && <p className="px-1 text-xs text-muted-foreground">{overview.definition}</p>}
    </div>
  );
}
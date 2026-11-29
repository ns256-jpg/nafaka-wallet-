/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { analyticsAPI, groupsAPI, loansAPI, transactionsAPI, vaultAPI, walletAPI } from "../services/api";
import { EmptyState, Icon, Pill, Skeleton, cx } from "../components/shared/ui";
import type { IconName } from "../components/shared/ui";
import { firstName, greeting, kes, money, shortDate } from "../lib/format";

interface Props {
  summary: any;
  user?: any;
  navigate: (key: string) => void;
  openGroup: (id: string) => void;
  [key: string]: unknown;
}

interface Data {
  activity: any[];
  days: { date: string; amount: number }[];
  monthSpend: number;
  groups: any[];
  requests: any[];
  toReview: any[];
  vault: any | null;
}

const INCOMING = new Set(["DEPOSIT", "RECEIVE", "BILL_SPLIT_IN", "GROUP_PAYOUT", "LOAN_DISBURSEMENT"]);

const ACTIONS: { label: string; icon: IconName; tab: string }[] = [
  { label: "Add money", icon: "plus", tab: "deposit" },
  { label: "Send", icon: "send", tab: "send" },
  { label: "Request", icon: "down", tab: "request" },
  { label: "Withdraw", icon: "wallet", tab: "withdraw" },
];

// The last two weeks of spending as bars. Today is the blue one.
function SpendStrip({ days, total }: { days: { date: string; amount: number }[]; total: number }) {
  const last = days.slice(-14);
  const max = Math.max(1, ...last.map((d) => d.amount));
  const w = 280;
  const h = 44;
  const gap = 4;
  const bw = last.length > 0 ? (w - gap * (last.length - 1)) / last.length : w;
  return (
    <div className="mt-6">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-11 w-full" role="img" aria-label="Your spending over the last days">
        {last.map((d, i) => {
          const bh = Math.max(2, (d.amount / max) * h);
          return <rect key={d.date} x={i * (bw + gap)} y={h - bh} width={bw} height={bh} rx={2} className={i === last.length - 1 ? "fill-primary" : "fill-foreground/20"} />;
        })}
      </svg>
      <p className="mt-2 text-xs text-muted-foreground">{total > 0 ? `You have spent ${kes(total)} this month` : "No spending yet this month"}</p>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: { label: string; onClick: () => void }; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {action && (
          <button onClick={action.onClick} className="text-sm text-primary hover:underline">
            {action.label}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function ActivityRow({ t }: { t: any }) {
  const incoming = INCOMING.has(t.type);
  const settled = t.status === "SUCCESS";
  return (
    <li className="flex items-center gap-3 py-3.5">
      <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-full", incoming ? "bg-income/10 text-income" : "bg-secondary text-muted-foreground")}>
        <Icon name={incoming ? "down" : "send"} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{t.description}</p>
        <p className="flex gap-3 text-xs text-muted-foreground">
          <span>{shortDate(t.createdAt)}</span>
          {t.referenceCode && <span className="num truncate">{t.referenceCode}</span>}
        </p>
      </div>
      <div className="text-right">
        <p className={cx("num text-[15px] font-semibold", !settled ? "text-muted-foreground" : incoming ? "text-income" : "")}>
          {incoming ? "+" : "\u2212"}
          {money(t.amount)}
        </p>
        {t.status === "PENDING" && <Pill tone="warn">Pending</Pill>}
        {t.status === "FAILED" && <Pill tone="bad">Failed</Pill>}
      </div>
    </li>
  );
}

export function DashboardPage({ summary, user, navigate, openGroup }: Props) {
  const [data, setData] = useState<Data | null>(null);
  const [hidden, setHidden] = useState(() => localStorage.getItem("nafaka_hide_balance") === "1");
  const balanceKey = summary?.balance;

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [tx, ov, gr, rq, ln, vt] = await Promise.allSettled([
        transactionsAPI.getAll(1, 6),
        analyticsAPI.getOverview(),
        groupsAPI.getAll(),
        walletAPI.requests("incoming"),
        loansAPI.mine(),
        vaultAPI.get(),
      ]);
      if (!alive) return;
      const val = (r: PromiseSettledResult<any>): any => (r.status === "fulfilled" ? r.value : null);
      setData({
        activity: val(tx)?.transactions ?? [],
        days: val(ov)?.dailySpending ?? [],
        monthSpend: Number(val(ov)?.summary?.monthlySpend ?? 0),
        groups: val(gr)?.groups ?? [],
        requests: (val(rq)?.requests ?? []).filter((r: any) => r.status === "PENDING"),
        toReview: val(ln)?.toReview ?? [],
        vault: val(vt),
      });
    })();
    return () => {
      alive = false;
    };
  }, [balanceKey]);

  const open = (tab: string) => {
    sessionStorage.setItem("wallet_tab", tab);
    navigate("Wallet");
  };

  const toggleHidden = () => {
    const next = !hidden;
    setHidden(next);
    localStorage.setItem("nafaka_hide_balance", next ? "1" : "0");
  };

  if (!summary) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  const [whole, cents] = money(summary.balance).split(".");
  const waitingIn = Number(summary.pending?.deposits?.amount ?? 0);
  const waitingOut = Number(summary.pending?.withdrawals?.amount ?? 0);
  const name = firstName(summary.fullName || user?.fullName);

  const attention: { text: string; go: () => void }[] = [];
  if (summary.pin && summary.pin.isSet === false) attention.push({ text: "Set your PIN so you can send money", go: () => navigate("Settings") });
  if (summary.phoneVerified === false) attention.push({ text: "Verify your phone to withdraw to M-Pesa", go: () => open("withdraw") });
  if (data && data.requests.length > 0) attention.push({ text: `${data.requests.length} money ${data.requests.length === 1 ? "request is" : "requests are"} waiting for you`, go: () => open("request") });
  if (data && data.toReview.length > 0) attention.push({ text: `${data.toReview.length} ${data.toReview.length === 1 ? "loan needs" : "loans need"} your approval`, go: () => navigate("Loans") });
  const invites = data ? data.groups.filter((g) => g.myStatus === "INVITED") : [];
  invites.forEach((g) => attention.push({ text: `You are invited to join ${g.name}`, go: () => navigate("Groups") }));

  const myGroups = data ? data.groups.filter((g) => g.myStatus === "ACTIVE" && g.status !== "CLOSED").slice(0, 3) : [];
  const vault = data?.vault;
  const pct = Math.min(100, Number(vault?.progressPercent ?? 0));

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-semibold tracking-tight lg:hidden">
        {greeting()}
        {name ? `, ${name}` : ""}
      </h2>

      <section className="ledger rounded-3xl p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Wallet balance</p>
          <button onClick={toggleHidden} className="text-xs text-muted-foreground hover:text-foreground">
            {hidden ? "Show" : "Hide"}
          </button>
        </div>
        <p className="num mt-2 flex items-baseline gap-2 text-5xl font-semibold tracking-tight sm:text-6xl">
          <span className="text-xl font-medium text-muted-foreground sm:text-2xl">KES</span>
          {hidden ? (
            <span>••••••</span>
          ) : (
            <>
              <span>{whole}</span>
              <span className="text-2xl text-muted-foreground sm:text-3xl">.{cents}</span>
            </>
          )}
        </p>
        {(waitingIn > 0 || waitingOut > 0) && (
          <p className="num mt-2 text-sm text-warn">
            {waitingIn > 0 && `${kes(waitingIn)} waiting for M-Pesa to confirm. `}
            {waitingOut > 0 && `${kes(waitingOut)} on its way to your phone.`}
          </p>
        )}

        <SpendStrip days={data?.days ?? []} total={data?.monthSpend ?? 0} />

        <div className="mt-6 grid grid-cols-4 gap-2">
          {ACTIONS.map((a) => (
            <button key={a.tab} onClick={() => open(a.tab)} className="flex flex-col items-center gap-2 rounded-2xl bg-white/5 px-1 py-3 text-xs font-medium hover:bg-white/10">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-primary">
                <Icon name={a.icon} size={18} />
              </span>
              {a.label}
            </button>
          ))}
        </div>
      </section>

      {attention.length > 0 && (
        <Section title="Needs your attention">
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
            {attention.map((a) => (
              <li key={a.text}>
                <button onClick={a.go} className="flex w-full items-center gap-3 py-3.5 text-left text-[15px]">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-warn" />
                  <span className="flex-1">{a.text}</span>
                  <Icon name="chevron" size={16} className="text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Your groups" action={{ label: "See all", onClick: () => navigate("Groups") }}>
          {!data ? (
            <Skeleton className="h-28 w-full rounded-2xl" />
          ) : myGroups.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card">
              <EmptyState title="No groups yet" text="Save together with friends or family and take turns receiving the pot." />
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
              {myGroups.map((g) => (
                <li key={g.id}>
                  <button onClick={() => openGroup(g.id)} className="flex w-full items-center justify-between gap-3 py-3.5 text-left">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium">{g.name}</p>
                      <p className="text-xs text-muted-foreground">{g.nextContributionDate ? `Next contribution ${shortDate(g.nextContributionDate)}` : "Waiting to start"}</p>
                    </div>
                    <div className="text-right">
                      <p className="num text-[15px] font-semibold">{kes(g.poolBalance)}</p>
                      <p className="text-xs text-muted-foreground">in the pot</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Savings" action={{ label: "Open", onClick: () => navigate("Vault") }}>
          <button onClick={() => navigate("Vault")} className="w-full rounded-2xl border border-border bg-card p-5 text-left">
            <p className="num text-2xl font-semibold">{kes(vault?.balance ?? summary.vaultBalance ?? 0)}</p>
            {vault?.goal ? (
              <>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {pct}% of {kes(vault.goal)} for {vault.goalName}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No savings goal yet. Set one to start.</p>
            )}
          </button>
        </Section>
      </div>

      <Section title="Recent activity" action={{ label: "See all", onClick: () => navigate("Transactions") }}>
        {!data ? (
          <Skeleton className="h-48 w-full rounded-2xl" />
        ) : data.activity.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card">
            <EmptyState title="Nothing here yet" text="Add money with M-Pesa to see your first transaction." />
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
            {data.activity.map((t) => (
              <ActivityRow key={t.id} t={t} />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { HandCoins, ChevronRight, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { groupsAPI, loansAPI } from "@/services/api";
import type { User } from "@/types";

interface Props {
  user: User;
  navigate: (page: string) => void;
  openGroup: (id: string) => void;
}

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const shortDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—";

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

const statusStyle = (s: string) => {
  switch (s?.toUpperCase()) {
    case "ACTIVE": return "bg-chart-3/15 text-chart-3";
    case "PENDING": return "bg-chart-4/15 text-chart-4";
    case "REPAID": return "bg-primary/15 text-primary";
    case "REJECTED": return "bg-destructive/15 text-destructive";
    default: return "bg-muted text-muted-foreground";
  }
};

const unwrapLoans = (d: any): any[] =>
  Array.isArray(d) ? d : Array.isArray(d?.loans) ? d.loans : [];

export function LoansPage({ user, navigate, openGroup }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loans, setLoans] = useState<any[]>([]);
  const [filter, setFilter] = useState<"Mine" | "All">("Mine");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const g = await groupsAPI.getAll();
        const groups: any[] = (Array.isArray(g?.groups) ? g.groups : []).filter((x: any) =>
          x.members?.some((m: any) => m.userId === user.id && m.status === "ACTIVE") || x.adminId === user.id
        );
        const results = await Promise.allSettled(groups.map((gr) => loansAPI.getByGroup(gr.id)));
        const all: any[] = [];
        results.forEach((r, i) => {
          if (r.status === "fulfilled") {
            unwrapLoans(r.value).forEach((l) => all.push({ ...l, group: groups[i] }));
          }
        });
        all.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
        if (alive) setLoans(all);
      } catch (e: any) {
        if (alive) setError(e.message || "Could not load loans");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [user.id]);

  const mine = loans.filter((l) => l.borrowerId === user.id);
  const shown = filter === "Mine" ? mine : loans;

  const outstanding = mine
    .filter((l) => l.status === "ACTIVE")
    .reduce((s, l) => s + (Number(l.totalRepayable || 0) - Number(l.amountRepaid || 0)), 0);
  const borrowedTotal = mine
    .filter((l) => ["ACTIVE", "REPAID"].includes(l.status))
    .reduce((s, l) => s + Number(l.amount || 0), 0);
  const pendingCount = mine.filter((l) => l.status === "PENDING").length;

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-5 pb-20 lg:pb-0">
      <motion.div variants={item}>
        <h1 className="text-2xl font-semibold tracking-tight">Loans</h1>
        <p className="text-sm text-muted-foreground">Borrow from your groups and track repayments.</p>
      </motion.div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <motion.div variants={item} className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Outstanding balance</p>
          {loading ? <Skeleton className="mt-2 h-7 w-28" /> : <p className="mt-1 text-xl font-semibold">{kes(outstanding)}</p>}
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total borrowed</p>
          {loading ? <Skeleton className="mt-2 h-7 w-28" /> : <p className="mt-1 text-xl font-semibold">{kes(borrowedTotal)}</p>}
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Awaiting approval</p>
          {loading ? <Skeleton className="mt-2 h-7 w-12" /> : <p className="mt-1 text-xl font-semibold">{pendingCount}</p>}
        </Card>
      </motion.div>

      <motion.div variants={item} className="flex w-fit gap-1 rounded-xl border bg-card p-1">
        {(["Mine", "All"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {f === "Mine" ? "My loans" : "All group loans"}
          </button>
        ))}
      </motion.div>

      {loading ? (
        <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : shown.length === 0 ? (
        <motion.div variants={item}>
          <Card className="grid place-items-center p-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary"><HandCoins size={26} /></span>
            <h2 className="mt-4 text-lg font-medium">{filter === "Mine" ? "You have no loans" : "No loans in your groups"}</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Open one of your groups and request a loan from its pool. Make repayments from your group loan schedule when they are due.
            </p>
            <Button className="mt-5" onClick={() => navigate("Groups")}>Go to groups</Button>
          </Card>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {shown.map((l) => {
            const total = Number(l.totalRepayable || 0);
            const paid = Number(l.amountRepaid || 0);
            const pct = total ? Math.min(100, Math.round((paid / total) * 100)) : 0;
            const next = (l.repayments || []).find((r: any) => r.status !== "PAID");
            return (
              <motion.div key={l.id} variants={item}>
                <button onClick={() => openGroup(l.group.id)} className="w-full text-left">
                  <Card className="p-5 transition hover:border-primary/40 hover:bg-accent/40">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">
                          {kes(l.amount)}{" "}
                          <span className="text-sm text-muted-foreground">
                            · {l.borrowerId === user.id ? "You" : `@${l.borrower?.username}`}
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {l.group?.name} · {l.reason || "No reason given"} · {shortDate(l.createdAt)}
                        </p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusStyle(l.status)}`}>{l.status}</span>
                    </div>

                    {["ACTIVE", "REPAID"].includes(l.status) && (
                      <div className="mt-3">
                        <Progress value={pct} />
                        <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                          <span>{kes(paid)} of {kes(total)} repaid</span>
                          {next && l.status === "ACTIVE" && (
                            <span className="flex items-center gap-1"><Clock size={12} />Next {shortDate(next.dueDate)}</span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex justify-end">
                      <ChevronRight size={16} className="text-muted-foreground" />
                    </div>
                  </Card>
                </button>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
import { useEffect, useMemo, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Gift, Zap, Users, Percent, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { rewardsAPI } from "@/services/api";
import type { User, Reward } from "@/types";

interface Props {
  user: User;
  refreshBalance: () => void;
  refreshUnread: () => void;
}

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

// Mirrors the backend: points convert at 100 points = KES 1,
// referral pays its value in KES, cashback is 5% of deposits (decided by the server).
const valueOf = (r: Reward): number | null => {
  const t = r.reward.type?.toUpperCase();
  if (t === "POINTS") return Math.floor(Number(r.reward.points || 0) / 100);
  if (t === "REFERRAL") return Number(r.reward.points || 0);
  return null;
};

const iconFor = (type?: string) => {
  switch (type?.toUpperCase()) {
    case "POINTS": return Zap;
    case "REFERRAL": return Users;
    case "CASHBACK": return Percent;
    default: return Gift;
  }
};

export function RewardsPage({ refreshBalance, refreshUnread }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await rewardsAPI.getAll();
      setRewards(Array.isArray(d?.rewards) ? d.rewards : []);
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load rewards");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const available = useMemo(() => rewards.filter((r) => !r.redeemed), [rewards]);
  const claimed = useMemo(() => rewards.filter((r) => r.redeemed), [rewards]);

  const knownTotal = available.reduce((s, r) => s + (valueOf(r) ?? 0), 0);
  const hasCashback = available.some((r) => r.reward.type?.toUpperCase() === "CASHBACK");

  const claim = async (id: string) => {
    setBusyId(id);
    setError("");
    setMessage("");
    try {
      const res = await rewardsAPI.redeem(id);
      setMessage(res?.message || "Reward added to your wallet.");
      await load();
      refreshBalance();
      refreshUnread();
    } catch (e: any) {
      setError(e.message || "Could not claim this reward");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-5 pb-20 lg:pb-0">
      <motion.div variants={item}>
        <h1 className="text-2xl font-semibold tracking-tight">Rewards</h1>
        <p className="text-sm text-muted-foreground">Claim rewards straight into your wallet.</p>
      </motion.div>

      {message && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-2 rounded-xl border border-chart-3/30 bg-chart-3/10 p-3 text-sm text-chart-3"
        >
          <Check size={16} className="mt-0.5 shrink-0" />
          <span>{message}</span>
        </motion.div>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <motion.div variants={item}>
        <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-primary/25 via-card to-card p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
          <p className="text-sm text-muted-foreground">Ready to claim</p>
          {loading ? (
            <Skeleton className="mt-2 h-10 w-48" />
          ) : (
            <>
              <p className="mt-1 text-4xl font-semibold tracking-tight">{kes(knownTotal)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {available.length} {available.length === 1 ? "reward" : "rewards"} available
                {hasCashback ? " · plus cashback on your deposits" : ""}
              </p>
            </>
          )}
        </Card>
      </motion.div>

      {loading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : rewards.length === 0 ? (
        <motion.div variants={item}>
          <Card className="grid place-items-center p-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary"><Gift size={26} /></span>
            <h2 className="mt-4 text-lg font-medium">No rewards yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">New rewards will appear here when they are available.</p>
          </Card>
        </motion.div>
      ) : (
        <>
          {available.length > 0 ? (
            <div className="space-y-3">
              {available.map((r) => {
                const Icon = iconFor(r.reward.type);
                const value = valueOf(r);
                return (
                  <motion.div key={r.id} variants={item}>
                    <Card className="p-4">
                      <div className="flex items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                          <Icon size={20} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{r.reward.name}</p>
                          <p className="text-xs text-muted-foreground">{r.reward.description}</p>
                          <p className="mt-1 text-sm font-semibold">
                            {value !== null ? kes(value) : "5% of your deposits"}
                          </p>
                        </div>
                        <Button size="sm" onClick={() => claim(r.id)} disabled={busyId === r.id}>
                          {busyId === r.id ? "Claiming..." : "Claim"}
                        </Button>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <motion.div variants={item}>
              <Card className="p-6 text-center text-sm text-muted-foreground">
                You've claimed everything available. New rewards will show up here.
              </Card>
            </motion.div>
          )}

          {claimed.length > 0 && (
            <motion.div variants={item}>
              <p className="mb-2 px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Claimed</p>
              <Card className="divide-y divide-border overflow-hidden p-0">
                {claimed.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                      <Check size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-muted-foreground">{r.reward.name}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">Claimed</span>
                  </div>
                ))}
              </Card>
            </motion.div>
          )}
        </>
      )}
    </motion.div>
  );
}
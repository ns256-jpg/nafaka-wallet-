import { useEffect, useMemo, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Receipt, Plus, Check, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { splitsAPI } from "@/services/api";
import type { User } from "@/types";

interface Props {
  user: User;
  balance: number | null;
  refreshBalance: () => void;
  refreshUnread: () => void;
}

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const shortDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "";

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

const FILTERS = ["Open", "Completed"] as const;
type Filter = (typeof FILTERS)[number];

export function SplitsPage({ user, balance, refreshBalance, refreshUnread }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [splits, setSplits] = useState<any[]>([]);
  const [filter, setFilter] = useState<Filter>("Open");

  const [createOpen, setCreateOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [total, setTotal] = useState("");
  const [usernames, setUsernames] = useState("");
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);

  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payError, setPayError] = useState("");
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await splitsAPI.getAll();
      setSplits(Array.isArray(d?.splits) ? d.splits : []);
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load shared expenses");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const myShare = (s: any) => s.participants?.find((p: any) => p.userId === user.id);

  const { youOwe, youAreOwed } = useMemo(() => {
    let owe = 0;
    let owed = 0;
    splits.forEach((s) => {
      if (s.status === "COMPLETED") return;
      if (s.creatorId === user.id) {
        s.participants?.forEach((p: any) => {
          if (!p.hasPaid) owed += Number(p.shareAmount || 0);
        });
      } else {
        const mine = myShare(s);
        if (mine && !mine.hasPaid) owe += Number(mine.shareAmount || 0);
      }
    });
    return { youOwe: owe, youAreOwed: owed };
  }, [splits, user.id]);

  const shown = splits.filter((s) => (filter === "Open" ? s.status !== "COMPLETED" : s.status === "COMPLETED"));

  const others = Array.from(
    new Set(usernames.split(/[,\s]+/).map((u) => u.trim().replace("@", "").toLowerCase()).filter(Boolean))
  ).filter((u) => u !== user.username.toLowerCase());
  const people = others.length + 1;
  const totalNum = Number(total) || 0;
  const previewShare = totalNum > 0 ? Math.ceil((totalNum / people) * 100) / 100 : 0;

  const resetCreate = () => {
    setDescription(""); setTotal(""); setUsernames(""); setCreateError("");
  };

  const create = async () => {
    setCreateError("");
    if (!description.trim()) return setCreateError("Describe what you paid for.");
    if (totalNum < 1) return setCreateError("Enter a total of at least KES 1.");
    if (others.length === 0) return setCreateError("Add at least one other person by username.");
    setCreating(true);
    try {
      await splitsAPI.create({
        description: description.trim(),
        totalAmount: totalNum,
        participantUsernames: others,
      });
      setCreateOpen(false);
      resetCreate();
      await load();
    } catch (e: any) {
      setCreateError(e.message || "Could not create the shared expense");
    } finally {
      setCreating(false);
    }
  };

  const confirmPay = async () => {
    if (!payTarget) return;
    setPayError("");
    setPaying(true);
    try {
      await splitsAPI.pay(payTarget.id);
      setPayTarget(null);
      await load();
      refreshBalance();
      refreshUnread();
    } catch (e: any) {
      setPayError(e.message || "Payment failed");
    } finally {
      setPaying(false);
    }
  };

  const payShare = payTarget ? Number(myShare(payTarget)?.shareAmount || 0) : 0;

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-5 pb-20 lg:pb-0">
      <motion.div variants={item} className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Shared expenses</h1>
          <p className="text-sm text-muted-foreground">Paid for something together? Collect everyone's share here.</p>
        </div>
        <Button className="gap-2" onClick={() => { resetCreate(); setCreateOpen(true); }}>
          <Plus size={16} />New expense
        </Button>
      </motion.div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <motion.div variants={item} className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">You owe</p>
          {loading ? <Skeleton className="mt-2 h-7 w-28" /> : <p className="mt-1 text-xl font-semibold">{kes(youOwe)}</p>}
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">You are owed</p>
          {loading ? <Skeleton className="mt-2 h-7 w-28" /> : <p className="mt-1 text-xl font-semibold text-chart-3">{kes(youAreOwed)}</p>}
        </Card>
      </motion.div>

      <motion.div variants={item} className="flex w-fit gap-1 rounded-xl border bg-card p-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {f === "Open" ? "Open" : "Settled"}
          </button>
        ))}
      </motion.div>

      {loading ? (
        <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-36 w-full" />)}</div>
      ) : shown.length === 0 ? (
        <motion.div variants={item}>
          <Card className="grid place-items-center p-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary"><Receipt size={26} /></span>
            <h2 className="mt-4 text-lg font-medium">
              {filter === "Open" ? "Nothing to settle" : "No settled expenses"}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {filter === "Open"
                ? "Paid for dinner, a trip or an event? Add the people who share the cost and each one pays you back from their wallet."
                : "Expenses appear here once everyone has paid."}
            </p>
            {filter === "Open" && (
              <Button className="mt-5 gap-2" onClick={() => { resetCreate(); setCreateOpen(true); }}>
                <Plus size={16} />New expense
              </Button>
            )}
          </Card>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {shown.map((s) => {
            const parts: any[] = s.participants || [];
            const paidCount = parts.filter((p) => p.hasPaid).length;
            const pct = parts.length ? Math.round((paidCount / parts.length) * 100) : 0;
            const mine = myShare(s);
            const iCreated = s.creatorId === user.id;
            const canPay = s.status !== "COMPLETED" && mine && !mine.hasPaid && !iCreated;

            return (
              <motion.div key={s.id} variants={item}>
                <Card className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{s.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {iCreated ? "Paid by you" : `Paid by @${s.creator?.username}`} · {shortDate(s.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{kes(s.totalAmount)}</p>
                      <p className="text-xs text-muted-foreground">{parts.length} people</p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <Progress value={pct} />
                    <p className="mt-1.5 text-xs text-muted-foreground">{paidCount} of {parts.length} settled</p>
                  </div>

                  <div className="mt-3 divide-y divide-border rounded-xl border bg-background/40">
                    {parts.map((p) => (
                      <div key={p.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                          {(p.user?.fullName || p.user?.username || "?").charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {p.userId === user.id ? "You" : `@${p.user?.username}`}
                        </span>
                        <span className="text-muted-foreground">{kes(p.shareAmount)}</span>
                        {p.hasPaid ? (
                          <span className="flex items-center gap-1 text-xs font-medium text-chart-3"><Check size={13} />Paid</span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs font-medium text-chart-4"><Clock size={13} />Waiting</span>
                        )}
                      </div>
                    ))}
                  </div>

                  {canPay && (
                    <Button className="mt-4 h-11 w-full" onClick={() => { setPayError(""); setPayTarget(s); }}>
                      Pay @{s.creator?.username} · {kes(mine.shareAmount)}
                    </Button>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New shared expense</DialogTitle>
            <DialogDescription>
              You paid the bill yourself. Add the people who owe you a share and they pay you back through NAFAKA.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="s-desc">What did you pay for?</Label>
              <Input id="s-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Dinner at Java" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-total">Total you paid (KES)</Label>
              <Input id="s-total" type="number" min={1} value={total} onChange={(e) => setTotal(e.target.value)} placeholder="3000" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-users">Shared with</Label>
              <Input id="s-users" value={usernames} onChange={(e) => setUsernames(e.target.value)} placeholder="@jane, @otieno" autoComplete="off" />
              <p className="text-xs text-muted-foreground">Separate usernames with commas. You're included automatically.</p>
            </div>

            {totalNum > 0 && others.length > 0 && (
              <div className="space-y-1.5 rounded-xl border bg-background/40 p-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">People sharing</span><span>{people}</span></div>
                <div className="flex justify-between font-medium"><span>Each person owes you</span><span>{kes(previewShare)}</span></div>
              </div>
            )}

            {createError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{createError}</p>
            )}

            <Button className="h-11 w-full" onClick={create} disabled={creating}>
              {creating ? "Creating..." : "Request shares"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!payTarget} onOpenChange={(o) => { if (!o) setPayTarget(null); }}>
        <DialogContent>
          {payTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Pay @{payTarget.creator?.username}</DialogTitle>
                <DialogDescription>{payTarget.description}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2 rounded-xl border bg-background/40 p-4 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Your share</span><span>{kes(payShare)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Fee</span><span>{kes(0)}</span></div>
                  <div className="flex justify-between border-t pt-2 font-medium"><span>Total</span><span>{kes(payShare)}</span></div>
                  {balance !== null && (
                    <div className="flex justify-between text-xs"><span className="text-muted-foreground">Wallet balance</span><span>{kes(balance)}</span></div>
                  )}
                </div>
                {payError && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{payError}</p>
                )}
                <div className="flex gap-2">
                  <Button variant="secondary" className="h-11 flex-1" onClick={() => setPayTarget(null)} disabled={paying}>Cancel</Button>
                  <Button className="h-11 flex-1" onClick={confirmPay} disabled={paying}>
                    {paying ? "Processing..." : "Pay"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
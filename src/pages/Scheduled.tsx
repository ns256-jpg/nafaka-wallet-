import { useEffect, useMemo, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { CalendarClock, Plus, Pause, Play, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { scheduledAPI } from "@/services/api";
import type { User } from "@/types";

interface Props {
  user: User;
}

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const shortDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "";

const todayLocal = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

const FREQS = [
  { id: "DAILY", label: "Daily", every: "every day" },
  { id: "WEEKLY", label: "Weekly", every: "every week" },
  { id: "MONTHLY", label: "Monthly", every: "every month" },
] as const;
type Freq = (typeof FREQS)[number]["id"];

const everyLabel = (f: string) => FREQS.find((x) => x.id === f)?.every || f.toLowerCase();

const monthlyEquivalent = (amount: number, f: string) =>
  f === "DAILY" ? amount * 30 : f === "WEEKLY" ? (amount * 52) / 12 : amount;

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

export function ScheduledPage(_props: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [payments, setPayments] = useState<any[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<Freq>("MONTHLY");
  const [startDate, setStartDate] = useState(todayLocal());
  const [createError, setCreateError] = useState("");
  const [paymentPin, setPaymentPin] = useState("");
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await scheduledAPI.getAll();
      setPayments(Array.isArray(d?.payments) ? d.payments : []);
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load scheduled payments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const sorted = useMemo(
    () =>
      [...payments].sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return +new Date(a.nextRunDate) - +new Date(b.nextRunDate);
      }),
    [payments]
  );

  const active = payments.filter((p) => p.isActive);
  const monthly = active.reduce((s, p) => s + monthlyEquivalent(Number(p.amount || 0), p.frequency), 0);
  const next = active.length
    ? [...active].sort((a, b) => +new Date(a.nextRunDate) - +new Date(b.nextRunDate))[0]
    : null;

  const resetCreate = () => {
    setRecipient(""); setAmount(""); setFrequency("MONTHLY"); setStartDate(todayLocal()); setCreateError(""); setPaymentPin("");
  };

  const create = async () => {
    setCreateError("");
    const user = recipient.trim().replace("@", "").toLowerCase();
    const amt = Number(amount);
    if (!user) return setCreateError("Enter the recipient's username.");
    if (!amt || amt < 1) return setCreateError("Enter an amount of at least KES 1.");
    if (!startDate) return setCreateError("Choose when the first payment goes out.");
    if (startDate < todayLocal()) return setCreateError("The start date can't be in the past.");
    if (!/^\d{4,6}$/.test(paymentPin)) return setCreateError("Enter your 4–6 digit wallet PIN to authorise this schedule.");
    setCreating(true);
    try {
      await scheduledAPI.create({ recipientUsername: user, amount: amt, frequency, startDate }, { pin: paymentPin });
      setCreateOpen(false);
      resetCreate();
      await load();
    } catch (e: any) {
      setCreateError(e.message || "Could not schedule the payment");
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (id: string) => {
    setBusyId(id);
    setError("");
    try {
      await scheduledAPI.toggle(id);
      await load();
    } catch (e: any) {
      setError(e.message || "Could not update the payment");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await scheduledAPI.delete(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (e: any) {
      setError(e.message || "Could not delete the payment");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-5 pb-20 lg:pb-0">
      <motion.div variants={item} className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Scheduled payments</h1>
          <p className="text-sm text-muted-foreground">Pay rent, allowances or subscriptions automatically.</p>
        </div>
        <Button className="gap-2" onClick={() => { resetCreate(); setCreateOpen(true); }}>
          <Plus size={16} />Schedule
        </Button>
      </motion.div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <motion.div variants={item} className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Monthly commitment</p>
          {loading ? <Skeleton className="mt-2 h-7 w-28" /> : <p className="mt-1 text-xl font-semibold">{kes(monthly)}</p>}
          <p className="mt-1 text-xs text-muted-foreground">{active.length} active</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Next payment</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-28" />
          ) : next ? (
            <>
              <p className="mt-1 text-xl font-semibold">{shortDate(next.nextRunDate)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{kes(next.amount)} to @{next.recipientUsername}</p>
            </>
          ) : (
            <p className="mt-1 text-xl font-semibold">None</p>
          )}
        </Card>
      </motion.div>

      {loading ? (
        <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : sorted.length === 0 ? (
        <motion.div variants={item}>
          <Card className="grid place-items-center p-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary"><CalendarClock size={26} /></span>
            <h2 className="mt-4 text-lg font-medium">No scheduled payments</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Set up a payment once and NAFAKA sends it from your wallet on the day, every time.
            </p>
            <Button className="mt-5 gap-2" onClick={() => { resetCreate(); setCreateOpen(true); }}>
              <Plus size={16} />Schedule a payment
            </Button>
          </Card>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {sorted.map((p) => (
            <motion.div key={p.id} variants={item}>
              <Card className={`p-4 ${p.isActive ? "" : "opacity-60"}`}>
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                    {p.recipientUsername?.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">@{p.recipientUsername}</p>
                    <p className="text-xs text-muted-foreground">
                      {kes(p.amount)} {everyLabel(p.frequency)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p.isActive ? `Next: ${shortDate(p.nextRunDate)}` : "Paused"}
                    </p>
                    {p.lastRunAt && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Last run: {shortDate(p.lastRunAt)} · {p.lastRunStatus === "PAID" ? "Paid" : p.lastRunStatus === "PAUSED" ? "Paused after skips" : "Skipped"}
                        {p.lastRunNote ? ` — ${p.lastRunNote}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === p.id}
                      onClick={() => toggle(p.id)}
                      aria-label={p.isActive ? "Pause" : "Resume"}
                    >
                      {p.isActive ? <Pause size={14} /> : <Play size={14} />}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDeleteTarget(p)}
                      aria-label="Delete"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule a payment</DialogTitle>
            <DialogDescription>
              The money leaves your wallet automatically. You can pause or delete it any time.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sc-user">Pay to</Label>
              <Input id="sc-user" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="@jane" autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sc-amt">Amount (KES)</Label>
              <Input id="sc-amt" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" />
            </div>
            <div className="space-y-1.5">
              <Label>How often</Label>
              <div className="grid grid-cols-3 gap-2">
                {FREQS.map((f) => (
                  <Button
                    key={f.id}
                    type="button"
                    variant={frequency === f.id ? "default" : "secondary"}
                    onClick={() => setFrequency(f.id)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sc-pin">Confirm with wallet PIN</Label>
              <Input id="sc-pin" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={paymentPin} onChange={(e) => setPaymentPin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Enter 4–6 digit PIN" />
              <p className="text-xs text-muted-foreground">Your PIN authorises creation of the schedule. It is not saved with the schedule.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sc-date">First payment on</Label>
              <Input id="sc-date" type="date" min={todayLocal()} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              {startDate === todayLocal() && (
                <p className="text-xs text-muted-foreground">Starting today means the first payment goes out within a minute.</p>
              )}
            </div>

            {createError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{createError}</p>
            )}

            <Button className="h-11 w-full" onClick={create} disabled={creating}>
              {creating ? "Scheduling..." : "Schedule payment"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <DialogContent>
          {deleteTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Delete this payment?</DialogTitle>
                <DialogDescription>
                  {kes(deleteTarget.amount)} {everyLabel(deleteTarget.frequency)} to @{deleteTarget.recipientUsername} will stop. Past payments stay in your history.
                </DialogDescription>
              </DialogHeader>
              <div className="flex gap-2">
                <Button variant="secondary" className="h-11 flex-1" onClick={() => setDeleteTarget(null)} disabled={deleting}>Keep it</Button>
                <Button className="h-11 flex-1" onClick={confirmDelete} disabled={deleting}>
                  {deleting ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
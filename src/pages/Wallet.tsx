import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Plus, Send, HandCoins, Landmark, Check, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { walletAPI, apiFetch, newKey, errorText, errorCode } from "@/services/api";
import type { User } from "@/types";

const DEPOSIT_MAX = 150000;
const WITHDRAW_MIN = 10;
const WITHDRAW_MAX = 150000;
const SEND_MAX = 300000;
const POLL_MS = 3000;
const WAIT_LIMIT_MS = 120000;

interface Props {
  user: User;
  balance: number | null;
  balanceLoading: boolean;
  refreshBalance: () => void;
  refreshUnread: () => void;
  navigate: (page: string) => void;
}

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const TABS = [
  { id: "Deposit", icon: Plus },
  { id: "Send", icon: Send },
  { id: "Request", icon: HandCoins },
  { id: "Withdraw", icon: Landmark },
] as const;
type TabId = (typeof TABS)[number]["id"];

interface Receipt {
  kind: TabId;
  amount: number;
  fee: number;
  who?: string;
  reference?: string;
  at: Date;
  isDemo?: boolean;
}

interface Waiting {
  id: string;
  amount: number;
  startedAt: number;
  timedOut: boolean;
}

interface Incoming {
  id: string;
  amount: number;
  note: string | null;
  status: string;
  direction: string;
  from: string;
  expiresAt: string | null;
}

const HEADLINE: Record<TabId, string> = {
  Deposit: "Deposit received",
  Send: "Money sent",
  Request: "Request sent",
  Withdraw: "Withdrawal completed",
};

const formatWhen = (d: Date) =>
  d.toLocaleString("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const sendFeeOf = (a: number) => Math.max(Math.ceil(Math.round(a * 100) / 20000), 2);
const withdrawFeeOf = (a: number) => Math.max(Math.ceil(a / 100), 5);

export function WalletPage({ user, balance, balanceLoading, refreshBalance, refreshUnread, navigate }: Props) {
  const [tab, setTab] = useState<TabId>("Deposit");
  const [amount, setAmount] = useState("");
  const [username, setUsername] = useState("");
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [depositProcessing, setDepositProcessing] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const [payingId, setPayingId] = useState<string | null>(null);

  // One key per payment attempt. It is kept if the network failed, so a retry can't pay twice.
  const keyRef = useRef<string | null>(null);
  const getKey = () => (keyRef.current ??= newKey());
  const resetKey = () => {
    keyRef.current = null;
  };

  const amt = Number(amount) || 0;
  const sendFee = amt > 0 ? sendFeeOf(amt) : 0;
  const withdrawFee = amt > 0 ? withdrawFeeOf(amt) : 0;
  const cleanUser = username.trim().replace(/^@/, "").toLowerCase();

  const clearForm = () => {
    setAmount("");
    setUsername("");
    setNote("");
    setPin("");
    setPayingId(null);
  };

  const switchTab = (t: TabId) => {
    setTab(t);
    setError("");
    setReceipt(null);
    setDepositProcessing(false);
    setPin("");
    setPayingId(null);
    resetKey();
  };

  const finish = (r: Receipt) => {
    setReceipt(r);
    clearForm();
    resetKey();
    refreshBalance();
    refreshUnread();
  };

  const handleFail = (e: unknown) => {
    const code = errorCode(e);
    if (code !== "NETWORK" && code !== "SERVER_WAKING") resetKey();
    if (code === "PIN_INVALID" || code === "PIN_LOCKED" || code === "PIN_RECOVERY_REQUIRED") setPin("");
    setError(errorText(e));
  };

  const loadIncoming = useCallback(async () => {
    try {
      const res: any = await walletAPI.requests("incoming");
      setIncoming((res.requests || []).filter((r: Incoming) => r.direction === "INCOMING" && r.status === "PENDING"));
    } catch {
      // The list is a convenience. Ignore failures here.
    }
  }, []);

  useEffect(() => {
    if (tab === "Request") loadIncoming();
  }, [tab, loadIncoming]);

  // Watch a pending deposit until M-Pesa confirms or rejects it
  useEffect(() => {
    if (!waiting || waiting.timedOut) return;
    const timer = setInterval(async () => {
      try {
        const s: any = await apiFetch(`/mpesa/status/${waiting.id}`);
        if (s.status === "SUCCESS") {
          setWaiting(null);
          finish({ kind: "Deposit", amount: waiting.amount, fee: 0, at: new Date(), reference: s.referenceCode });
        } else if (s.status === "FAILED") {
          setWaiting(null);
          setError("The deposit was not completed. You were not charged.");
          refreshUnread();
        } else if (Date.now() - waiting.startedAt > WAIT_LIMIT_MS) {
          setWaiting((w) => (w ? { ...w, timedOut: true } : w));
        }
      } catch {
        // Network blip: try again on the next tick
      }
    }, POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

  const pinOk = /^\d{4}$/.test(pin);

  const submit = async () => {
    setError("");
    if (amt < 1) return setError("Enter an amount of at least KES 1.");
    if ((tab === "Deposit" || tab === "Withdraw") && !Number.isInteger(amt))
      return setError("M-Pesa takes whole shillings only.");
    if ((tab === "Send" || tab === "Request") && !cleanUser) return setError("Enter the recipient's username.");

    if (tab === "Deposit" && amt > DEPOSIT_MAX) return setError(`The maximum deposit is ${kes(DEPOSIT_MAX)}.`);
    if ((tab === "Send" || tab === "Request") && amt > SEND_MAX) return setError(`The maximum is ${kes(SEND_MAX)}.`);
    if (tab === "Send" && balance !== null && amt + sendFee > balance)
      return setError(`Insufficient balance. You need ${kes(amt + sendFee)} including the fee.`);
    if (tab === "Withdraw") {
      if (amt < WITHDRAW_MIN) return setError(`The minimum withdrawal is ${kes(WITHDRAW_MIN)}.`);
      if (amt > WITHDRAW_MAX) return setError(`The maximum withdrawal is ${kes(WITHDRAW_MAX)}.`);
      if (balance !== null && amt + withdrawFee > balance)
        return setError(`Insufficient balance. You need ${kes(amt + withdrawFee)} including the fee.`);
    }
    if ((tab === "Send" || tab === "Withdraw") && !pinOk) return setError("Enter your 4-digit PIN.");

    setBusy(true);
    try {
      if (tab === "Deposit") {
        // This deployment uses a demo wallet credit, not a Safaricom STK Push.
        setDepositProcessing(true);
        await new Promise((resolve) => window.setTimeout(resolve, 2200));
        const res: any = await walletAPI.deposit(amt, getKey());
        if (res.status !== "SUCCESS") throw new Error(res.message || "Deposit was not completed.");
        if (res.mode !== "SIMULATION") throw new Error("We couldn't verify the deposit type. Please contact support before retrying.");
        finish({ kind: "Deposit", amount: amt, fee: 0, at: new Date(), reference: res.referenceCode, isDemo: true });
        setDepositProcessing(false);
      } else if (tab === "Send") {
        const res: any = await walletAPI.send(cleanUser, amt, note.trim() || undefined, pin, { key: getKey() });
        finish({ kind: "Send", amount: amt, fee: res.fee ?? sendFee, who: res.recipient || `@${cleanUser}`, reference: res.referenceCode, at: new Date() });
      } else if (tab === "Request") {
        const res: any = await walletAPI.request(cleanUser, amt, note.trim() || undefined);
        finish({ kind: "Request", amount: amt, fee: 0, who: res.message?.match(/to (.+)\.$/)?.[1] || `@${cleanUser}`, at: new Date() });
      } else {
        const res: any = await walletAPI.withdraw(amt, pin, getKey());
        finish({ kind: "Withdraw", amount: amt, fee: res.fee ?? withdrawFee, reference: res.referenceCode, at: new Date() });
      }
    } catch (e) {
      setDepositProcessing(false);
      handleFail(e);
    } finally {
      setBusy(false);
    }
  };

  const payRequest = async (r: Incoming) => {
    setError("");
    if (!pinOk) return setError("Enter your 4-digit PIN to pay this request.");
    setBusy(true);
    try {
      const res: any = await walletAPI.payRequest(r.id, pin, { key: getKey() });
      finish({ kind: "Send", amount: r.amount, fee: res.fee ?? sendFeeOf(r.amount), who: res.recipient || r.from, reference: res.referenceCode, at: new Date() });
      loadIncoming();
    } catch (e) {
      handleFail(e);
    } finally {
      setBusy(false);
    }
  };

  const declineRequest = async (r: Incoming) => {
    setError("");
    setBusy(true);
    try {
      await walletAPI.declineRequest(r.id);
      setPayingId(null);
      await loadIncoming();
      refreshUnread();
    } catch (e) {
      handleFail(e);
    } finally {
      setBusy(false);
    }
  };

  const labels: Record<TabId, string> = {
    Deposit: "Add money",
    Send: "Send money",
    Request: "Request money",
    Withdraw: "Withdraw money",
  };
  const cta: Record<TabId, string> = {
    Deposit: "Add money",
    Send: "Send money",
    Request: "Send request",
    Withdraw: "Withdraw",
  };

  const subline = (r: Receipt) => {
    if (r.kind === "Send") return `to ${r.who}`;
    if (r.kind === "Request") return `requested from ${r.who}`;
    if (r.kind === "Withdraw") return "to your account";
    return "to your account";
  };

  const showFees = receipt && (receipt.kind === "Send" || receipt.kind === "Withdraw");

  const PinField = (
    <div className="space-y-1.5">
      <Label htmlFor="w-pin">Your NAFAKA PIN</Label>
      <Input
        id="w-pin"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        placeholder="4-digit PIN"
        className="tracking-[0.5em]"
      />
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pb-20 lg:pb-0">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Wallet</h1>
        <p className="text-sm text-muted-foreground">Move money in, out and between people.</p>
      </div>

      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-primary/25 via-card to-card p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <p className="text-sm text-muted-foreground">Available balance</p>
        {balanceLoading || balance === null ? (
          <Skeleton className="mt-2 h-10 w-56" />
        ) : (
          <p className="mt-1 text-4xl font-semibold tracking-tight">{kes(balance)}</p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">@{user.username}</p>
      </Card>

      <div className="grid grid-cols-4 gap-1 rounded-xl border bg-card p-1">
        {TABS.map(({ id, icon: Icon }) => (
          <button
            key={id}
            onClick={() => switchTab(id)}
            disabled={!!waiting}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-sm font-medium transition disabled:opacity-50 ${
              tab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={15} />
            <span className="hidden sm:inline">{id}</span>
          </button>
        ))}
      </div>

      <Card className="p-5">
        {depositProcessing ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center py-5 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary">
              <Loader2 size={26} className="animate-spin" />
            </span>
            <h2 className="mt-4 text-lg font-semibold tracking-tight">Processing demo deposit</h2>
            <p className="mt-1 text-4xl font-semibold tracking-tight">{kes(amt)}</p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              Updating your NAFAKA demo balance. This is not an M-Pesa payment.
            </p>
            <div className="mt-4 w-full rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-left text-xs text-muted-foreground">
              <strong className="text-foreground">Demo only:</strong> No STK push has been sent, and you will not be asked for your M-Pesa PIN. No real money is being transferred.
            </div>
          </motion.div>
        ) : waiting ? (
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-4 text-center">
            {waiting.timedOut ? (
              <>
                <h2 className="text-lg font-semibold tracking-tight">Still waiting</h2>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  We haven't heard from M-Pesa about your {kes(waiting.amount)} deposit yet. If you entered your PIN, it may still arrive. You'll be notified when it does.
                </p>
                <div className="mt-6 flex w-full gap-2">
                  <Button variant="secondary" className="h-11 flex-1" onClick={() => setWaiting({ ...waiting, startedAt: Date.now(), timedOut: false })}>
                    Check again
                  </Button>
                  <Button className="h-11 flex-1" onClick={() => setWaiting(null)}>Close</Button>
                </div>
              </>
            ) : (
              <>
                <span className="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary">
                  <Loader2 size={26} className="animate-spin" />
                </span>
                <h2 className="mt-4 text-lg font-semibold tracking-tight">Check your phone</h2>
                <p className="mt-1 text-4xl font-semibold tracking-tight">{kes(waiting.amount)}</p>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Enter your M-Pesa PIN on {user.phone} to complete the deposit. This screen updates by itself.
                </p>
                <Button variant="secondary" className="mt-6 h-11 w-full" onClick={() => setWaiting(null)}>Stop waiting</Button>
              </>
            )}
          </motion.div>
        ) : receipt ? (
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-4 text-center">
            <motion.span
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="grid h-14 w-14 place-items-center rounded-full bg-chart-3 text-background"
            >
              <Check size={28} strokeWidth={3} />
            </motion.span>

            <p className="mt-4 text-sm text-muted-foreground">{receipt.isDemo ? "Demo deposit added" : HEADLINE[receipt.kind]}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight">{kes(receipt.amount)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{subline(receipt)}</p>

            <div className="mt-6 w-full space-y-2.5 rounded-xl border bg-background/40 p-4 text-sm">
              {showFees && (
                <>
                  <div className="flex justify-between"><span className="text-muted-foreground">Fee</span><span>{kes(receipt.fee)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Total deducted</span><span className="font-medium">{kes(receipt.amount + receipt.fee)}</span></div>
                </>
              )}
              {receipt.isDemo && (
                <div className="flex justify-between"><span className="text-muted-foreground">Transaction type</span><span className="font-medium">Demo only</span></div>
              )}
              {receipt.reference && (
                <div className="flex justify-between"><span className="text-muted-foreground">Reference</span><span className="font-mono text-xs">{receipt.reference}</span></div>
              )}
              <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{formatWhen(receipt.at)}</span></div>
              {receipt.isDemo && (
              <p className="mt-3 w-full rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-left text-xs text-muted-foreground">
                Demo transaction only. No M-Pesa payment was made and no real funds were received. This amount was added to the demo wallet balance.
              </p>
            )}

            {receipt.kind === "Withdraw" && (
                <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="text-chart-3">Completed</span></div>
              )}
            </div>

            {receipt.kind === "Withdraw" && (
              <p className="mt-3 text-xs text-muted-foreground">
                Your available balance is updated immediately.
              </p>
            )}

            <div className="mt-6 flex w-full gap-2">
              {receipt.kind !== "Request" && (
                <Button variant="secondary" className="h-11 flex-1" onClick={() => { setReceipt(null); navigate("Transactions"); }}>
                  View receipt
                </Button>
              )}
              <Button className="h-11 flex-1" onClick={() => setReceipt(null)}>Done</Button>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-4">
            <h2 className="font-medium">{labels[tab]}</h2>

            {(tab === "Send" || tab === "Request") && (
              <div className="space-y-1.5">
                <Label htmlFor="w-user">Username</Label>
                <Input id="w-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@demo_brian" autoComplete="off" />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="w-amt">Amount (KES)</Label>
              <Input
                id="w-amt"
                type="number"
                min={1}
                step={tab === "Deposit" || tab === "Withdraw" ? 1 : "any"}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={tab === "Withdraw" ? "500" : "1000"}
              />
            </div>

            {(tab === "Send" || tab === "Request") && (
              <div className="space-y-1.5">
                <Label htmlFor="w-note">Note (optional)</Label>
                <Input id="w-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Lunch" />
              </div>
            )}

            {tab === "Send" && amt > 0 && (
              <div className="space-y-1.5 rounded-xl border bg-background/40 p-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span>{kes(amt)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Fee (0.5%, min KES 2)</span><span>{kes(sendFee)}</span></div>
                <div className="flex justify-between border-t pt-1.5 font-medium"><span>Total deducted</span><span>{kes(amt + sendFee)}</span></div>
              </div>
            )}

            {tab === "Withdraw" && amt > 0 && (
              <div className="space-y-1.5 rounded-xl border bg-background/40 p-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">You receive</span><span>{kes(amt)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Fee (1%, min KES 5)</span><span>{kes(withdrawFee)}</span></div>
                <div className="flex justify-between border-t pt-1.5 font-medium"><span>Total deducted</span><span>{kes(amt + withdrawFee)}</span></div>
              </div>
            )}

            {tab === "Deposit" && (
              <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                <p>Add funds to your NAFAKA demo balance. Maximum {kes(DEPOSIT_MAX)} per deposit.</p>
                <p><strong className="text-foreground">Demo only:</strong> This does not send an M-Pesa STK push, request your M-Pesa PIN or transfer real money.</p>
              </div>
            )}

            {tab === "Withdraw" && (
              <p className="text-xs text-muted-foreground">Withdraw from your available balance. Minimum {kes(WITHDRAW_MIN)}.</p>
            )}

            {(tab === "Send" || tab === "Withdraw") && PinField}

            {error && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>
            )}

            <Button
              className="h-11 w-full"
              onClick={submit}
              disabled={busy || ((tab === "Send" || tab === "Withdraw") && !pinOk)}
            >
              {busy ? "Processing..." : cta[tab]}
            </Button>

            {tab === "Request" && (
              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-medium">Requests sent to you</h3>
                {incoming.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No one is asking you for money right now.</p>
                ) : (
                  incoming.map((r) => (
                    <div key={r.id} className="space-y-3 rounded-xl border bg-background/40 p-3 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium">{r.from}</p>
                          <p className="text-xs text-muted-foreground">{r.note ? `"${r.note}"` : "No note"}</p>
                        </div>
                        <p className="font-semibold">{kes(r.amount)}</p>
                      </div>
                      {payingId === r.id ? (
                        <div className="space-y-2">
                          {PinField}
                          <div className="flex gap-2">
                            <Button className="h-10 flex-1" disabled={busy || !pinOk} onClick={() => payRequest(r)}>
                              {busy ? "Processing..." : `Pay ${kes(r.amount)} + fee`}
                            </Button>
                            <Button variant="secondary" className="h-10" onClick={() => { setPayingId(null); setPin(""); }}>Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <Button className="h-10 flex-1" disabled={busy} onClick={() => { setPayingId(r.id); setPin(""); setError(""); }}>Pay</Button>
                          <Button variant="secondary" className="h-10 flex-1" disabled={busy} onClick={() => declineRequest(r)}>Decline</Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
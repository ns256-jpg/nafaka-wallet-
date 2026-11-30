import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Plus, Send, HandCoins, Landmark, Check, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { walletAPI, otpAPI, apiFetch } from "@/services/api";
import type { User } from "@/types";

// Must match the backend's OTP purpose for withdrawals
const OTP_PURPOSE = "WITHDRAWAL";

const DEPOSIT_MAX = 150000;
const WITHDRAW_MIN = 10;
const WITHDRAW_MAX = 150000;
const POLL_MS = 3000;
const WAIT_LIMIT_MS = 120000;
const CODE_COOLDOWN_S = 60;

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
  counterparty?: string;
  at: Date;
  message: string;
}

interface Waiting {
  id: string;
  amount: number;
  startedAt: number;
  timedOut: boolean;
}

const HEADLINE: Record<TabId, string> = {
  Deposit: "Deposit received",
  Send: "Money sent",
  Request: "Request sent",
  Withdraw: "Withdrawal in progress",
};

const formatWhen = (d: Date) =>
  d.toLocaleString("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function WalletPage({ user, balance, balanceLoading, refreshBalance, refreshUnread, navigate }: Props) {
  const [tab, setTab] = useState<TabId>("Deposit");
  const [amount, setAmount] = useState("");
  const [username, setUsername] = useState("");
  const [note, setNote] = useState("");
  const [otp, setOtp] = useState("");
  const [codeNote, setCodeNote] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);

  const amt = Number(amount) || 0;
  const sendFee = amt > 0 ? Math.max(Math.ceil(amt * 0.005), 2) : 0;
  const withdrawFee = amt > 0 ? Math.max(Math.ceil(amt * 0.01), 5) : 0;
  const cleanUser = username.trim().replace("@", "").toLowerCase();

  const clearForm = () => {
    setAmount("");
    setUsername("");
    setNote("");
    setOtp("");
    setCodeNote("");
  };

  const switchTab = (t: TabId) => {
    setTab(t);
    setError("");
    setReceipt(null);
    setOtp("");
    setCodeNote("");
  };

  const finish = (r: Receipt) => {
    setReceipt(r);
    clearForm();
    refreshBalance();
    refreshUnread();
  };

  // Countdown for the resend button
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Watch a pending deposit until M-Pesa confirms or rejects it
  useEffect(() => {
    if (!waiting || waiting.timedOut) return;

    const timer = setInterval(async () => {
      try {
        const s: any = await apiFetch(`/mpesa/status/${waiting.id}`);
        if (s.status === "SUCCESS") {
          setWaiting(null);
          finish({ kind: "Deposit", amount: waiting.amount, fee: 0, at: new Date(), message: "" });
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

  const sendCode = async () => {
    setError("");
    setSendingCode(true);
    try {
      const res: any = await otpAPI.generate(OTP_PURPOSE);
      setCodeNote(res?.message || "Code sent to your email.");
      setCooldown(CODE_COOLDOWN_S);
    } catch (e: any) {
      const msg = String(e?.message || "");
      const wait = msg.match(/wait (\d+) seconds/);
      if (wait) {
        setCooldown(Number(wait[1]));
        setCodeNote("A code was sent a moment ago. Check your email.");
      } else {
        setError(msg || "Could not send the code");
      }
    } finally {
      setSendingCode(false);
    }
  };

  const submit = async () => {
    setError("");

    if (amt < 1) return setError("Enter an amount of at least KES 1.");
    if ((tab === "Deposit" || tab === "Withdraw") && !Number.isInteger(amt))
      return setError("M-Pesa takes whole shillings only.");
    if ((tab === "Send" || tab === "Request") && !cleanUser) return setError("Enter the recipient's username.");

    if (tab === "Deposit" && amt > DEPOSIT_MAX)
      return setError(`The maximum deposit is ${kes(DEPOSIT_MAX)}.`);
    if (tab === "Send" && balance !== null && amt + sendFee > balance)
      return setError(`Insufficient balance. You need ${kes(amt + sendFee)} including the fee.`);
    if (tab === "Withdraw") {
      if (amt < WITHDRAW_MIN) return setError(`The minimum withdrawal is ${kes(WITHDRAW_MIN)}.`);
      if (amt > WITHDRAW_MAX) return setError(`The maximum withdrawal is ${kes(WITHDRAW_MAX)}.`);
      if (balance !== null && amt + withdrawFee > balance)
        return setError(`Insufficient balance. You need ${kes(amt + withdrawFee)} including the fee.`);
      if (otp.length !== 6) return setError("Enter the 6-digit code from your email.");
    }

    setBusy(true);
    try {
      if (tab === "Deposit") {
        const res: any = await walletAPI.deposit(amt);
        setWaiting({ id: res.transactionId, amount: amt, startedAt: Date.now(), timedOut: false });
        setAmount("");
      } else if (tab === "Send") {
        const res: any = await walletAPI.send(cleanUser, amt, note.trim() || undefined);
        finish({ kind: "Send", amount: amt, fee: sendFee, counterparty: cleanUser, at: new Date(), message: res?.message || "" });
      } else if (tab === "Request") {
        const res: any = await walletAPI.request(cleanUser, amt, note.trim() || undefined);
        finish({ kind: "Request", amount: amt, fee: 0, counterparty: cleanUser, at: new Date(), message: res?.message || "" });
      } else {
        const res: any = await walletAPI.withdraw(amt, otp.trim());
        finish({ kind: "Withdraw", amount: amt, fee: withdrawFee, at: new Date(), message: res?.message || "" });
      }
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const labels: Record<TabId, string> = {
    Deposit: "Deposit from M-Pesa",
    Send: "Send money",
    Request: "Request money",
    Withdraw: "Withdraw to M-Pesa",
  };
  const cta: Record<TabId, string> = {
    Deposit: "Continue to M-Pesa",
    Send: "Send money",
    Request: "Send request",
    Withdraw: "Withdraw",
  };

  const subline = (r: Receipt) => {
    if (r.kind === "Send") return `to @${r.counterparty}`;
    if (r.kind === "Request") return `requested from @${r.counterparty}`;
    if (r.kind === "Withdraw") return "to your M-Pesa";
    return "from M-Pesa";
  };

  const hasReceipt = receipt && (receipt.kind === "Send" || receipt.kind === "Withdraw" || receipt.kind === "Deposit");
  const showFees = receipt && (receipt.kind === "Send" || receipt.kind === "Withdraw");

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
        {waiting ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center py-4 text-center"
          >
            {waiting.timedOut ? (
              <>
                <h2 className="text-lg font-semibold tracking-tight">Still waiting</h2>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  We haven't heard from M-Pesa about your {kes(waiting.amount)} deposit yet. If you entered your PIN, it
                  may still arrive. You'll be notified when it does.
                </p>
                <div className="mt-6 flex w-full gap-2">
                  <Button
                    variant="secondary"
                    className="h-11 flex-1"
                    onClick={() => setWaiting({ ...waiting, startedAt: Date.now(), timedOut: false })}
                  >
                    Check again
                  </Button>
                  <Button className="h-11 flex-1" onClick={() => setWaiting(null)}>
                    Close
                  </Button>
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
                <Button variant="secondary" className="mt-6 h-11 w-full" onClick={() => setWaiting(null)}>
                  Stop waiting
                </Button>
              </>
            )}
          </motion.div>
        ) : receipt ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center py-4 text-center"
          >
            <motion.span
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="grid h-14 w-14 place-items-center rounded-full bg-chart-3 text-background"
            >
              <Check size={28} strokeWidth={3} />
            </motion.span>

            <p className="mt-4 text-sm text-muted-foreground">{HEADLINE[receipt.kind]}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight">{kes(receipt.amount)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{subline(receipt)}</p>

            <div className="mt-6 w-full space-y-2.5 rounded-xl border bg-background/40 p-4 text-sm">
              {showFees && (
                <>
                  <div className="flex justify-between"><span className="text-muted-foreground">Fee</span><span>{kes(receipt.fee)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Total deducted</span><span className="font-medium">{kes(receipt.amount + receipt.fee)}</span></div>
                </>
              )}
              <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{formatWhen(receipt.at)}</span></div>
              {receipt.kind === "Withdraw" && (
                <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="text-chart-4">Processing</span></div>
              )}
            </div>

            {receipt.kind === "Withdraw" && (
              <p className="mt-3 text-xs text-muted-foreground">
                The money is sent to {user.phone}. If it can't be sent, the full amount including the fee returns to your wallet.
              </p>
            )}

            <div className="mt-6 flex w-full gap-2">
              {hasReceipt && (
                <Button
                  variant="secondary"
                  className="h-11 flex-1"
                  onClick={() => { setReceipt(null); navigate("Transactions"); }}
                >
                  View receipt
                </Button>
              )}
              <Button className="h-11 flex-1" onClick={() => setReceipt(null)}>
                Done
              </Button>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-4">
            <h2 className="font-medium">{labels[tab]}</h2>

            {(tab === "Send" || tab === "Request") && (
              <div className="space-y-1.5">
                <Label htmlFor="w-user">Username</Label>
                <Input id="w-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@jane" autoComplete="off" />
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
              <p className="text-xs text-muted-foreground">
                A payment prompt goes to your registered number ({user.phone}). Enter your M-Pesa PIN to complete it. Up to {kes(DEPOSIT_MAX)} per deposit.
              </p>
            )}

            {tab === "Withdraw" && (
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">
                  Funds are sent to {user.phone}. Minimum {kes(WITHDRAW_MIN)}.
                </p>
                <Label htmlFor="w-otp">Verification code</Label>
                <div className="flex gap-2">
                  <Input
                    id="w-otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="6-digit code"
                    className="tracking-widest"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="shrink-0"
                    onClick={sendCode}
                    disabled={sendingCode || cooldown > 0}
                  >
                    {sendingCode ? "Sending..." : cooldown > 0 ? `Resend in ${clock(cooldown)}` : codeNote ? "Resend code" : "Send code"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {codeNote || "We'll email you a 6-digit code to confirm it's you."}
                </p>
              </div>
            )}

            {error && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>
            )}

            <Button
              className="h-11 w-full"
              onClick={submit}
              disabled={busy || (tab === "Withdraw" && otp.length !== 6)}
            >
              {busy ? "Processing..." : cta[tab]}
            </Button>
          </div>
        )}
      </Card>
    </motion.div>
  );
}
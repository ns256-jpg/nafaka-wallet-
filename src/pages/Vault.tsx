import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { PiggyBank, ArrowDownToLine, ArrowUpFromLine, Target, Pencil } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { vaultAPI } from "@/services/api";
import type { User } from "@/types";

interface Props {
  user: User;
  balance: number | null;
  refreshBalance: () => void;
  refreshUnread: () => void;
}

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Mode = "deposit" | "withdraw" | "goal" | null;

export function VaultPage({ balance, refreshBalance, refreshUnread }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [vaultBalance, setVaultBalance] = useState(0);
  const [goal, setGoal] = useState<number | null>(null);
  const [goalName, setGoalName] = useState("");
  const [history, setHistory] = useState<any[]>([]);

  const [mode, setMode] = useState<Mode>(null);
  const [amount, setAmount] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await vaultAPI.get();
      const v = d?.vault || d;
      setVaultBalance(Number(v?.balance || 0));
      setGoal(v?.goal ? Number(v.goal) : null);
      setGoalName(v?.goalName || "");
      setHistory(Array.isArray(v?.history) ? v.history : []);
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load your vault");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const pct = goal ? Math.min(100, Math.round((vaultBalance / goal) * 100)) : 0;
  const remaining = goal ? Math.max(0, goal - vaultBalance) : 0;
  const reached = !!goal && vaultBalance >= goal;

  const openMode = (m: Mode) => {
    setMode(m);
    setAmount(m === "goal" && goal ? String(goal) : "");
    setNameInput(m === "goal" ? goalName : "");
    setFormError("");
  };

  const submit = async () => {
    setFormError("");
    const amt = Number(amount);
    if (!amt || amt < 1) return setFormError("Enter an amount of at least KES 1.");

    if (mode === "deposit" && balance !== null && amt > balance)
      return setFormError(`Your wallet has ${kes(balance)}.`);
    if (mode === "withdraw" && amt > vaultBalance)
      return setFormError(`Your vault only has ${kes(vaultBalance)}.`);
    if (mode === "goal" && !nameInput.trim()) return setFormError("Give your goal a name.");

    setBusy(true);
    try {
      if (mode === "deposit") await vaultAPI.deposit(amt);
      else if (mode === "withdraw") await vaultAPI.withdraw(amt);
      else if (mode === "goal") await vaultAPI.setGoal(amt, nameInput.trim());
      setMode(null);
      await load();
      refreshBalance();
      refreshUnread();
    } catch (e: any) {
      setFormError(e.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === "deposit" ? "Add to vault" : mode === "withdraw" ? "Move to wallet" : goal ? "Edit goal" : "Set a goal";
  const desc =
    mode === "deposit"
      ? "Move money from your wallet into your vault."
      : mode === "withdraw"
      ? "Move money from your vault back to your wallet."
      : "Name what you're saving for and set a target.";

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pb-20 lg:pb-0">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vault</h1>
        <p className="text-sm text-muted-foreground">Set money aside for what matters.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-primary/25 via-card to-card p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-56" />
            <Skeleton className="h-2 w-full" />
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">{goalName ? goalName : "Vault balance"}</p>
                <p className="mt-1 text-4xl font-semibold tracking-tight">{kes(vaultBalance)}</p>
              </div>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
                <PiggyBank size={22} />
              </span>
            </div>

            {goal ? (
              <div className="mt-5">
                <Progress value={pct} />
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{pct}% of {kes(goal)}</span>
                  <span>{reached ? "Goal reached" : `${kes(remaining)} to go`}</span>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">No goal yet. Set one to track your progress.</p>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button className="h-11 gap-2" onClick={() => openMode("deposit")}>
                <ArrowDownToLine size={16} />Add money
              </Button>
              <Button variant="secondary" className="h-11 gap-2" onClick={() => openMode("withdraw")} disabled={vaultBalance <= 0}>
                <ArrowUpFromLine size={16} />Move to wallet
              </Button>
            </div>
          </>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-chart-2/15 text-chart-2">
              <Target size={18} />
            </span>
            <div>
              <p className="text-sm font-medium">{goal ? goalName || "Savings goal" : "Savings goal"}</p>
              <p className="text-xs text-muted-foreground">
                {goal ? `Target ${kes(goal)}` : "Give your savings a purpose and a target."}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" className="gap-1.5" onClick={() => openMode("goal")}>
            <Pencil size={13} />{goal ? "Edit" : "Set goal"}
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Vault activity</h2>
          <span className="text-xs text-muted-foreground">Latest 30</span>
        </div>
        {loading ? (
          <Skeleton className="h-12 w-full" />
        ) : history.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Your deposits and withdrawals will appear here.</p>
        ) : (
          <div className="divide-y divide-border">
            {history.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.type === "VAULT_DEPOSIT" ? "Added to vault" : "Moved to wallet"}</p>
                  <p className="text-xs text-muted-foreground">{item.createdAt ? new Date(item.createdAt).toLocaleString("en-KE") : item.description}</p>
                </div>
                <span className={item.type === "VAULT_DEPOSIT" ? "shrink-0 text-sm font-semibold text-primary" : "shrink-0 text-sm font-semibold"}>
                  {item.type === "VAULT_DEPOSIT" ? "+" : "−"}{kes(item.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Dialog open={mode !== null} onOpenChange={(o) => { if (!o) setMode(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{desc}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {mode === "goal" && (
              <div className="space-y-1.5">
                <Label htmlFor="v-name">Goal name</Label>
                <Input id="v-name" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="e.g. School fees" />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="v-amt">{mode === "goal" ? "Target amount (KES)" : "Amount (KES)"}</Label>
              <Input id="v-amt" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" />
              {mode === "deposit" && balance !== null && (
                <p className="text-xs text-muted-foreground">Wallet balance: {kes(balance)}</p>
              )}
              {mode === "withdraw" && (
                <p className="text-xs text-muted-foreground">Vault balance: {kes(vaultBalance)}</p>
              )}
            </div>

            {formError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{formError}</p>
            )}

            <Button className="h-11 w-full" onClick={submit} disabled={busy}>
              {busy ? "Processing..." : mode === "deposit" ? "Add to vault" : mode === "withdraw" ? "Move to wallet" : "Save goal"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
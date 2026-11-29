/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import { settingsAPI, errorText } from "../../services/api";
import { Button, Skeleton, cx } from "../../components/shared/ui";
import { Field, Message, inputClass } from "../../components/shared/Field";
import { PinPrompt } from "../../components/shared/PinPrompt";
import { dateTime, kes } from "../../lib/format";

const MIN_LIMIT = 100;
const MAX_DAILY = 300_000;
const MAX_MONTHLY = 3_000_000;

const toInt = (v: string): number => (/^\d+$/.test(v.trim()) ? Number(v.trim()) : NaN);

function Meter({ title, spent, limit, remaining, isDefault, reset }: { title: string; spent: number; limit: number; remaining: number; isDefault: boolean; reset: string }) {
  const pct = limit > 0 ? (spent / limit) * 100 : 0;
  const bar = Math.min(100, pct);
  const color = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warn" : "bg-primary";
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm text-muted-foreground">{title}</p>
        {isDefault && <span className="text-xs text-muted-foreground">Standard limit</span>}
      </div>
      <p className="num mt-1 text-2xl font-semibold tracking-tight">{kes(limit)}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
        <div className={cx("h-full rounded-full transition-all", color)} style={{ width: `${bar}%` }} />
      </div>
      <p className="num mt-2 text-sm">
        {kes(spent)} spent, <span className="text-muted-foreground">{kes(remaining)} left</span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{reset}</p>
    </div>
  );
}

export function LimitsSection({ hasPin }: { hasPin: boolean }) {
  const [data, setData] = useState<any | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [daily, setDaily] = useState("");
  const [monthly, setMonthly] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pinError, setPinError] = useState("");

  const load = useCallback(async () => {
    setFailed(null);
    try {
      const d = await settingsAPI.getLimits();
      setData(d);
      setDaily(String(d.daily.limit));
      setMonthly(String(d.monthly.limit));
    } catch (e) {
      setFailed(errorText(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground">{failed}</p>
        <Button className="mt-4" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!data) return <Skeleton className="h-96 w-full rounded-2xl" />;

  const d = toInt(daily);
  const m = toInt(monthly);
  const changed = d !== data.daily.limit || m !== data.monthly.limit;

  const check = (): string | null => {
    if (Number.isNaN(d) || Number.isNaN(m)) return "Enter both limits as whole shillings, for example 50000.";
    if (d < MIN_LIMIT || m < MIN_LIMIT) return `A limit must be at least ${kes(MIN_LIMIT)}.`;
    if (d > MAX_DAILY) return `The daily limit can't be more than ${kes(MAX_DAILY)}.`;
    if (m > MAX_MONTHLY) return `The monthly limit can't be more than ${kes(MAX_MONTHLY)}.`;
    if (d > m) return "The daily limit can't be higher than the monthly limit.";
    return null;
  };

  const review = () => {
    setMsg(null);
    const problem = check();
    setFormError(problem);
    if (problem) return;
    setPinError("");
    setPromptOpen(true);
  };

  const confirm = async (pin: string) => {
    setPinError("");
    setBusy(true);
    try {
      const res = await settingsAPI.updateLimits(d, m, pin);
      setPromptOpen(false);
      setMsg(res?.message || "Your limits were saved.");
      await load();
    } catch (err) {
      setPinError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const rises = d > data.daily.limit || m > data.monthly.limit;
  const rows = [
    { label: "Daily limit", value: d === data.daily.limit ? kes(d) : `${kes(data.daily.limit)} to ${kes(d)}` },
    { label: "Monthly limit", value: m === data.monthly.limit ? kes(m) : `${kes(data.monthly.limit)} to ${kes(m)}` },
    ...(rises ? [{ label: "A higher limit starts", value: "in 24 hours" }] : []),
  ];

  const pending = data.pending;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Meter title="Daily limit" spent={data.daily.spent} limit={data.daily.limit} remaining={data.daily.remaining} isDefault={data.daily.isDefault} reset="Starts again at midnight, Kenyan time" />
        <Meter title="Monthly limit" spent={data.monthly.spent} limit={data.monthly.limit} remaining={data.monthly.remaining} isDefault={data.monthly.isDefault} reset="Starts again on the 1st, Kenyan time" />
      </div>

      {pending && (
        <Message tone="warn">
          A higher limit is waiting
          {pending.dailyLimit ? `: daily ${kes(pending.dailyLimit)}` : ""}
          {pending.monthlyLimit ? `${pending.dailyLimit ? "," : ":"} monthly ${kes(pending.monthlyLimit)}` : ""}. It takes effect {dateTime(pending.from)}.
        </Message>
      )}

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold tracking-tight">Change your limits</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You get a warning at 80%, and sending stops at 100%. Fees aren't counted. Lowering a limit works straight away. Raising one takes 24 hours, so a stolen login can't lift your protection at once.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Daily limit (KES)" hint={`From ${MIN_LIMIT.toLocaleString("en-KE")} to ${MAX_DAILY.toLocaleString("en-KE")}`}>
            <input className={cx(inputClass, "num")} inputMode="numeric" value={daily} onChange={(e) => setDaily(e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="Monthly limit (KES)" hint={`From ${MIN_LIMIT.toLocaleString("en-KE")} to ${MAX_MONTHLY.toLocaleString("en-KE")}`}>
            <input className={cx(inputClass, "num")} inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>

        <div className="mt-4 space-y-3">
          {!hasPin && <Message tone="warn">Set a PIN first. Changing limits needs your PIN.</Message>}
          {formError && <Message tone="bad">{formError}</Message>}
          {msg && <Message tone="good">{msg}</Message>}
          <Button onClick={review} disabled={!changed || !hasPin}>
            Review change
          </Button>
        </div>
      </section>

      <PinPrompt open={promptOpen} title="Confirm your new limits" rows={rows} confirmLabel="Save limits" busy={busy} error={pinError} onConfirm={(p) => void confirm(p)} onClose={() => setPromptOpen(false)} />
    </div>
  );
}
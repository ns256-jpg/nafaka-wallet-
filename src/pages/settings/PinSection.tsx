/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { pinAPI, errorText } from "../../services/api";
import { Button, Pill, Skeleton } from "../../components/shared/ui";
import { Field, Message, inputClass } from "../../components/shared/Field";
import { PinField } from "../../components/shared/PinField";
import { dateTime } from "../../lib/format";

type Note = { tone: "good" | "bad" | "warn"; text: string } | null;
const isPin = (v: string): boolean => /^\d{4}$/.test(v);

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CreateForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Note>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!password) return setMsg({ tone: "bad", text: "Enter your password to confirm it's you." });
    if (!isPin(pin)) return setMsg({ tone: "bad", text: "Your PIN must be exactly 4 digits." });
    if (pin !== again) return setMsg({ tone: "bad", text: "The two PINs don't match." });
    setBusy(true);
    try {
      const r = await pinAPI.set(password, pin);
      setMsg({ tone: "good", text: r?.message || "Your PIN is set." });
      setPassword("");
      setPin("");
      setAgain("");
      onDone();
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Create your PIN">
      <p className="mb-4 text-sm text-muted-foreground">You need a PIN to send money, pay a shared expense, set up scheduled payments, change limits and withdraw. Choose 4 digits you don't use anywhere else.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Your password" hint="We ask for it once, to make sure it's you.">
          <input type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <PinField label="New PIN" value={pin} onChange={setPin} />
          <PinField label="New PIN again" value={again} onChange={setAgain} />
        </div>
        {msg && <Message tone={msg.tone}>{msg.text}</Message>}
        <Button type="submit" loading={busy}>
          Create PIN
        </Button>
      </form>
    </Card>
  );
}

function ChangeForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Note>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!isPin(current)) return setMsg({ tone: "bad", text: "Enter your current 4-digit PIN." });
    if (!isPin(next)) return setMsg({ tone: "bad", text: "Your new PIN must be exactly 4 digits." });
    if (next === current) return setMsg({ tone: "bad", text: "Your new PIN must be different from the current one." });
    if (next !== again) return setMsg({ tone: "bad", text: "The two new PINs don't match." });
    setBusy(true);
    try {
      const r = await pinAPI.change(current, next);
      setMsg({ tone: "good", text: r?.message || "Your PIN was changed." });
      setCurrent("");
      setNext("");
      setAgain("");
      onDone();
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Change your PIN">
      <form onSubmit={submit} className="space-y-4">
        <PinField label="Current PIN" value={current} onChange={setCurrent} />
        <div className="grid gap-4 sm:grid-cols-2">
          <PinField label="New PIN" value={next} onChange={setNext} />
          <PinField label="New PIN again" value={again} onChange={setAgain} />
        </div>
        <p className="text-xs text-muted-foreground">After a change, other devices are signed out, and sends and withdrawals pause for 24 hours.</p>
        {msg && <Message tone={msg.tone}>{msg.text}</Message>}
        <Button type="submit" loading={busy}>
          Change PIN
        </Button>
      </form>
    </Card>
  );
}

type Step = "start" | "phone" | "waiting" | "form" | "done";

function ResetFlow({ phoneRequired, onDone }: { phoneRequired: boolean; onDone: () => void }) {
  const [step, setStep] = useState<Step>("start");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Note>(null);
  const [vid, setVid] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");

  // While we wait for the M-Pesa prompt to be answered, ask the server every 3 seconds.
  useEffect(() => {
    if (step !== "waiting") return;
    let alive = true;
    let n = 0;
    const id = window.setInterval(async () => {
      n += 1;
      try {
        const r = await pinAPI.resetPhoneStatus(vid);
        if (!alive) return;
        if (r.status === "VERIFIED") {
          window.clearInterval(id);
          setMsg({ tone: "good", text: "Your phone is confirmed. Now choose a new PIN." });
          setStep("form");
          return;
        }
        if (r.status === "FAILED" || r.status === "EXPIRED") {
          window.clearInterval(id);
          setMsg({ tone: "bad", text: r.status === "EXPIRED" ? "The M-Pesa prompt expired. Send it again." : "The M-Pesa payment wasn't completed. You can try again." });
          setStep("phone");
          return;
        }
      } catch {
        // keep waiting
      }
      if (alive && n >= 40) {
        window.clearInterval(id);
        setMsg({ tone: "warn", text: "We haven't heard back from M-Pesa yet. Send the prompt again if you didn't get it." });
        setStep("phone");
      }
    }, 3000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [step, vid]);

  const requestCode = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await pinAPI.resetRequest();
      setMsg({ tone: "good", text: r?.message || "We emailed you a code." });
      setStep(phoneRequired ? "phone" : "form");
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const sendPrompt = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await pinAPI.resetPhoneStart();
      if (r?.skipped) {
        setVid("");
        setStep("form");
      } else {
        setVid(r.verificationId);
        setPhone(r.phone || "");
        setStep("waiting");
      }
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!/^\d{6}$/.test(code.trim())) return setMsg({ tone: "bad", text: "Enter the 6-digit code from your email." });
    if (!password) return setMsg({ tone: "bad", text: "Enter your password." });
    if (!isPin(pin)) return setMsg({ tone: "bad", text: "Your new PIN must be exactly 4 digits." });
    if (pin !== again) return setMsg({ tone: "bad", text: "The two PINs don't match." });
    setBusy(true);
    try {
      const r = await pinAPI.resetConfirm(code.trim(), password, pin, vid);
      setMsg({ tone: "good", text: r?.message || "Your PIN was reset." });
      setStep("done");
      onDone();
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Forgot your PIN?">
      {step === "start" && (
        <>
          <p className="text-sm text-muted-foreground">
            You can reset it in a few steps: we email you a code, {phoneRequired ? "you confirm it's your phone with a KES 1 M-Pesa payment (added to your wallet), " : ""}and you choose a new PIN. Other devices are then signed out, and sends and withdrawals pause for 24 hours.
          </p>
          {msg && <div className="mt-4"><Message tone={msg.tone}>{msg.text}</Message></div>}
          <Button className="mt-4" variant="secondary" loading={busy} onClick={() => void requestCode()}>
            Email me a code
          </Button>
        </>
      )}

      {step === "phone" && (
        <>
          <p className="text-sm text-muted-foreground">Step 2 of 3. We'll send an M-Pesa prompt for KES 1 to your registered number. Enter your M-Pesa PIN on your phone. The KES 1 is added to your wallet.</p>
          {msg && <div className="mt-4"><Message tone={msg.tone}>{msg.text}</Message></div>}
          <Button className="mt-4" loading={busy} onClick={() => void sendPrompt()}>
            Send the M-Pesa prompt
          </Button>
        </>
      )}

      {step === "waiting" && (
        <div className="flex items-start gap-3">
          <span className="mt-1 inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
          <div>
            <p className="text-[15px] font-medium">Waiting for you on your phone</p>
            <p className="mt-1 text-sm text-muted-foreground">Enter your M-Pesa PIN when the prompt appears{phone ? ` on ${phone}` : ""}. This page updates by itself.</p>
          </div>
        </div>
      )}

      {step === "form" && (
        <form onSubmit={confirm} className="space-y-4">
          <p className="text-sm text-muted-foreground">Step 3 of 3. Enter the code we emailed you, your password, and your new PIN.</p>
          <Field label="Code from your email">
            <input className={inputClass} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} autoComplete="one-time-code" />
          </Field>
          <Field label="Your password">
            <input type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <PinField label="New PIN" value={pin} onChange={setPin} />
            <PinField label="New PIN again" value={again} onChange={setAgain} />
          </div>
          {msg && <Message tone={msg.tone}>{msg.text}</Message>}
          <Button type="submit" loading={busy}>
            Reset PIN
          </Button>
        </form>
      )}

      {step === "done" && msg && <Message tone={msg.tone}>{msg.text}</Message>}
    </Card>
  );
}

export function PinSection({ onChanged }: { onChanged: () => void }) {
  const [st, setSt] = useState<any | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setSt(await pinAPI.status());
    } catch (e) {
      setFailed(errorText(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const changed = () => {
    void load();
    onChanged();
  };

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
  if (!st) return <Skeleton className="h-72 w-full rounded-2xl" />;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold tracking-tight">Your PIN</h2>
          <Pill tone={st.hasPin ? "good" : "warn"}>{st.hasPin ? "Set" : "Not set"}</Pill>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Your PIN approves payments inside NAFAKA: sending money, paying a shared expense, setting up a scheduled payment, changing limits and withdrawing. Adding money with M-Pesa doesn't need it.</p>
        <div className="mt-4 space-y-2">
          {st.recoveryRequired && <Message tone="bad">Your PIN is locked after too many wrong tries. Reset it below to use it again.</Message>}
          {st.locked && !st.recoveryRequired && st.lockedUntil && <Message tone="warn">Too many wrong tries. Your PIN is locked until {dateTime(st.lockedUntil)}.</Message>}
          {st.holdUntil && <Message tone="warn">Sends and withdrawals are paused until {dateTime(st.holdUntil)} after a recent security change.</Message>}
        </div>
      </section>

      {!st.hasPin ? <CreateForm onDone={changed} /> : <ChangeForm onDone={changed} />}
      {st.hasPin && <ResetFlow phoneRequired={st.phoneStepRequired !== false} onDone={changed} />}
    </div>
  );
}
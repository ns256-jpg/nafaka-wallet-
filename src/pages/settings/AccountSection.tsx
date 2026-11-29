/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { accountAPI, clearToken, errorText } from "../../services/api";
import { Button, Pill } from "../../components/shared/ui";
import { Message, inputClass, Field } from "../../components/shared/Field";
import { PinField } from "../../components/shared/PinField";

type Note = { tone: "good" | "bad" | "warn"; text: string } | null;

function Card({ title, danger, right, children }: { title: string; danger?: boolean; right?: ReactNode; children: ReactNode }) {
  return (
    <section className={danger ? "rounded-2xl border border-danger/30 bg-card p-5" : "rounded-2xl border border-border bg-card p-5"}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {right}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function UnfreezeFlow({ onChanged }: { onChanged: () => void }) {
  const [step, setStep] = useState<"start" | "waiting" | "ready" | "done">("start");
  const [password, setPassword] = useState("");
  const [vid, setVid] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Note>(null);

  // While the M-Pesa prompt is open, ask the server every 3 seconds whether it was answered.
  useEffect(() => {
    if (step !== "waiting") return;
    let alive = true;
    let n = 0;
    const id = window.setInterval(async () => {
      n += 1;
      try {
        const r = await accountAPI.unfreezeStatus(vid);
        if (!alive) return;
        if (r.status === "VERIFIED") {
          window.clearInterval(id);
          setMsg({ tone: "good", text: "Your phone is confirmed." });
          setStep("ready");
          return;
        }
        if (r.status === "FAILED" || r.status === "EXPIRED") {
          window.clearInterval(id);
          setMsg({ tone: "bad", text: r.status === "EXPIRED" ? "The M-Pesa prompt expired. Try again." : "The M-Pesa payment wasn't completed. You can try again." });
          setStep("start");
          return;
        }
      } catch {
        // keep waiting
      }
      if (alive && n >= 40) {
        window.clearInterval(id);
        setMsg({ tone: "warn", text: "We haven't heard back from M-Pesa yet. Try again if you didn't get the prompt." });
        setStep("start");
      }
    }, 3000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [step, vid]);

  const start = async () => {
    if (!password) return setMsg({ tone: "bad", text: "Enter your password." });
    setBusy(true);
    setMsg(null);
    try {
      const r = await accountAPI.unfreezeStart(password);
      if (r?.skipped) {
        setVid("");
        setStep("ready");
      } else {
        setVid(r.verificationId);
        setStep("waiting");
      }
    } catch (e) {
      setMsg({ tone: "bad", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await accountAPI.unfreezeConfirm(password, vid);
      setMsg({ tone: "good", text: r?.message || "Your account is unfrozen." });
      setStep("done");
      setPassword("");
      onChanged();
    } catch (e) {
      setMsg({ tone: "bad", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {step === "start" && (
        <>
          <p className="text-sm text-muted-foreground">You froze this account yourself, so you can lift it. Enter your password and we'll send a KES 1 M-Pesa prompt to your registered number. The KES 1 is added to your wallet.</p>
          <Field label="Your password">
            <input type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          {msg && <Message tone={msg.tone}>{msg.text}</Message>}
          <Button loading={busy} onClick={() => void start()}>
            Send the M-Pesa prompt
          </Button>
        </>
      )}
      {step === "waiting" && (
        <div className="flex items-start gap-3">
          <span className="mt-1 inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
          <div>
            <p className="text-[15px] font-medium">Waiting for you on your phone</p>
            <p className="mt-1 text-sm text-muted-foreground">Enter your M-Pesa PIN when the prompt appears. This page updates by itself.</p>
          </div>
        </div>
      )}
      {step === "ready" && (
        <>
          {msg && <Message tone={msg.tone}>{msg.text}</Message>}
          <Button loading={busy} onClick={() => void finish()}>
            Unfreeze my account
          </Button>
        </>
      )}
      {step === "done" && msg && <Message tone={msg.tone}>{msg.text}</Message>}
    </div>
  );
}

function FreezeCard({ summary, onChanged }: { summary: any; onChanged: () => void }) {
  const frozen = !!summary?.account?.frozen;
  const by = summary?.account?.frozenBy as string | null | undefined;
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Note>(null);

  const freeze = async () => {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const r = await accountAPI.freeze();
      setMsg({ tone: "good", text: r?.message || "Your account is frozen." });
      setConfirm(false);
      onChanged();
    } catch (e) {
      setMsg({ tone: "bad", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Freeze your account" right={<Pill tone={frozen ? "bad" : "good"}>{frozen ? "Frozen" : "Active"}</Pill>}>
      {!frozen && (
        <>
          <p className="text-sm text-muted-foreground">If your phone is lost or you think someone has your details, freeze your account. You can still sign in and look, but no money can move until you unfreeze it.</p>
          {msg && <div className="mt-4"><Message tone={msg.tone}>{msg.text}</Message></div>}
          <Button className="mt-4" variant={confirm ? "danger" : "secondary"} loading={busy} onClick={() => void freeze()}>
            {confirm ? "Tap again to freeze my account" : "Freeze my account"}
          </Button>
        </>
      )}
      {frozen && by === "ADMIN" && <Message tone="warn">NAFAKA froze this account. It can't be unfrozen here. Send a support request under Help and support.</Message>}
      {frozen && by !== "ADMIN" && <UnfreezeFlow onChanged={onChanged} />}
    </Card>
  );
}

function ExportCard() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Note>(null);

  const download = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const data = await accountAPI.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "nafaka-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
      setMsg({ tone: "good", text: "Your data was downloaded." });
    } catch (e) {
      setMsg({ tone: "bad", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Download my data">
      <p className="text-sm text-muted-foreground">Get a copy of the information NAFAKA holds about you, as a file. You can download it up to three times an hour.</p>
      {msg && <div className="mt-4"><Message tone={msg.tone}>{msg.text}</Message></div>}
      <Button className="mt-4" variant="secondary" loading={busy} onClick={() => void download()}>
        Download my data
      </Button>
    </Card>
  );
}

function CloseCard() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Note>(null);

  const submit = async () => {
    setMsg(null);
    if (word.trim() !== "CLOSE") return setMsg({ tone: "bad", text: "Type CLOSE in capital letters to confirm." });
    if (!password) return setMsg({ tone: "bad", text: "Enter your password." });
    if (!/^\d{4}$/.test(pin)) return setMsg({ tone: "bad", text: "Enter your 4-digit PIN." });
    setBusy(true);
    try {
      const r = await accountAPI.close(password, pin);
      setMsg({ tone: "good", text: r?.message || "Your account is closed. Signing you out." });
      window.setTimeout(() => {
        clearToken();
        localStorage.removeItem("nafaka_user");
        window.location.reload();
      }, 2500);
    } catch (e) {
      setMsg({ tone: "bad", text: errorText(e) });
      setBusy(false);
    }
  };

  return (
    <Card title="Close my account" danger>
      <p className="text-sm text-muted-foreground">Closing erases your personal details. The record of your payments is kept, as the law and the ledger require. You can't close while you still have:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>money in your wallet or savings</li>
        <li>payments that are still pending</li>
        <li>a group you belong to, or a loan that isn't paid</li>
        <li>an open shared expense</li>
      </ul>
      {!open ? (
        <Button className="mt-4" variant="danger" onClick={() => setOpen(true)}>
          I want to close my account
        </Button>
      ) : (
        <div className="mt-5 space-y-4">
          <Field label="Type CLOSE to confirm">
            <input className={inputClass} value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Your password">
            <input type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          <PinField label="Your PIN" value={pin} onChange={setPin} />
          {msg && <Message tone={msg.tone}>{msg.text}</Message>}
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void submit()}>
              Close my account for good
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function AccountSection({ summary, onChanged }: { summary: any; onChanged: () => void }) {
  return (
    <div className="space-y-6">
      <FreezeCard summary={summary} onChanged={onChanged} />
      <ExportCard />
      <CloseCard />
    </div>
  );
}
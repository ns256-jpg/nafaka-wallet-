/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { authAPI, settingsAPI, errorText } from "../../services/api";
import { Button, Icon, Pill, Skeleton, cx } from "../../components/shared/ui";
import { Field, Message, inputClass } from "../../components/shared/Field";
import { dateTime } from "../../lib/format";

function passwordProblem(p: string): string | null {
  if (p.length < 8) return "Your new password must be at least 8 characters.";
  if (p.length > 72) return "Your new password can be at most 72 characters.";
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Your new password needs at least one letter and one number.";
  return null;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SecuritySection() {
  const [sec, setSec] = useState<any | null>(null);
  const [sessions, setSessions] = useState<any[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);

  const [sessBusy, setSessBusy] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [sessMsg, setSessMsg] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    try {
      const d = await authAPI.sessions();
      setSessions(d.sessions ?? []);
    } catch {
      setSessions([]);
    }
  }, []);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setSec(await settingsAPI.security());
    } catch (e) {
      setFailed(errorText(e));
      return;
    }
    await loadSessions();
  }, [loadSessions]);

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
  if (!sec) return <Skeleton className="h-96 w-full rounded-2xl" />;

  const list: any[] = sec.checklist ?? [];
  const done = list.filter((i) => i.done).length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (!current) return setPwMsg({ tone: "bad", text: "Enter your current password." });
    const problem = passwordProblem(next);
    if (problem) return setPwMsg({ tone: "bad", text: problem });
    if (next !== again) return setPwMsg({ tone: "bad", text: "The two new passwords don't match." });
    setPwBusy(true);
    try {
      const res = await settingsAPI.updatePassword(current, next);
      setPwMsg({ tone: "good", text: res?.message || "Your password was changed. Sends and withdrawals are paused for 24 hours as a safety step." });
      setCurrent("");
      setNext("");
      setAgain("");
      await load();
    } catch (err) {
      setPwMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setPwBusy(false);
    }
  };

  const signOutDevice = async (id: string) => {
    setSessBusy(id);
    setSessMsg(null);
    try {
      await authAPI.revokeSession(id);
      await loadSessions();
    } catch (err) {
      setSessMsg(errorText(err));
    } finally {
      setSessBusy(null);
    }
  };

  const signOutOthers = async () => {
    if (!confirmAll) {
      setConfirmAll(true);
      return;
    }
    setSessBusy("all");
    setSessMsg(null);
    try {
      await authAPI.revokeOthers();
      setConfirmAll(false);
      await loadSessions();
    } catch (err) {
      setSessMsg(errorText(err));
    } finally {
      setSessBusy(null);
    }
  };

  const others = (sessions ?? []).filter((s) => !s.current);

  return (
    <div className="space-y-6">
      {sec.holdUntil && <Message tone="warn">Sends and withdrawals are paused until {dateTime(sec.holdUntil)} after a recent security change.</Message>}

      <Card title="Security checklist">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted-foreground">
            {done} of {list.length} done
          </span>
          <span className="num font-medium">{pct}%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <ul className="mt-4 divide-y divide-border">
          {list.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-3">
              <span className={cx("grid h-6 w-6 shrink-0 place-items-center rounded-full", i.done ? "bg-income/15 text-income" : "border border-border text-transparent")}>
                <Icon name="check" size={14} />
              </span>
              <span className={cx("flex-1 text-[15px]", !i.done && "text-muted-foreground")}>{i.label}</span>
              {!i.done && i.required && <Pill tone="warn">Needed</Pill>}
            </li>
          ))}
        </ul>
        {Array.isArray(sec.tips) && sec.tips.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-t border-border pt-4 text-xs text-muted-foreground">
            {sec.tips.map((t: string) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          Last sign-in: {sec.lastLoginAt ? dateTime(sec.lastLoginAt) : "this is your first"}. Password: {sec.passwordChangedAt ? `changed ${dateTime(sec.passwordChangedAt)}` : "never changed"}.
        </p>
      </Card>

      <Card title="Change password">
        <form onSubmit={changePassword} className="space-y-4">
          <Field label="Current password">
            <input type="password" className={inputClass} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          </Field>
          <Field label="New password" hint="8 to 72 characters, with at least one letter and one number.">
            <input type="password" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="New password again">
            <input type="password" className={inputClass} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
          </Field>
          <p className="text-xs text-muted-foreground">For your safety, other devices are signed out, and sends and withdrawals pause for 24 hours after a password change.</p>
          {pwMsg && <Message tone={pwMsg.tone}>{pwMsg.text}</Message>}
          <Button type="submit" loading={pwBusy}>
            Change password
          </Button>
        </form>
      </Card>

      <Card title="Your devices">
        {!sessions ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            <ul className="divide-y divide-border">
              {sessions.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[15px] font-medium">
                      <span className="truncate">{s.device || "Unknown device"}</span>
                      {s.current && <Pill tone="info">This device</Pill>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Active {dateTime(s.lastSeenAt)}
                      {s.ipAddress ? `, ${s.ipAddress}` : ""}
                    </p>
                  </div>
                  {!s.current && (
                    <Button variant="secondary" className="h-9 px-3" loading={sessBusy === s.id} onClick={() => void signOutDevice(s.id)}>
                      Sign out
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {sessMsg && <div className="mt-3"><Message tone="bad">{sessMsg}</Message></div>}
            {others.length > 0 && (
              <div className="mt-4">
                <Button variant={confirmAll ? "danger" : "secondary"} loading={sessBusy === "all"} onClick={() => void signOutOthers()}>
                  {confirmAll ? "Tap again to sign out all other devices" : "Sign out all other devices"}
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
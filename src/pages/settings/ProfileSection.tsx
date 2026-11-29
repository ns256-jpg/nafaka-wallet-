/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { settingsAPI, errorText } from "../../services/api";
import { Button, Pill, Skeleton } from "../../components/shared/ui";
import { Field, Message, inputClass } from "../../components/shared/Field";
import { shortDate } from "../../lib/format";

function ReadRow({ label, value, note, right }: { label: string; value: string; note?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-0.5 truncate text-[15px] font-medium">{value}</p>
        {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
      </div>
      {right}
    </div>
  );
}

export function ProfileSection({ onSaved }: { onSaved: () => void }) {
  const [data, setData] = useState<any | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      const d = await settingsAPI.getProfile();
      setData(d);
      setName(d.user.fullName);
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

  const u = data.user;
  const clean = name.replace(/\s+/g, " ").trim();
  const changed = clean !== u.fullName;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (clean.length < 2 || clean.length > 80) return setMsg({ tone: "bad", text: "Your name must be between 2 and 80 characters." });
    if (/[<>]/.test(clean)) return setMsg({ tone: "bad", text: "Your name can't contain < or >." });
    setBusy(true);
    try {
      await settingsAPI.updateProfile({ fullName: clean, phone: u.phone, username: u.username });
      setMsg({ tone: "good", text: "Your name was saved." });
      await load();
      onSaved();
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold tracking-tight">Your name</h2>
        <form onSubmit={save} className="mt-4 space-y-4">
          <Field label="Full name" hint="This is the name other people see, shortened, for example Jane K.">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
          </Field>
          {msg && <Message tone={msg.tone}>{msg.text}</Message>}
          <Button type="submit" loading={busy} disabled={!changed}>
            Save name
          </Button>
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-card px-5">
        <div className="divide-y divide-border">
          <ReadRow label="Username" value={`@${u.username}`} note="Usernames are permanent, so people can always find you." />
          <ReadRow label="Email" value={u.email} />
          <ReadRow
            label="Phone number"
            value={u.phone}
            note={
              data.phoneVerified
                ? "To change your number, send a support request (Settings, Help). It protects your money."
                : "Your first M-Pesa deposit verifies this number. You need that to withdraw."
            }
            right={<Pill tone={data.phoneVerified ? "good" : "warn"}>{data.phoneVerified ? "Verified" : "Not verified"}</Pill>}
          />
          <ReadRow label="Member since" value={shortDate(u.createdAt)} />
        </div>
      </section>
    </div>
  );
}
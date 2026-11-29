/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supportAPI, errorText } from "../../services/api";
import { Button, EmptyState, Pill, Skeleton } from "../../components/shared/ui";
import { Field, Message, inputClass } from "../../components/shared/Field";
import { dateTime } from "../../lib/format";

type SupportType = "PHONE_CHANGE" | "ACCOUNT_RECOVERY" | "DISPUTE" | "OTHER";

const TYPES: { key: SupportType; label: string }[] = [
  { key: "PHONE_CHANGE", label: "Change my phone number" },
  { key: "ACCOUNT_RECOVERY", label: "I can't get into my account" },
  { key: "DISPUTE", label: "A payment problem" },
  { key: "OTHER", label: "Something else" },
];

const STATUS: Record<string, { label: string; tone: "neutral" | "good" | "warn" | "bad" | "info" }> = {
  OPEN: { label: "Open", tone: "info" },
  IN_PROGRESS: { label: "Being looked at", tone: "warn" },
  RESOLVED: { label: "Resolved", tone: "good" },
  REJECTED: { label: "Closed without changes", tone: "neutral" },
};

const typeLabel = (k: string): string => TYPES.find((t) => t.key === k)?.label ?? "Support request";
const kenyanPhone = (v: string): boolean => /^(?:\+?254|0)[17]\d{8}$/.test(v.replace(/[\s-]/g, ""));

export function HelpSection() {
  const [list, setList] = useState<any[] | null>(null);
  const [type, setType] = useState<SupportType>("OTHER");
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await supportAPI.mine();
      setList(d.requests ?? []);
    } catch {
      setList([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const text = message.trim();
    if (text.length < 10) return setMsg({ tone: "bad", text: "Please tell us a little more (at least 10 characters)." });
    if (text.length > 1000) return setMsg({ tone: "bad", text: "Please keep it under 1,000 characters." });
    if (type === "PHONE_CHANGE" && !kenyanPhone(phone)) return setMsg({ tone: "bad", text: "Enter the new number as a Kenyan mobile number, for example 0712 345 678." });
    setBusy(true);
    try {
      const r = await supportAPI.create(type, text, type === "PHONE_CHANGE" ? phone.replace(/[\s-]/g, "") : undefined);
      setMsg({ tone: "good", text: r?.message || "Your request was sent. We'll update you here and in Notifications." });
      setMessage("");
      setPhone("");
      await load();
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold tracking-tight">Send a request</h2>
        <p className="mt-1 text-sm text-muted-foreground">For things you can't do yourself in the app, such as changing your phone number. A person reads every request.</p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <Field label="What do you need?">
            <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as SupportType)}>
              {TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          {type === "PHONE_CHANGE" && (
            <Field label="Your new phone number" hint="Changing it pauses sends and withdrawals for 24 hours, and your first deposit verifies the new number.">
              <input className={inputClass} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" />
            </Field>
          )}
          <Field label="Tell us what happened" hint={`${message.trim().length} of 1,000 characters`}>
            <textarea className={`${inputClass} h-32 resize-none py-3`} value={message} onChange={(e) => setMessage(e.target.value.slice(0, 1000))} />
          </Field>
          {msg && <Message tone={msg.tone}>{msg.text}</Message>}
          <Button type="submit" loading={busy}>
            Send request
          </Button>
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold tracking-tight">Your requests</h2>
        <div className="mt-3">
          {!list ? (
            <Skeleton className="h-20 w-full" />
          ) : list.length === 0 ? (
            <EmptyState title="No requests yet" text="When you send one, you can follow it here." />
          ) : (
            <ul className="divide-y divide-border">
              {list.map((r, i) => {
                const s = STATUS[r.status] ?? { label: r.status ?? "Open", tone: "neutral" as const };
                return (
                  <li key={r.id ?? i} className="flex items-start justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium">{typeLabel(r.type)}</p>
                      <p className="text-xs text-muted-foreground">{r.createdAt ? `Sent ${dateTime(r.createdAt)}` : ""}</p>
                      {r.message && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.message}</p>}
                      {r.resolutionNote && <p className="mt-1 text-sm">Reply: {r.resolutionNote}</p>}
                    </div>
                    <Pill tone={s.tone}>{s.label}</Pill>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
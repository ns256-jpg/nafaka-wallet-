/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import { passkeyAPI, errorText } from "../../services/api";
import { Button, Icon, Skeleton } from "../../components/shared/ui";
import { Field, Message, inputClass } from "../../components/shared/Field";
import { PinPrompt } from "../../components/shared/PinPrompt";
import { dateTime } from "../../lib/format";

type Mode = { kind: "add" } | { kind: "remove"; id: string; name: string } | null;

const browserError = (e: any): string => {
  const name = e?.cause?.name || e?.name;
  if (name === "NotAllowedError") return "The passkey wasn't added. You may have cancelled, or the confirmation timed out.";
  if (name === "InvalidStateError") return "This device already has a NAFAKA passkey.";
  return errorText(e);
};

export function PasskeysSection() {
  const [data, setData] = useState<any | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [mode, setMode] = useState<Mode>(null);
  const [busy, setBusy] = useState(false);
  const [pinError, setPinError] = useState("");
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const supported = browserSupportsWebAuthn();

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setData(await passkeyAPI.list());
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
  if (!data) return <Skeleton className="h-56 w-full rounded-2xl" />;

  const keys: any[] = data.passkeys ?? [];
  const max: number = data.max ?? 5;
  const canAdd = keys.length < max;

  const confirmAdd = async (pin: string) => {
    setBusy(true);
    setPinError("");
    setMsg(null);
    let options: any;
    try {
      options = await passkeyAPI.registerOptions(pin);
    } catch (e) {
      setPinError(errorText(e));
      setBusy(false);
      return;
    }
    setMode(null);
    try {
      const response = await startRegistration({ optionsJSON: options });
      await passkeyAPI.registerVerify(response, label.trim() || "This device");
      setMsg({ tone: "good", text: "Passkey added. It can now confirm payments in place of your PIN." });
      setLabel("");
      await load();
    } catch (e) {
      setMsg({ tone: "bad", text: browserError(e) });
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = async (pin: string) => {
    if (!mode || mode.kind !== "remove") return;
    setBusy(true);
    setPinError("");
    try {
      await passkeyAPI.remove(mode.id, pin);
      setMode(null);
      setMsg({ tone: "good", text: "Passkey removed." });
      await load();
    } catch (e) {
      setPinError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">Passkeys</h2>
        <span className="num text-xs text-muted-foreground">
          {keys.length} of {max}
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">A passkey lets you approve a payment with your fingerprint, face or screen lock, instead of typing your PIN. The secret never leaves your device. Your PIN still works as a backup.</p>

      {!supported && <div className="mt-4"><Message tone="warn">This browser can't use passkeys. Try a recent Chrome, Edge, Firefox or Safari.</Message></div>}

      {keys.length > 0 && (
        <ul className="mt-4 divide-y divide-border">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 py-3.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground">
                <Icon name="shield" size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{k.label || "Passkey"}</p>
                <p className="text-xs text-muted-foreground">
                  {k.createdAt ? `Added ${dateTime(k.createdAt)}` : "Added"}
                  {k.lastUsedAt ? `, last used ${dateTime(k.lastUsedAt)}` : ""}
                </p>
              </div>
              <Button variant="secondary" className="h-9 px-3" onClick={() => { setPinError(""); setMode({ kind: "remove", id: k.id, name: k.label || "Passkey" }); }}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      {supported && (
        <div className="mt-5 space-y-4">
          {canAdd ? (
            <>
              <Field label="Name this passkey" hint="For example My phone or Work laptop.">
                <input className={inputClass} value={label} onChange={(e) => setLabel(e.target.value.slice(0, 40))} placeholder="This device" />
              </Field>
              <Button onClick={() => { setPinError(""); setMsg(null); setMode({ kind: "add" }); }} loading={busy && mode === null}>
                Add a passkey
              </Button>
            </>
          ) : (
            <Message tone="warn">You have {max} passkeys, which is the most you can have. Remove one to add another.</Message>
          )}
        </div>
      )}

      {msg && <div className="mt-4"><Message tone={msg.tone}>{msg.text}</Message></div>}

      <PinPrompt
        open={mode !== null}
        title={mode?.kind === "remove" ? `Remove "${mode.name}"?` : "Add a passkey"}
        rows={mode?.kind === "add" ? [{ label: "Name", value: label.trim() || "This device" }] : mode?.kind === "remove" ? [{ label: "Passkey", value: mode.name }] : []}
        confirmLabel={mode?.kind === "remove" ? "Remove" : "Continue"}
        busy={busy}
        error={pinError}
        onConfirm={(p) => void (mode?.kind === "remove" ? confirmRemove(p) : confirmAdd(p))}
        onClose={() => setMode(null)}
      />
    </section>
  );
}
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "./ui";

interface Row {
  label: string;
  value: string;
}

interface Props {
  open: boolean;
  title: string;
  rows?: Row[];
  confirmLabel?: string;
  busy?: boolean;
  error?: string;
  onConfirm: (pin: string) => void;
  onClose: () => void;
}

// A confirmation sheet: shows what you are about to do, then asks for your PIN.
export function PinPrompt({ open, title, rows = [], confirmLabel = "Confirm", busy = false, error, onConfirm, onClose }: Props) {
  const [pin, setPin] = useState("");

  useEffect(() => {
    if (open) setPin("");
  }, [open]);

  useEffect(() => {
    if (error) setPin("");
  }, [error]);

  const ready = pin.length === 4 && !busy;
  const submit = () => {
    if (ready) onConfirm(pin);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.button
            aria-label="Close"
            className="absolute inset-0 bg-black/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={busy ? undefined : onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="pb-safe relative w-full max-w-md rounded-t-3xl border border-border bg-card p-6 sm:rounded-3xl"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 340 }}
          >
            <h3 className="text-lg font-semibold tracking-tight">{title}</h3>

            {rows.length > 0 && (
              <dl className="mt-4 divide-y divide-border rounded-2xl border border-border bg-background px-4">
                {rows.map((r) => (
                  <div key={r.label} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                    <dt className="text-muted-foreground">{r.label}</dt>
                    <dd className="num text-right font-medium">{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <p className="mt-5 text-sm text-muted-foreground">Enter your 4-digit PIN to confirm.</p>
            <input
              autoFocus
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={pin}
              placeholder="••••"
              aria-label="Your PIN"
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              className="num mt-2 h-14 w-full rounded-xl border border-border bg-background text-center text-3xl tracking-[0.6em] outline-none focus:border-primary"
            />
            {error && <p className="mt-3 text-sm text-danger">{error}</p>}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={submit} loading={busy} disabled={!ready}>
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
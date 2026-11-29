import { Field } from "./Field";

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  autoFocus?: boolean;
}

// A 4-digit PIN box: digits only, hidden as you type.
export function PinField({ label, value, onChange, hint, autoFocus }: Props) {
  return (
    <Field label={label} hint={hint}>
      <input
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={value}
        autoFocus={autoFocus}
        placeholder="••••"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        className="num h-11 w-full rounded-xl border border-border bg-background px-3.5 text-center text-xl tracking-[0.5em] outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary"
      />
    </Field>
  );
}
const withCents = new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

const toNumber = (n: unknown): number => {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
};

// 48250 becomes "48,250.00" (or "48,250" without cents)
export const money = (n: unknown, cents = true): string => (cents ? withCents : whole).format(toNumber(n));

// "KES 48,250"
export const kes = (n: unknown, cents = false): string => `KES ${money(n, cents)}`;

const nairobi = "Africa/Nairobi";

export const greeting = (): string => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: nairobi }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export const firstName = (full?: string | null): string => (full || "").trim().split(/\s+/)[0] || "";

export const shortDate = (iso?: string | Date | null): string =>
  iso ? new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: nairobi }) : "";

export const dateTime = (iso?: string | Date | null): string =>
  iso
    ? new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: nairobi })
    : "";
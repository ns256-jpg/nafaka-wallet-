import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, downloadFile, errorText } from "@/services/api";

const kes = (n: unknown) => "KES " + Number(n || 0).toLocaleString("en-KE");
const when = (d: unknown) =>
  d ? new Date(String(d)).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const qs = (p: Record<string, string | number | undefined>) => {
  const s = Object.entries(p).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
  return s ? `?${s}` : "";
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function useLoad(path: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    apiFetch(path)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(errorText(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [path, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Load({ s, children }: { s: { data: any; error: string; loading: boolean }; children: (d: any) => ReactNode }) {
  if (s.error) return <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{s.error}</p>;
  if (!s.data) return <Skeleton className="h-40 w-full" />;
  return <>{children(s.data)}</>;
}

const Msg = ({ text }: { text: string }) =>
  text ? <p className="rounded-lg border bg-background/40 p-2.5 text-sm">{text}</p> : null;

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <Card className="p-4">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="mt-1 text-xl font-semibold tracking-tight">{value}</p>
    {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
  </Card>
);

const Pill = ({ text, bad }: { text: string; bad?: boolean }) => (
  <span className={`rounded-full border px-2 py-0.5 text-xs ${bad ? "border-destructive/40 text-destructive" : "text-muted-foreground"}`}>{text}</span>
);

function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b last:border-0">
              {r.map((c, j) => (
                <td key={j} className="px-3 py-2 align-top">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Overview ───
function Overview() {
  const s = useLoad("/admin/stats");
  return (
    <Load s={s}>
      {(d) => (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Stat label="Revenue today" value={kes(d.revenue.today)} hint="Fees on successful transactions" />
            <Stat label="Revenue this month" value={kes(d.revenue.thisMonth)} />
            <Stat label="Revenue all time" value={kes(d.revenue.allTime)} />
            <Stat label="Volume today" value={kes(d.volume.today.amount)} hint={`${d.volume.today.movements} movements`} />
            <Stat label="Volume this month" value={kes(d.volume.thisMonth.amount)} hint={`${d.volume.thisMonth.movements} movements`} />
            <Stat label="Volume all time" value={kes(d.volume.allTime.amount)} hint="Each movement counted once" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Users" value={String(d.users.total)} hint={`${d.users.active} active, ${d.users.frozen} frozen`} />
            <Stat label="Open flags" value={String(d.flags.open)} hint={`Threshold ${kes(d.flags.threshold)}`} />
            <Stat label="Open support" value={String(d.attention.openSupportRequests)} />
            <Stat label="Pending M-Pesa" value={String(d.attention.stuckPayments)} />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="In wallets" value={kes(d.money.walletBalances)} />
            <Stat label="In vaults" value={kes(d.money.vaultBalances)} />
            <Stat label="In group pots" value={kes(d.money.rotationPots)} />
            <Stat label="In loan funds" value={kes(d.money.loanFunds)} />
          </div>
          <Card className="p-4">
            <h3 className="mb-2 text-sm font-medium">Latest transactions</h3>
            <Table
              head={["When", "Who", "Type", "Amount", "Fee", "Status"]}
              empty="No transactions yet."
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              rows={d.recentTransactions.map((t: any) => [when(t.createdAt), `@${t.user}`, t.type.replace(/_/g, " "), kes(t.amount), kes(t.fee), <Pill key={t.id} text={t.status} bad={t.status === "FAILED"} />])}
            />
          </Card>
        </div>
      )}
    </Load>
  );
}

// ─── Users ───
function UserDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const s = useLoad(`/admin/users/${id}`);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body: Record<string, unknown>) => {
    setBusy(true);
    setMsg("");
    try {
      const r = await apiFetch(path, { method: "POST", body });
      setMsg(r.message || "Done.");
      s.reload();
      onChanged();
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">User details</h3>
        <Button variant="secondary" size="sm" onClick={onClose}>Close</Button>
      </div>
      <Load s={s}>
        {(d) => (
          <>
            <div className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <p><span className="text-muted-foreground">Name: </span>{d.user.fullName} (@{d.user.username})</p>
              <p><span className="text-muted-foreground">Status: </span>{d.user.accountStatus}{d.user.frozenByAdmin ? " (by admin)" : d.user.accountStatus === "FROZEN" ? " (by owner)" : ""}</p>
              <p><span className="text-muted-foreground">Email: </span>{d.user.email}</p>
              <p><span className="text-muted-foreground">Phone: </span>{d.user.phone} {d.user.phoneVerifiedAt ? "(verified)" : "(not verified)"}</p>
              <p><span className="text-muted-foreground">Wallet: </span>{kes(d.user.balance)} · Vault {kes(d.user.vaultBalance)}</p>
              <p><span className="text-muted-foreground">Sessions: </span>{d.activeSessions} · Open support {d.openSupport}</p>
            </div>
            <p className="text-xs text-muted-foreground">Viewing this page was written to the audit log.</p>
            <Msg text={msg} />
            {d.user.accountStatus === "ACTIVE" && d.user.role === "USER" && (
              <div className="flex gap-2">
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for freezing" />
                <Button disabled={busy} onClick={() => run(`/admin/users/${id}/freeze`, { reason })}>Freeze</Button>
              </div>
            )}
            {d.user.accountStatus === "FROZEN" && (
              <Button disabled={busy} onClick={() => run(`/admin/users/${id}/unfreeze`, {})}>Unfreeze</Button>
            )}
            <h4 className="pt-2 text-sm font-medium">Recent transactions</h4>
            <Table
              head={["When", "Type", "Amount", "Reference", "Status"]}
              empty="No transactions."
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              rows={d.transactions.map((t: any) => [when(t.createdAt), t.type.replace(/_/g, " "), kes(t.amount), <span key={t.id} className="font-mono text-xs">{t.referenceCode}</span>, t.status])}
            />
          </>
        )}
      </Load>
    </Card>
  );
}

function Users() {
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const s = useLoad(`/admin/users${qs({ q: applied, status, limit: 25 })}`);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && setApplied(q)} placeholder="Search name, username, email or phone" />
        <Button onClick={() => setApplied(q)}>Search</Button>
        {["", "ACTIVE", "FROZEN"].map((x) => (
          <Button key={x || "all"} variant={status === x ? "default" : "secondary"} onClick={() => setStatus(x)}>{x || "All"}</Button>
        ))}
      </div>
      {open && <UserDetail id={open} onClose={() => setOpen(null)} onChanged={s.reload} />}
      <Card className="p-2">
        <Load s={s}>
          {(d) => (
            <Table
              head={["User", "Email", "Phone", "Status", "Balance", ""]}
              empty="No users found."
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              rows={d.users.map((u: any) => [`${u.fullName} (@${u.username})`, u.email, u.phone, <Pill key={u.id} text={u.accountStatus} bad={u.accountStatus !== "ACTIVE"} />, kes(u.balance), <Button key={u.id + "b"} size="sm" variant="secondary" onClick={() => setOpen(u.id)}>Open</Button>])}
            />
          )}
        </Load>
      </Card>
    </div>
  );
}

// ─── Flagged ───
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function FlagRow({ f, onDone }: { f: any; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setMsg("");
    try {
      await apiFetch(`/admin/flagged/${f.id}/review`, { method: "POST", body: { note } });
      onDone();
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const t = f.transaction;
  return (
    <Card className="space-y-2 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{kes(t.amount)} · {t.type.replace(/_/g, " ")} · @{t.user.username}</p>
        <Pill text={t.status} />
      </div>
      <p className="text-muted-foreground">{f.reason}</p>
      <p className="font-mono text-xs text-muted-foreground">{t.referenceCode} · {when(f.createdAt)}</p>
      {f.reviewed ? (
        <p>Reviewed by @{f.reviewedBy}: {f.reviewNote}</p>
      ) : (
        <>
          <Msg text={msg} />
          <div className="flex gap-2">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Review note (required)" />
            <Button disabled={busy || note.trim().length < 3} onClick={save}>Mark reviewed</Button>
          </div>
        </>
      )}
    </Card>
  );
}

function Flagged() {
  const [reviewed, setReviewed] = useState(false);
  const s = useLoad(`/admin/flagged${reviewed ? "?reviewed=true" : ""}`);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Button variant={!reviewed ? "default" : "secondary"} onClick={() => setReviewed(false)}>Open</Button>
        <Button variant={reviewed ? "default" : "secondary"} onClick={() => setReviewed(true)}>Reviewed</Button>
      </div>
      <Load s={s}>
        {(d) =>
          d.flagged.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nothing here.</p>
          ) : (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            d.flagged.map((f: any) => <FlagRow key={f.id} f={f} onDone={s.reload} />)
          )
        }
      </Load>
    </div>
  );
}

// ─── Support ───
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SupportRow({ r, onDone }: { r: any; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body: Record<string, unknown>) => {
    setBusy(true);
    setMsg("");
    try {
      await apiFetch(path, { method: "POST", body });
      onDone();
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const open = r.status === "OPEN" || r.status === "IN_PROGRESS";
  return (
    <Card className="space-y-2 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{r.type.replace(/_/g, " ")} · {r.user.fullName} (@{r.user.username})</p>
        <Pill text={r.status.replace(/_/g, " ")} />
      </div>
      <p>{r.message}</p>
      {r.newPhone && <p className="text-muted-foreground">Asked to change the number to {r.newPhone}</p>}
      <p className="text-xs text-muted-foreground">{when(r.createdAt)}</p>
      {r.resolutionNote && <p>Reply: {r.resolutionNote}</p>}
      {open && (
        <>
          <Msg text={msg} />
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the person" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(`/admin/support/${r.id}/respond`, { status: "IN_PROGRESS", note })}>In progress</Button>
            <Button size="sm" disabled={busy || note.trim().length < 3} onClick={() => run(`/admin/support/${r.id}/respond`, { status: "RESOLVED", note })}>Resolve</Button>
            <Button size="sm" variant="secondary" disabled={busy || note.trim().length < 3} onClick={() => run(`/admin/support/${r.id}/respond`, { status: "REJECTED", note })}>Reject</Button>
            {r.type === "PHONE_CHANGE" && (
              <Button size="sm" disabled={busy} onClick={() => run(`/admin/support/${r.id}/apply-phone`, { note })}>Apply new number</Button>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

function Support() {
  const [closed, setClosed] = useState(false);
  const s = useLoad(`/admin/support${closed ? "?status=RESOLVED" : ""}`);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Button variant={!closed ? "default" : "secondary"} onClick={() => setClosed(false)}>Open</Button>
        <Button variant={closed ? "default" : "secondary"} onClick={() => setClosed(true)}>Resolved</Button>
      </div>
      <Load s={s}>
        {(d) =>
          d.requests.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No requests.</p>
          ) : (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            d.requests.map((r: any) => <SupportRow key={r.id} r={r} onDone={s.reload} />)
          )
        }
      </Load>
    </div>
  );
}

// ─── Groups and loans ───
function GroupsLoans() {
  const g = useLoad("/admin/groups");
  const l = useLoad("/admin/loans");
  return (
    <div className="space-y-5">
      <Card className="p-4">
        <h3 className="mb-2 text-sm font-medium">Groups</h3>
        <Load s={g}>
          {(d) => (
            <Table
              head={["Group", "Admin", "Members", "Contribution", "Pot", "Loan fund", "Status"]}
              empty="No groups."
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              rows={d.groups.map((x: any) => [x.name, `@${x.admin.username}`, x.members, `${kes(x.contributionAmount)} ${x.frequency.toLowerCase()}`, kes(x.poolBalance), `${kes(x.loanFundBalance)} (${x.loanFundPercent}%)`, <Pill key={x.id} text={x.status} />])}
            />
          )}
        </Load>
      </Card>
      <Card className="p-4">
        <h3 className="mb-2 text-sm font-medium">Loans</h3>
        <Load s={l}>
          {(d) => (
            <Table
              head={["Group", "Borrower", "Amount", "Repayable", "Repaid", "Status"]}
              empty="No loans."
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              rows={d.loans.map((x: any) => [x.group, `@${x.borrower.username}`, kes(x.amount), kes(x.totalRepayable), kes(x.amountRepaid), <Pill key={x.id} text={x.status} />])}
            />
          )}
        </Load>
      </Card>
    </div>
  );
}

// ─── Audit log ───
function Audit() {
  const [a, setA] = useState("");
  const [applied, setApplied] = useState("");
  const s = useLoad(`/admin/audit${qs({ action: applied, limit: 50 })}`);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input className="max-w-xs" value={a} onChange={(e) => setA(e.target.value.toUpperCase())} placeholder="Filter by action, e.g. ADMIN_FREEZE" />
        <Button onClick={() => setApplied(a)}>Filter</Button>
      </div>
      <Card className="p-2">
        <Load s={s}>
          {(d) => (
            <Table
              head={["When", "Action", "By", "About", "Details"]}
              empty="No entries."
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              rows={d.entries.map((e: any) => [when(e.createdAt), e.action, e.actor, e.target ? `@${e.target}` : "", <span key={e.id} className="text-xs text-muted-foreground">{e.details ? JSON.stringify(e.details).slice(0, 90) : ""}</span>])}
            />
          )}
        </Load>
      </Card>
    </div>
  );
}

// ─── Settings and exports ───
function SettingsTab() {
  const s = useLoad("/admin/settings");
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");
  const save = async () => {
    setMsg("");
    try {
      const r = await apiFetch("/admin/settings/flag-threshold", { method: "PUT", body: { value: Number(value) } });
      setMsg(r.message);
      s.reload();
    } catch (e) {
      setMsg(errorText(e));
    }
  };
  const exp = async (path: string, name: string) => {
    setMsg("");
    try {
      await downloadFile(path, name);
    } catch (e) {
      setMsg(errorText(e));
    }
  };
  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <h3 className="text-sm font-medium">Flag threshold</h3>
        <Load s={s}>
          {(d) => <p className="text-sm text-muted-foreground">Payments of {kes(d.flagThreshold)} or more are flagged for review. Default {kes(d.defaultFlagThreshold)}.</p>}
        </Load>
        <div className="flex gap-2">
          <Input className="max-w-xs" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} placeholder="New threshold in KES" />
          <Button disabled={!value} onClick={save}>Save</Button>
        </div>
      </Card>
      <Card className="space-y-3 p-4">
        <h3 className="text-sm font-medium">Exports (CSV)</h3>
        <p className="text-xs text-muted-foreground">The users file has no email or phone. Each export is written to the audit log.</p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => exp("/admin/export/transactions.csv", "nafaka-transactions.csv")}>Transactions</Button>
          <Button variant="secondary" onClick={() => exp("/admin/export/users.csv", "nafaka-users.csv")}>Users</Button>
        </div>
      </Card>
      <Msg text={msg} />
    </div>
  );
}

const TABS = ["Overview", "Users", "Flagged", "Support", "Groups & loans", "Audit log", "Settings"] as const;
type Tab = (typeof TABS)[number];

export function AdminPage({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("Overview");
  return (
    <div className="mx-auto min-h-screen max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">NAFAKA admin</h1>
          <p className="text-sm text-muted-foreground">Platform overview and controls</p>
        </div>
        <Button variant="secondary" onClick={onLogout}>Sign out</Button>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Overview" && <Overview />}
      {tab === "Users" && <Users />}
      {tab === "Flagged" && <Flagged />}
      {tab === "Support" && <Support />}
      {tab === "Groups & loans" && <GroupsLoans />}
      {tab === "Audit log" && <Audit />}
      {tab === "Settings" && <SettingsTab />}
    </div>
  );
}
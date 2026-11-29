import { useEffect, useMemo, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  ArrowDownLeft, ArrowUpRight, Search, Download, Printer, FileText, ReceiptText,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { transactionsAPI } from "@/services/api";
import type { User, Transaction } from "@/types";

interface Props {
  user: User;
  navigate: (page: string) => void;
}

const PAGE_SIZE = 20;

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const INCOMING = ["DEPOSIT", "RECEIVE", "RECEIVED", "LOAN_DISBURSEMENT", "PAYOUT", "GROUP_PAYOUT", "REWARD", "VAULT_WITHDRAWAL", "BILL_SPLIT_IN"];
const isIncoming = (t: Transaction) => INCOMING.includes(t.type?.toUpperCase());

const titleCase = (s: string) =>
  s.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const typeLabel = (t: Transaction) => {
  switch (t.type?.toUpperCase()) {
    case "DEPOSIT": return "M-Pesa deposit";
    case "WITHDRAWAL": return "M-Pesa withdrawal";
    case "SEND": return t.counterparty ? `Sent to ${t.counterparty}` : "Money sent";
    case "RECEIVE": return t.counterparty ? `Received from ${t.counterparty}` : "Money received";
    default: return t.description || titleCase(t.type || "Transaction");
  }
};

const statusInfo = (s: string) => {
  switch (s?.toUpperCase()) {
    case "SUCCESS": return { label: "Completed", cls: "bg-chart-3/15 text-chart-3" };
    case "PENDING": return { label: "Pending", cls: "bg-chart-4/15 text-chart-4" };
    case "FAILED": return { label: "Failed", cls: "bg-destructive/15 text-destructive" };
    default: return { label: titleCase(s || "Unknown"), cls: "bg-muted text-muted-foreground" };
  }
};

const dayKey = (d: string) => new Date(d).toDateString();

const dayLabel = (d: string) => {
  const date = new Date(d);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
};

const fullDate = (d: string) =>
  new Date(d).toLocaleString("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const FILTERS = ["All", "Money in", "Money out"] as const;
type Filter = (typeof FILTERS)[number];

const PRINT_CSS = `
  body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:32px}
  h1{font-size:20px;margin:0}
  .muted{color:#666;font-size:12px}
  table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px}
  th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #ddd}
  th{font-size:11px;text-transform:uppercase;color:#666}
  .r{text-align:right}
  .amt{font-size:28px;font-weight:700;margin:12px 0 4px}
  .row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee;font-size:13px}
`;

const openPrint = (title: string, body: string) => {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<html><head><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${body}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
};

export function TransactionsPage({ user, navigate }: Props) {
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  const [exporting, setExporting] = useState(false);

  const [selected, setSelected] = useState<Transaction | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async (p: number) => {
    try {
      const d = await transactionsAPI.getAll(p, PAGE_SIZE);
      const list: Transaction[] = Array.isArray(d?.transactions) ? d.transactions : [];
      setTxs((prev) => (p === 1 ? list : [...prev, ...list]));
      setPage(p);
      setPages(d?.pagination?.pages || 1);
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load transactions");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => { load(1); }, [load]);

  const loadMore = () => {
    setLoadingMore(true);
    load(page + 1);
  };

  const open = async (t: Transaction) => {
    setSelected(t);
    setDetail(null);
    setDetailLoading(true);
    try {
      setDetail(await transactionsAPI.getOne(t.id));
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return txs.filter((t) => {
      if (filter === "Money in" && !isIncoming(t)) return false;
      if (filter === "Money out" && isIncoming(t)) return false;
      if (!q) return true;
      return [typeLabel(t), t.description, t.counterparty, t.mpesaRef, t.type]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [txs, filter, query]);

  const groups = useMemo(() => {
    const map = new Map<string, { label: string; items: Transaction[] }>();
    filtered.forEach((t) => {
      const k = dayKey(t.createdAt);
      if (!map.has(k)) map.set(k, { label: dayLabel(t.createdAt), items: [] });
      map.get(k)!.items.push(t);
    });
    return Array.from(map.values());
  }, [filtered]);

  const fetchAll = async (): Promise<Transaction[]> => {
    const d = await transactionsAPI.getAll(1, 1000);
    return Array.isArray(d?.transactions) ? d.transactions : [];
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = await fetchAll();
      const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        ["Date", "Type", "Details", "Direction", "Amount (KES)", "Fee (KES)", "Status", "Reference"],
        ...all.map((t) => [
          new Date(t.createdAt).toISOString(),
          typeLabel(t),
          t.description,
          isIncoming(t) ? "In" : "Out",
          Number(t.amount),
          Number(t.fee),
          statusInfo(t.status).label,
          t.mpesaRef || t.id,
        ]),
      ];
      const csv = rows.map((r) => r.map(cell).join(",")).join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `nafaka-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message || "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const exportPdf = async () => {
    setExporting(true);
    try {
      const all = await fetchAll();
      const body = `
        <h1>NAFAKA Transaction Statement</h1>
        <p class="muted">${esc(user.fullName)} (@${esc(user.username)}) · Generated ${esc(fullDate(new Date().toISOString()))}</p>
        <table>
          <thead><tr><th>Date</th><th>Details</th><th>Status</th><th class="r">Fee</th><th class="r">Amount</th></tr></thead>
          <tbody>
            ${all.map((t) => `
              <tr>
                <td>${esc(fullDate(t.createdAt))}</td>
                <td>${esc(typeLabel(t))}</td>
                <td>${esc(statusInfo(t.status).label)}</td>
                <td class="r">${esc(kes(t.fee))}</td>
                <td class="r">${isIncoming(t) ? "+" : "-"}${esc(kes(t.amount))}</td>
              </tr>`).join("")}
          </tbody>
        </table>`;
      openPrint("NAFAKA statement", body);
    } catch (e: any) {
      setError(e.message || "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const printReceipt = (t: Transaction) => {
    const r = detail?.receipt;
    const body = `
      <h1>NAFAKA</h1>
      <p class="muted">Transaction receipt</p>
      <div class="amt">${esc(kes(t.amount))}</div>
      <p class="muted">${esc(typeLabel(t))} · ${esc(statusInfo(t.status).label)}</p>
      <div class="row"><span>Date</span><span>${esc(fullDate(t.createdAt))}</span></div>
      ${t.counterparty ? `<div class="row"><span>${isIncoming(t) ? "From" : "To"}</span><span>${esc(t.counterparty)}</span></div>` : ""}
      <div class="row"><span>Fee</span><span>${esc(kes(t.fee))}</span></div>
      <div class="row"><span>Total</span><span>${esc(kes(Number(t.amount) + Number(t.fee)))}</span></div>
      <div class="row"><span>Account</span><span>${esc(r?.accountName || user.fullName)} (@${esc(user.username)})</span></div>
      ${t.mpesaRef ? `<div class="row"><span>M-Pesa reference</span><span>${esc(t.mpesaRef)}</span></div>` : ""}
      <div class="row"><span>Transaction ID</span><span>${esc(t.id)}</span></div>`;
    openPrint(`Receipt ${t.id}`, body);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pb-20 lg:pb-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
          <p className="text-sm text-muted-foreground">Everything that has moved in or out of your wallet.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" className="gap-1.5" onClick={exportCsv} disabled={exporting || txs.length === 0}>
            <Download size={14} />CSV
          </Button>
          <Button variant="secondary" size="sm" className="gap-1.5" onClick={exportPdf} disabled={exporting || txs.length === 0}>
            <FileText size={14} />PDF
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, note or reference"
            className="pl-9"
          />
        </div>
        <div className="flex w-fit gap-1 rounded-xl border bg-card p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : groups.length === 0 ? (
        <Card className="grid place-items-center p-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary"><ReceiptText size={26} /></span>
          <h2 className="mt-4 text-lg font-medium">{txs.length === 0 ? "No transactions yet" : "Nothing matches"}</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {txs.length === 0
              ? "Your deposits, transfers and withdrawals will appear here."
              : "Try a different search or filter."}
          </p>
          {txs.length === 0 && (
            <Button className="mt-5" onClick={() => navigate("Wallet")}>Go to wallet</Button>
          )}
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <div key={g.label}>
              <p className="mb-2 px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.label}</p>
              <Card className="divide-y divide-border overflow-hidden p-0">
                {g.items.map((t) => {
                  const incoming = isIncoming(t);
                  const st = statusInfo(t.status);
                  return (
                    <button
                      key={t.id}
                      onClick={() => open(t)}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-accent/50"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                        {incoming ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{typeLabel(t)}</span>
                        <span className="block text-xs text-muted-foreground">
                          {new Date(t.createdAt).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}
                          {t.status?.toUpperCase() !== "SUCCESS" && (
                            <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${st.cls}`}>{st.label}</span>
                          )}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className={`block text-sm font-semibold ${incoming ? "text-chart-3" : ""}`}>
                          {incoming ? "+" : "-"}{kes(t.amount)}
                        </span>
                        {Number(t.fee) > 0 && (
                          <span className="block text-[11px] text-muted-foreground">Fee {kes(t.fee)}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </Card>
            </div>
          ))}

          {page < pages && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? "Loading..." : "Load more"}
              </Button>
            </div>
          )}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }}>
        <DialogContent>
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="sr-only">Transaction receipt</DialogTitle>
                <DialogDescription className="sr-only">Details of this transaction</DialogDescription>
              </DialogHeader>

              <div className="flex flex-col items-center text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
                  {isIncoming(selected) ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
                </span>
                <p className="mt-3 text-sm text-muted-foreground">{typeLabel(selected)}</p>
                <p className={`mt-1 text-3xl font-semibold tracking-tight ${isIncoming(selected) ? "text-chart-3" : ""}`}>
                  {isIncoming(selected) ? "+" : "-"}{kes(selected.amount)}
                </p>
                <span className={`mt-2 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusInfo(selected.status).cls}`}>
                  {statusInfo(selected.status).label}
                </span>
              </div>

              <div className="space-y-2.5 rounded-xl border bg-background/40 p-4 text-sm">
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">Date</span><span className="text-right">{fullDate(selected.createdAt)}</span></div>
                {selected.counterparty && (
                  <div className="flex justify-between gap-4"><span className="text-muted-foreground">{isIncoming(selected) ? "From" : "To"}</span><span>{selected.counterparty}</span></div>
                )}
                {selected.description && (
                  <div className="flex justify-between gap-4"><span className="text-muted-foreground">Note</span><span className="text-right">{selected.description}</span></div>
                )}
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">Fee</span><span>{kes(selected.fee)}</span></div>
                <div className="flex justify-between gap-4 border-t pt-2.5 font-medium">
                  <span>Total</span><span>{kes(Number(selected.amount) + Number(selected.fee))}</span>
                </div>
                {selected.mpesaRef && (
                  <div className="flex justify-between gap-4"><span className="text-muted-foreground">M-Pesa ref</span><span className="font-mono text-xs">{selected.mpesaRef}</span></div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Transaction ID</span>
                  <span className="font-mono text-xs">{selected.id.slice(0, 8).toUpperCase()}</span>
                </div>
              </div>

              <Button className="h-11 w-full gap-2" onClick={() => printReceipt(selected)} disabled={detailLoading}>
                <Printer size={16} />Print or save as PDF
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
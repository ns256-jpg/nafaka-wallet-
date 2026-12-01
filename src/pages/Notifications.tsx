import { useEffect, useMemo, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Bell, ArrowLeftRight, Users, HandCoins, Receipt, CheckCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { notificationsAPI, apiFetch, splitsAPI } from "@/services/api";
import type { User, Notification } from "@/types";

interface Props {
  user: User;
  navigate: (page: string) => void;
  openGroup: (id: string) => void;
  refreshUnread: () => void;
}

const FILTERS = ["All", "Unread"] as const;
type Filter = (typeof FILTERS)[number];

const cleanMessage = (m: string) =>
  (m || "").replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "").trim();

const iconFor = (type?: string) => {
  switch (type?.toUpperCase()) {
    case "TRANSACTION": return ArrowLeftRight;
    case "GROUP": return Users;
    case "REQUEST": return HandCoins;
    case "BILL_SPLIT": return Receipt;
    default: return Bell;
  }
};

const dayLabel = (d: string) => {
  const date = new Date(d);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
};

const timeOf = (d: string) =>
  new Date(d).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });

export function NotificationsPage({ navigate, openGroup, refreshUnread }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [marking, setMarking] = useState(false);
  const [settling, setSettling] = useState<string | null>(null);
  const [settleError, setSettleError] = useState("");
  const [settledIds, setSettledIds] = useState<Set<string>>(() => new Set());

  const load = useCallback(async () => {
    try {
      const d = await notificationsAPI.getAll();
      setItems(Array.isArray(d?.notifications) ? d.notifications : []);
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const unread = items.filter((n) => !n.isRead).length;

  const markAll = async () => {
    setMarking(true);
    try {
      await notificationsAPI.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      refreshUnread();
    } catch (e: any) {
      setError(e.message || "Could not update notifications");
    } finally {
      setMarking(false);
    }
  };

  const go = (n: Notification) => {
    const link = n.link || "";
    const type = n.type?.toUpperCase();
    const group = link.match(/^\/groups\/([^/]+)$/);

    if (type === "REQUEST") navigate("Wallet");
    else if (group) openGroup(group[1]);
    else if (link.startsWith("/groups")) navigate("Groups");
    else if (link.startsWith("/transactions")) navigate("Transactions");
    else if (link.startsWith("/splits")) navigate("Splits");
    else if (link.startsWith("/loans")) navigate("Loans");
    else if (link.startsWith("/vault")) navigate("Vault");
    else if (link.startsWith("/wallet")) navigate("Wallet");
  };

  const settleFromNotification = async (n: Notification) => {
    const actionable = n as Notification & { entityType?: string; entityId?: string | null };
    if (actionable.entityType !== "BILL_SPLIT" || !actionable.entityId || !n.message.toLowerCase().includes("added you to a shared expense")) return;
    setSettleError("");
    setSettling(n.id);
    try {
      await splitsAPI.pay(actionable.entityId);
      setItems((prev) => prev.map((x) => x.id === n.id
        ? { ...x, isRead: true, message: `You settled your share for this shared expense.`, entityId: null }
        : x));
      refreshUnread();
    } catch (e: any) {
      setSettleError(e.message || "Could not settle this shared expense");
    } finally {
      setSettling(null);
    }
  };

  const open = async (n: Notification) => {
    if (!n.isRead) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      apiFetch(`/notifications/${n.id}/read`, { method: "PATCH" })
        .then(() => refreshUnread())
        .catch(() => {});
    }
    go(n);
  };

  const shown = useMemo(
    () => (filter === "Unread" ? items.filter((n) => !n.isRead) : items),
    [items, filter]
  );

  const groups = useMemo(() => {
    const map = new Map<string, { label: string; items: Notification[] }>();
    shown.forEach((n) => {
      const k = new Date(n.createdAt).toDateString();
      if (!map.has(k)) map.set(k, { label: dayLabel(n.createdAt), items: [] });
      map.get(k)!.items.push(n);
    });
    return Array.from(map.values());
  }, [shown]);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pb-20 lg:pb-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            {unread > 0 ? `${unread} unread` : "You're up to date"}
          </p>
        </div>
        <Button variant="secondary" size="sm" className="gap-1.5" onClick={markAll} disabled={marking || unread === 0}>
          <CheckCheck size={14} />Mark all as read
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <div className="flex w-fit gap-1 rounded-xl border bg-card p-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : groups.length === 0 ? (
        <Card className="grid place-items-center p-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary"><Bell size={26} /></span>
          <h2 className="mt-4 text-lg font-medium">{filter === "Unread" ? "Nothing unread" : "No notifications yet"}</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {filter === "Unread"
              ? "New activity on your wallet and groups will show up here."
              : "Payments, group invites and requests will appear here as they happen."}
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <div key={g.label}>
              <p className="mb-2 px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.label}</p>
              <Card className="divide-y divide-border overflow-hidden p-0">
                {g.items.map((n) => {
                  const Icon = iconFor(n.type);
                  return (
                    <div key={n.id} className="flex items-start gap-3 px-4 py-3.5 transition hover:bg-accent/30">
                      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <button onClick={() => open(n)} className="block w-full text-left">
                          <span className={`block text-sm leading-snug ${n.isRead ? "text-muted-foreground" : "font-medium"}`}>
                            {cleanMessage(n.message)}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">{timeOf(n.createdAt)}</span>
                        </button>
                        {(n as Notification & { entityType?: string; entityId?: string | null }).entityType === "BILL_SPLIT" &&
                          (n as Notification & { entityId?: string | null }).entityId && !settledIds.has(n.id) && (
                          <Button size="sm" className="mt-2 h-8" disabled={settling === n.id} onClick={() => settleFromNotification(n)}>
                            {settling === n.id ? "Settling…" : "Settle my share"}
                          </Button>
                        )}
                      </div>
                      {!n.isRead && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                    </div>
                  );
                })}
              </Card>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
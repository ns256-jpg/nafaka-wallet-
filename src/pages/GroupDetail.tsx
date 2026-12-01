
import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Crown,
  Users,
  Megaphone,
  HandCoins,
  Receipt,
  Trash2,
  Check,
  X,
  Clock,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { groupsAPI, loansAPI, newKey } from "@/services/api";
import { PinPrompt } from "@/components/shared/PinPrompt";
import type { User } from "@/types";

interface Props {
  user: User;
  groupId: string | null;
  navigate: (page: string) => void;
  refreshBalance: () => void;
}

const kes = (n: unknown) =>
  "KES " +
  Number(n || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const shortDate = (d?: string) =>
  d
    ? new Date(d).toLocaleDateString("en-KE", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not scheduled";

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0 },
};

const TABS = ["Overview", "Members", "Loans", "Notices"] as const;
type Tab = (typeof TABS)[number];

const statusStyle = (s: string) => {
  switch (s?.toUpperCase()) {
    case "ACTIVE":
      return "bg-chart-3/15 text-chart-3";
    case "PENDING":
      return "bg-chart-4/15 text-chart-4";
    case "REPAID":
      return "bg-primary/15 text-primary";
    case "REJECTED":
      return "bg-destructive/15 text-destructive";
    default:
      return "bg-muted text-muted-foreground";
  }
};

export function GroupDetailPage({
  user,
  groupId,
  navigate,
  refreshBalance,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [group, setGroup] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState<Tab>("Overview");
  const [busy, setBusy] = useState<string | null>(null);

  const [notice, setNotice] = useState("");
  const [loanOpen, setLoanOpen] = useState(false);
  const [loanAmount, setLoanAmount] = useState("");
  const [loanReason, setLoanReason] = useState("");
  const [loanMonths, setLoanMonths] = useState("3");
  const [loanError, setLoanError] = useState("");
  const [repayAmount, setRepayAmount] = useState("");

  const [contributionOpen, setContributionOpen] = useState(false);
  const [contributionAmount, setContributionAmount] = useState("");
  const [contributionReceipt, setContributionReceipt] = useState<any>(null);
  const [pinAction, setPinAction] = useState<any>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState("");

  const load = useCallback(async () => {
    if (!groupId) return;

    try {
      const [g, a] = await Promise.allSettled([
        groupsAPI.getOne(groupId),
        groupsAPI.getAnalytics(groupId),
      ]);

      if (g.status === "fulfilled") {
        setGroup(g.value.group);
        setIsAdmin(!!g.value.isAdmin);
        setError("");
      } else {
        setError(
          (g.reason as Error)?.message || "Could not load group"
        );
      }

      if (a.status === "fulfilled") {
        setStats(a.value);
      }
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const run = async (
    key: string,
    fn: () => Promise<unknown>
  ) => {
    setBusy(key);
    setError("");

    try {
      await fn();
      await load();
      refreshBalance();
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  const deleteGroup = async () => {
    if (!groupId || !isAdmin) return;
    const confirmed = window.confirm(
      `Permanently delete "${group?.name}"? Its group setup, members, contributions, payouts, notices and non-outstanding loan records will be removed. Permanent wallet transactions will remain in the ledger. This cannot be undone.`
    );
    if (!confirmed) return;

    setBusy("delete");
    setError("");
    try {
      await groupsAPI.delete(groupId);
      refreshBalance();
      navigate("Groups");
    } catch (e: any) {
      setError(e.message || "Could not delete group");
    } finally {
      setBusy(null);
    }
  };

  const postNotice = () => {
    if (!notice.trim() || !groupId) return;

    run("notice", async () => {
      await groupsAPI.postNotice(groupId, notice.trim());
      setNotice("");
    });
  };

  const requestLoan = async () => {
    setLoanError("");

    if (!groupId) return;

    if (!Number(loanAmount) || Number(loanAmount) < 1) {
      setLoanError("Enter an amount of at least KES 1.");
      return;
    }

    setBusy("loan");

    try {
      await loansAPI.request(
        groupId,
        Number(loanAmount),
        loanReason.trim() || undefined,
        Number(loanMonths) || 3
      );

      setLoanOpen(false);
      setLoanAmount("");
      setLoanReason("");
      setLoanMonths("3");

      await load();
    } catch (e: any) {
      setLoanError(e.message || "Could not request loan");
    } finally {
      setBusy(null);
    }
  };

  const confirmPinAction = async (pin: string) => {
    if (!pinAction || !groupId) return;
    setPinBusy(true);
    setPinError("");

    try {
      if (pinAction.kind === "contribution") {
        const receipt = await groupsAPI.contribute(groupId, Number(contributionAmount), pin, newKey());
        setContributionReceipt(receipt);
        setTab("Overview");
        setContributionOpen(false);
        setContributionAmount("");
      } else if (pinAction.kind === "approve") {
        await loansAPI.approve(pinAction.loan.id, pin, newKey());
      } else if (pinAction.kind === "repay") {
        await loansAPI.repay(pinAction.loan.id, Number(pinAction.amount), pin, newKey());
      } else if (pinAction.kind === "payout") {
        await groupsAPI.approvePayout(groupId, pinAction.payout.id, pin, newKey());
      }

      setPinAction(null);
      await load();
      refreshBalance();
    } catch (e: any) {
      setPinError(e.message || "The payment could not be confirmed.");
    } finally {
      setPinBusy(false);
    }
  };

  const startContribution = () => {
    const amount = Number(contributionAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      setError("Enter a contribution of at least KES 1.");
      return;
    }
    setError("");
    setPinError("");
    setPinAction({ kind: "contribution" });
  };

  if (!groupId) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-muted-foreground">
          No group selected.
        </p>
        <Button
          className="mt-4"
          onClick={() => navigate("Groups")}
        >
          Go to Groups
        </Button>
      </Card>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!group) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-destructive">
          {error || "Group not found."}
        </p>
        <Button
          className="mt-4"
          onClick={() => navigate("Groups")}
        >
          Back to Groups
        </Button>
      </Card>
    );
  }

  const members = (group.members || []).filter((m: any) =>
    ["ACTIVE", "INVITED"].includes(m.status)
  );

  const activeMembers = members.filter(
    (m: any) => m.status === "ACTIVE"
  );

  const loans: any[] = group.loans || [];
  const notices: any[] = group.notices || [];
  const contributions: any[] = group.contributions || [];

  const rotation = stats?.rotation;
  const nextRecipient = rotation?.nextRecipient;

  const nextRecipientName =
    typeof nextRecipient === "string"
      ? nextRecipient
      : nextRecipient?.user?.username ||
        nextRecipient?.username ||
        nextRecipient?.user?.fullName ||
        nextRecipient?.fullName ||
        null;

  const cycleDone = Number(rotation?.received ?? 0);
  const cycleTotal = Number(
    rotation?.total ?? activeMembers.length
  );

  const cyclePct = cycleTotal
    ? Math.round((cycleDone / cycleTotal) * 100)
    : 0;

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-5 pb-20 lg:pb-0"
    >
      <motion.div variants={item}>
        <button
          onClick={() => navigate("Groups")}
          className="mb-3 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={15} />
          Groups
        </button>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/15 text-lg font-semibold text-primary">
              {group.name.charAt(0).toUpperCase()}
            </span>

            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {group.name}
              </h1>

              <p className="text-sm text-muted-foreground">
                {kes(group.contributionAmount)}{" "}
                {group.frequency?.toLowerCase()} ·{" "}
                {Number(group.interestRate || 0)}% loan interest
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-full bg-chart-4/15 px-3 py-1 text-xs font-medium text-chart-4">
                <Crown size={13} />
                Admin
              </span>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={deleteGroup}
                disabled={busy === "delete"}
              >
                <Trash2 size={14} className="mr-1" />
                {busy === "delete" ? "Deleting…" : "Delete group"}
              </Button>
            </div>
          )}
        </div>
      </motion.div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <motion.div variants={item}>
        <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-primary/25 via-card to-card p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />

          <p className="text-sm text-muted-foreground">
            Pool balance
          </p>

          <p className="mt-1 text-4xl font-semibold tracking-tight">
            {kes(group.poolBalance)}
          </p>

          {group.myStatus === "ACTIVE" && group.status === "ACTIVE" && (
            <Button
              className="mt-4"
              onClick={() => {
                setContributionAmount(String(group.contributionAmount || ""));
                setContributionOpen(true);
                setError("");
              }}
            >
              Make contribution
            </Button>
          )}

          <div className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">
                Next contribution
              </p>
              <p className="font-medium">
                {shortDate(group.nextContributionDate)}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Next payout
              </p>
              <p className="font-medium">
                {shortDate(group.nextPayoutDate)}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Active members
              </p>
              <p className="font-medium">
                {activeMembers.length}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Status
              </p>
              <p className="font-medium">
                {group.status === "ACTIVE"
                  ? "Active"
                  : "Waiting for members"}
              </p>
            </div>
          </div>
        </Card>
      </motion.div>

      <motion.div
        variants={item}
        className="flex gap-1 rounded-xl border bg-card p-1"
      >
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === t
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </motion.div>

      {tab === "Overview" && (
        <motion.div
          variants={item}
          className="space-y-4"
        >
          {contributionReceipt && (
            <Card className="border-chart-3/30 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Contribution received</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Your {kes(contributionReceipt.amount)} payment has been recorded in simulation mode.</p>
                </div>
                <span className="rounded-full bg-chart-3/15 px-2.5 py-1 text-xs font-medium text-chart-3">Successful</span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">Rotation payout pool · 80%</p>
                  <p className="mt-1 text-lg font-semibold">{kes(contributionReceipt.poolPart)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">Group loan fund · 20%</p>
                  <p className="mt-1 text-lg font-semibold">{kes(contributionReceipt.loanFundPart)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">Held as your credit</p>
                  <p className="mt-1 text-lg font-semibold">{kes(contributionReceipt.creditAdded)}</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {kes(contributionReceipt.allocated)} was applied to contribution obligations. Previously held credit applied: {kes(contributionReceipt.creditUsed)}. Only applied amounts are split between the two group funds; excess remains your member credit.
              </p>
              <Button className="mt-3" size="sm" variant="outline" onClick={() => setContributionReceipt(null)}>Dismiss receipt</Button>
            </Card>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                Total contributed
              </p>
              <p className="mt-1 text-lg font-semibold">
                {kes(stats?.totalContributed)}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                Rotation pot · 80%
              </p>
              <p className="mt-1 text-lg font-semibold">
                {kes(group.poolBalance)}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                Loan fund · {Number(group.loanFundPercent ?? 20)}%
              </p>
              <p className="mt-1 text-lg font-semibold">
                {kes(group.loanFundBalance)}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                Total paid out
              </p>
              <p className="mt-1 text-lg font-semibold">
                {kes(stats?.totalPaidOut)}
              </p>
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="font-medium">My contribution position</h2>
            {(() => {
              const mine = contributions.filter((entry: any) => entry.userId === user.id || entry.memberUsername === user.username);
              const myMember = members.find((m: any) => m.userId === user.id);
              const applied = mine.reduce((sum: number, entry: any) => sum + Number(entry.amount || 0), 0);
              return (
                <>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Recorded contributions</p><p className="mt-1 text-lg font-semibold">{kes(applied)}</p></div>
                    <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Available credit</p><p className="mt-1 text-lg font-semibold">{kes(myMember?.contributionCredit)}</p></div>
                    <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Outstanding arrears</p><p className="mt-1 text-lg font-semibold">{kes(myMember?.contributionArrears)}</p></div>
                  </div>
                  <div className="mt-3 space-y-2">
                    {mine.length === 0 ? <p className="text-xs text-muted-foreground">Your contribution entries will appear here.</p> : mine.map((entry: any) => (
                      <div key={entry.id} className="flex items-center justify-between gap-3 border-t pt-2 text-sm">
                        <div><p className="font-medium">{shortDate(entry.periodDate)} obligation</p><p className="text-xs text-muted-foreground">Applied: {kes(entry.amount)} · Due: {kes(entry.dueAmount)}</p></div>
                        <span className={`text-xs font-medium ${entry.status === "PAID" ? "text-chart-3" : "text-destructive"}`}>{entry.status}</span>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Contribution allocation</span>
              <span className="font-medium">80% rotation · 20% loans</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Only amounts applied to monthly obligations enter these funds. Any overpayment remains visible as member credit.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="mb-1 font-medium">Rotation</h2>

            <p className="text-sm text-muted-foreground">
              {nextRecipientName
                ? `Next payout goes to ${nextRecipientName}`
                : "Everyone has received a payout this cycle"}
            </p>

            <Progress value={cyclePct} className="mt-3" />

            <p className="mt-2 text-xs text-muted-foreground">
              {cycleDone} of {cycleTotal} members paid out
            </p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-medium">Rotation payouts</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Payout requests are available from the 1st to the 7th and require the correct approver.
                </p>
              </div>
              {isAdmin && (
                <Button
                  size="sm"
                  disabled={!!busy || !nextRecipient}
                  onClick={() => {
                    const raw = window.prompt(`Enter the gross simulated payout amount for ${nextRecipientName || "the next member"} (KES):`);
                    if (raw === null) return;
                    const amount = Number(raw);
                    if (!Number.isFinite(amount) || amount <= 0) {
                      setError("Enter a valid payout amount.");
                      return;
                    }
                    run("payout-request", () => groupsAPI.requestPayout(group.id, amount, newKey()));
                  }}
                >
                  Request payout
                </Button>
              )}
            </div>
            {(group.payouts || []).length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">No payout requests yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-border">
                {(group.payouts || []).slice(0, 8).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium">{p.recipient} · {kes(p.amount)}</p>
                      <p className="text-xs text-muted-foreground">Cycle {p.rotationCycle} · {p.status}</p>
                    </div>
                    {p.status === "PENDING" && ((isAdmin && !p.recipientIsAdmin) || (group.isCoApprover && p.recipientIsAdmin)) && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!!busy}
                        onClick={() => {
                          setPinError("");
                          setPinAction({ kind: "payout", payout: p });
                        }}
                      >
                        Approve
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-medium">
              <Receipt size={16} className="text-primary" />
              Recent contributions
            </h2>

            {contributions.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No contributions collected yet.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {contributions.slice(0, 8).map((c: any) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        {c.member?.user?.username ||
                          c.member?.username ||
                          c.member ||
                          "Former member"}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {shortDate(c.createdAt)}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-medium">
                        {kes(c.amount)}
                      </p>

                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          c.status === "PAID"
                            ? "bg-chart-3/15 text-chart-3"
                            : "bg-destructive/15 text-destructive"
                        }`}
                      >
                        {c.status === "PAID"
                          ? "Paid"
                          : c.status === "MISSED"
                            ? "Missed"
                            : c.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </motion.div>
      )}

      {tab === "Members" && (
        <motion.div variants={item}>
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-medium">
              <Users size={16} className="text-primary" />
              Members ({members.length})
            </h2>

            {members.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No members found.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {members.map((m: any) => {
                  const username =
                    m.user?.username || m.username || "";

                  const fullName =
                    m.user?.fullName ||
                    m.label ||
                    username ||
                    "Member";

                  const initial = fullName
                    .charAt(0)
                    .toUpperCase();

                  return (
                    <div
                      key={m.id}
                      className="flex items-center gap-3 py-3"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                        {initial}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {fullName}
                        </p>

                        {username && (
                          <p className="text-xs text-muted-foreground">
                            @{username}
                          </p>
                        )}

                        <p className="text-xs text-muted-foreground">
                          Contributions: {kes(m.totalPaid)} · Credit: {kes(m.contributionCredit)} · Arrears: {kes(m.contributionArrears)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Payout position{" "}
                          {Number(m.rotationOrder ?? 0) + 1}
                          {m.hasReceivedPayout
                            ? " · Received"
                            : ""}
                          {m.userId === group.adminId
                            ? " · Admin"
                            : ""}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          m.status === "ACTIVE"
                            ? "bg-chart-3/15 text-chart-3"
                            : "bg-chart-4/15 text-chart-4"
                        }`}
                      >
                        {m.status === "ACTIVE"
                          ? "Active"
                          : "Invited"}
                      </span>

                      {isAdmin &&
                        m.status === "ACTIVE" &&
                        m.userId !== group.adminId && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={
                              busy === `rm-${m.userId}` ||
                              m.hasReceivedPayout
                            }
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove @${username || "this member"} from this group?`
                                )
                              ) {
                                run(
                                  `rm-${m.userId}`,
                                  () =>
                                    groupsAPI.removeMember(
                                      group.id,
                                      m.userId
                                    )
                                );
                              }
                            }}
                          >
                            <Trash2 size={14} />
                          </Button>
                        )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </motion.div>
      )}

      {tab === "Loans" && (
        <motion.div
          variants={item}
          className="space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Borrow from the pool at{" "}
              {Number(group.interestRate || 0)}% interest.
              Every loan is visible to all members.
            </p>

            <Button
              className="gap-2"
              onClick={() => {
                setLoanError("");
                setLoanOpen(true);
              }}
            >
              <HandCoins size={16} />
              Request loan
            </Button>
          </div>

          {loans.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              No loans in this group yet.
            </Card>
          ) : (
            loans.map((l: any) => {
              const total = Number(l.totalRepayable || 0);
              const paid = Number(l.amountRepaid || 0);

              const pct = total
                ? Math.min(
                    100,
                    Math.round((paid / total) * 100)
                  )
                : 0;

              return (
                <Card key={l.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">
                        {kes(l.amount)}{" "}
                        <span className="text-sm text-muted-foreground">
                          · @
                          {l.borrower?.username ||
                            l.borrower?.fullName ||
                            "Unknown member"}
                        </span>
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {l.reason || "No reason given"} ·{" "}
                        {shortDate(l.createdAt)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {Number(l.interestRate ?? group.interestRate)}% interest · Repay {kes(l.totalRepayable ?? (Number(l.amount) * (1 + Number(l.interestRate ?? group.interestRate) / 100)))}
                        {l.repaymentMonths ? ` · ${l.repaymentMonths} months` : ""}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusStyle(l.status)}`}
                    >
                      {l.status}
                    </span>
                  </div>

                  {["ACTIVE", "REPAID"].includes(l.status) && (
                    <div className="mt-3">
                      <Progress value={pct} />

                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {kes(paid)} repaid of {kes(total)}
                      </p>
                    </div>
                  )}

                  {(l.repayments || []).length > 0 && (
                    <div className="mt-3 space-y-1 border-t pt-3">
                      <p className="text-xs font-medium text-muted-foreground">Repayment schedule</p>
                      {l.repayments.map((r: any) => (
                        <div key={r.id} className="flex justify-between gap-3 text-xs">
                          <span className="text-muted-foreground">{shortDate(r.dueDate)}</span>
                          <span>{kes(r.amount)}</span>
                          <span className={r.status === "PAID" ? "text-chart-3" : "text-muted-foreground"}>{r.status}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {((isAdmin && l.status === "PENDING") ||
                    (group.isCoApprover && l.status === "APPROVED")) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        className="gap-1"
                        onClick={() => {
                          setPinError("");
                          setPinAction({ kind: "approve", loan: l });
                        }}
                      >
                        <Check size={14} />
                        {group.isCoApprover && l.status === "APPROVED" ? "Final approve" : "Approve"}
                      </Button>

                      {isAdmin && l.status === "PENDING" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="gap-1"
                          disabled={busy === `rj-${l.id}`}
                          onClick={() =>
                            run(
                              `rj-${l.id}`,
                              () => loansAPI.reject(l.id)
                            )
                          }
                        >
                          <X size={14} />
                          Reject
                        </Button>
                      )}
                    </div>
                  )}

                  {l.borrowerId === user.id && l.status === "ACTIVE" && (
                    <div className="mt-4 space-y-2 rounded-xl border bg-background/50 p-3">
                      <p className="text-sm font-medium">Make a repayment</p>
                      <p className="text-xs text-muted-foreground">
                        Enter any amount to pay part of the balance or settle the loan in full. No fixed instalments are required.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <Label htmlFor={`repay-${l.id}`} className="sr-only">Repayment amount (KES)</Label>
                          <Input
                            id={`repay-${l.id}`}
                            type="number"
                            min="1"
                            max={Math.max(total - paid, 0)}
                            step="0.01"
                            value={repayAmount}
                            onChange={(e) => setRepayAmount(e.target.value)}
                            placeholder={`Amount up to ${kes(Math.max(total - paid, 0))}`}
                          />
                        </div>
                        <Button
                          size="sm"
                          disabled={!Number.isFinite(Number(repayAmount)) || Number(repayAmount) <= 0 || Number(repayAmount) > total - paid}
                          onClick={() => {
                            setPinError("");
                            setPinAction({ kind: "repay", loan: l, amount: Number(repayAmount) });
                          }}
                        >
                          Pay entered amount
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setRepayAmount(String(Math.max(total - paid, 0)));
                            setPinError("");
                            setPinAction({ kind: "repay", loan: l, amount: Math.max(total - paid, 0) });
                          }}
                        >
                          Pay full balance
                        </Button>
                      </div>
                    </div>
                  )}

                  {(l.repayments || []).length > 0 && (
                    <div className="mt-3 border-t pt-3">
                      <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                        Repayment schedule
                      </p>

                      <div className="space-y-1">
                        {l.repayments.map((r: any) => (
                          <div
                            key={r.id}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock size={12} />
                              {shortDate(r.dueDate)}
                            </span>

                            <span>{kes(r.amount)}</span>

                            <span
                              className={
                                r.status === "PAID"
                                  ? "text-chart-3"
                                  : "text-muted-foreground"
                              }
                            >
                              {r.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </motion.div>
      )}

      {tab === "Notices" && (
        <motion.div
          variants={item}
          className="space-y-4"
        >
          {isAdmin && (
            <Card className="p-5">
              <Label
                htmlFor="notice"
                className="mb-2 block"
              >
                Post a notice to all members
              </Label>

              <div className="flex gap-2">
                <Input
                  id="notice"
                  value={notice}
                  onChange={(e) => setNotice(e.target.value)}
                  placeholder="e.g. Meeting on Saturday at 4pm"
                />

                <Button
                  onClick={postNotice}
                  disabled={busy === "notice" || !notice.trim()}
                >
                  Post
                </Button>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-medium">
              <Megaphone size={16} className="text-primary" />
              Notice board
            </h2>

            {notices.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No notices yet.
              </p>
            ) : (
              <div className="space-y-3">
                {notices.map((n: any) => (
                  <div
                    key={n.id}
                    className="rounded-xl border bg-background/40 p-3"
                  >
                    <p className="text-sm">{n.message}</p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {n.postedBy
                        ? `@${n.postedBy}`
                        : "Group administrator"}{" "}
                      · {shortDate(n.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </motion.div>
      )}

      <Dialog open={contributionOpen} onOpenChange={setContributionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Make a group contribution</DialogTitle>
            <DialogDescription>
              Pay any amount from your NAFAKA wallet. Partial payments are accepted and any excess is kept as credit for future contributions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="group-contribution-amount">Amount (KES)</Label>
              <Input
                id="group-contribution-amount"
                type="number"
                min={1}
                step="0.01"
                value={contributionAmount}
                onChange={(e) => setContributionAmount(e.target.value)}
                placeholder="1000"
              />
            </div>
            <Button className="w-full" onClick={startContribution}>
              Continue
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={!!pinAction}
        title={
          pinAction?.kind === "contribution"
            ? "Confirm group contribution"
            : pinAction?.kind === "approve"
              ? "Confirm loan approval"
              : pinAction?.kind === "payout"
                ? "Confirm group payout approval"
                : "Confirm loan repayment"
        }
        rows={
          pinAction?.kind === "contribution"
            ? [{ label: "Group", value: group.name }, { label: "Amount", value: kes(contributionAmount) }]
            : pinAction?.loan
              ? [{ label: "Group", value: group.name }, { label: "Loan", value: kes(pinAction.loan.amount) }, ...(pinAction.kind === "repay" ? [{ label: "Repayment amount", value: kes(pinAction.amount) }] : [])]
              : pinAction?.payout
                ? [{ label: "Group", value: group.name }, { label: "Payout", value: kes(pinAction.payout.amount) }, { label: "Recipient", value: pinAction.payout.recipient }]
                : []
        }
        confirmLabel={
          pinAction?.kind === "contribution"
            ? "Pay contribution"
            : pinAction?.kind === "approve"
              ? "Approve loan"
              : pinAction?.kind === "payout"
                ? "Approve payout"
                : "Confirm repayment"
        }
        busy={pinBusy}
        error={pinError}
        onConfirm={(pin) => void confirmPinAction(pin)}
        onClose={() => {
          if (!pinBusy) {
            setPinAction(null);
            setPinError("");
          }
        }}
      />

      <Dialog open={loanOpen} onOpenChange={setLoanOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a loan</DialogTitle>

            <DialogDescription>
              Your group admin and appointed co-approver review the request. Choose a repayment period; you may repay any amount at any time, including early or in full.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="l-amt">Amount (KES)</Label>

                <Input
                  id="l-amt"
                  type="number"
                  min={1}
                  value={loanAmount}
                  onChange={(e) =>
                    setLoanAmount(e.target.value)
                  }
                  placeholder="500"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="l-mo">
                  Repay over (months)
                </Label>

                <Input
                  id="l-mo"
                  type="number"
                  min={1}
                  value={loanMonths}
                  onChange={(e) =>
                    setLoanMonths(e.target.value)
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="l-re">
                Reason (optional)
              </Label>

              <Input
                id="l-re"
                value={loanReason}
                onChange={(e) =>
                  setLoanReason(e.target.value)
                }
                placeholder="e.g. School fees"
              />
            </div>

            {loanError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">
                {loanError}
              </p>
            )}

            <Button
              className="h-11 w-full"
              onClick={requestLoan}
              disabled={busy === "loan"}
            >
              {busy === "loan" ? "Sending..." : "Send request"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

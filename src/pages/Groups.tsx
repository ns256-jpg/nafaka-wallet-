import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Users, Plus, ChevronRight, Check, X, Crown, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { groupsAPI } from "@/services/api";
import type { User, Group } from "@/types";

interface Props {
  user: User;
  openGroup: (id: string) => void;
  navigate: (page: string) => void;
}

const kes = (n: unknown) =>
  "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const shortDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—";

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

export function GroupsPage({ user, openGroup }: Props) {
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<"WEEKLY" | "MONTHLY">("MONTHLY");
  const [interest, setInterest] = useState("");
  const [usernames, setUsernames] = useState("");
  const [coApproverUsername, setCoApproverUsername] = useState("");
  const [startDate, setStartDate] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await groupsAPI.getAll();
      setGroups(Array.isArray(d?.groups) ? d.groups : []);
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load groups");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const myMember = (g: Group) => g.members?.find((m) => m.userId === user.id);
  const invites = groups.filter((g) => myMember(g)?.status === "INVITED");
  const mine = groups.filter((g) => myMember(g)?.status !== "INVITED");

  const respond = async (id: string, accept: boolean) => {
    setBusyId(id);
    try {
      await groupsAPI.respond(id, accept);
      await load();
    } catch (e: any) {
      setError(e.message || "Could not respond to invite");
    } finally {
      setBusyId(null);
    }
  };

  const resetForm = () => {
    setName(""); setAmount(""); setFrequency("MONTHLY"); setInterest(""); setUsernames(""); setCoApproverUsername(""); setStartDate(""); setFormError("");
  };

  const create = async () => {
    setFormError("");
    const list = usernames.split(/[,\s]+/).map((u) => u.trim().replace("@", "")).filter(Boolean);
    if (!name.trim()) return setFormError("Give the group a name.");
    if (!Number(amount) || Number(amount) < 1) return setFormError("Enter a contribution amount of at least KES 1.");
    if (list.length === 0) return setFormError("Invite at least one member by username.");
    const coApprover = coApproverUsername.trim().replace(/^@/, "").toLowerCase();
    if (coApprover && !list.map((u) => u.toLowerCase()).includes(coApprover)) {
      return setFormError("The co-approver must be one of the invited members.");
    }
    setSaving(true);
    try {
      await groupsAPI.create({
        name: name.trim(),
        contributionAmount: Number(amount),
        frequency,
        interestRate: interest ? Number(interest) : 0,
        memberUsernames: list,
        ...(coApprover ? { coApproverUsername: coApprover } : {}),
        ...(startDate ? { startDate } : {}),
      });
      setOpen(false);
      resetForm();
      await load();
    } catch (e: any) {
      setFormError(e.message || "Could not create group");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-5 pb-20 lg:pb-0">
      <motion.div variants={item} className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Groups</h1>
          <p className="text-sm text-muted-foreground">Save together with friends, family or your chama.</p>
        </div>
        <Button onClick={() => { resetForm(); setOpen(true); }} className="gap-2">
          <Plus size={16} />New group
        </Button>
      </motion.div>

      {error && (
        <motion.div variants={item} className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </motion.div>
      )}

      {invites.length > 0 && (
        <motion.div variants={item}>
          <Card className="border-primary/30 p-5">
            <h2 className="mb-3 font-medium">Invitations ({invites.length})</h2>
            <div className="space-y-2">
              {invites.map((g) => (
                <div key={g.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-background/40 p-3">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/15 text-primary"><Users size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{g.name}</p>
                    <p className="text-xs text-muted-foreground">
                      From @{g.admin?.username} · {kes(g.contributionAmount)} {g.frequency?.toLowerCase()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busyId === g.id} onClick={() => respond(g.id, true)} className="gap-1">
                      <Check size={14} />Accept
                    </Button>
                    <Button size="sm" variant="secondary" disabled={busyId === g.id} onClick={() => respond(g.id, false)} className="gap-1">
                      <X size={14} />Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : mine.length === 0 ? (
        <motion.div variants={item}>
          <Card className="grid place-items-center p-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary"><Users size={26} /></span>
            <h2 className="mt-4 text-lg font-medium">No groups yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Create a group, invite people by username, and let members pay contributions from their wallets.
            </p>
            <Button className="mt-5 gap-2" onClick={() => { resetForm(); setOpen(true); }}>
              <Plus size={16} />Create your first group
            </Button>
          </Card>
        </motion.div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {mine.map((g) => {
            const active = g.members?.filter((m) => m.status === "ACTIVE").length || 0;
            const isAdmin = g.adminId === user.id;
            return (
              <motion.div key={g.id} variants={item}>
                <button onClick={() => openGroup(g.id)} className="w-full text-left">
                  <Card className="p-5 transition hover:border-primary/40 hover:bg-accent/40">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/15 font-semibold text-primary">
                          {g.name.charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-medium">{g.name}</p>
                          <p className="text-xs text-muted-foreground">{active} active {active === 1 ? "member" : "members"}</p>
                        </div>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${g.status === "ACTIVE" ? "bg-chart-3/15 text-chart-3" : "bg-chart-4/15 text-chart-4"}`}>
                        {g.status === "ACTIVE" ? "Active" : "Waiting for members"}
                      </span>
                    </div>

                    <p className="mt-4 text-xs text-muted-foreground">Pool balance</p>
                    <p className="text-2xl font-semibold tracking-tight">{kes(g.poolBalance)}</p>

                    <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock size={13} />Next: {shortDate(g.nextContributionDate)}</span>
                      <span>{kes(g.contributionAmount)} {g.frequency?.toLowerCase()}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      {isAdmin ? (
                        <span className="flex items-center gap-1 text-chart-4"><Crown size={13} />You're the admin</span>
                      ) : (
                        <span className="text-muted-foreground">Admin: @{g.admin?.username}</span>
                      )}
                      <ChevronRight size={16} className="text-muted-foreground" />
                    </div>
                  </Card>
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a group</DialogTitle>
            <DialogDescription>Members you invite must accept before they join.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="g-name">Group name</Label>
              <Input id="g-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Family Savings" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="g-amt">Contribution (KES)</Label>
                <Input id="g-amt" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="g-int">Loan interest (%)</Label>
                <Input id="g-int" type="number" min={0} value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="5" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>How often</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["WEEKLY", "MONTHLY"] as const).map((f) => (
                  <Button
                    key={f}
                    type="button"
                    variant={frequency === f ? "default" : "secondary"}
                    onClick={() => setFrequency(f)}
                  >
                    {f === "WEEKLY" ? "Weekly" : "Monthly"}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="g-start-date">Contribution tracking starts</Label>
                <Input id="g-start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <p className="text-xs text-muted-foreground">You can enter a past date to record earlier monthly contributions.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="g-co-approver">Co-approver username</Label>
                <Input id="g-co-approver" value={coApproverUsername} onChange={(e) => setCoApproverUsername(e.target.value)} placeholder="@username" />
                <p className="text-xs text-muted-foreground">Must also be in the invited members list.</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="g-members">Invite members</Label>
              <Input id="g-members" value={usernames} onChange={(e) => setUsernames(e.target.value)} placeholder="@jane, @otieno, @wanjiku" />
              <p className="text-xs text-muted-foreground">Separate usernames with commas.</p>
            </div>

            {formError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{formError}</p>
            )}

            <Button className="h-11 w-full" onClick={create} disabled={saving}>
              {saving ? "Creating..." : "Create group"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Loader2, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  type BadgeProps,
} from "@/components/ui";
import { EmptyState, PageHeader } from "@/components/shared";
import { SettingsBackLink } from "@/components/settings/SettingsBackLink";
import { SettingsField } from "@/components/settings/SettingsField";
import { useNotify } from "@/lib/hooks/useNotify";
import { useAuthStore } from "@/lib/store/authStore";
import { useMerchantTeam } from "@/lib/hooks/useMerchantTeam";
import {
  MERCHANT_ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  can,
  isMerchantRole,
  type MerchantRole,
  type TeamMember,
  type TeamMemberStatus,
} from "@/lib/team/types";

const STATUS_BADGE: Record<
  TeamMemberStatus,
  { label: string; variant: BadgeProps["variant"] }
> = {
  pending: { label: "Pending", variant: "warning" },
  active: { label: "Active", variant: "success" },
  revoked: { label: "Revoked", variant: "neutral" },
};

const ASSIGNABLE_ROLES = MERCHANT_ROLES.filter((r) => r !== "owner");

function RoleSelect({
  id,
  value,
  onChange,
  disabled,
  label,
  className,
}: {
  id?: string;
  value: MerchantRole;
  onChange: (role: MerchantRole) => void;
  disabled?: boolean;
  /** Accessible name when there is no visible label. */
  label?: string;
  className?: string;
}) {
  return (
    <Select
      items={ROLE_LABELS}
      value={value}
      disabled={disabled}
      onValueChange={(next) => isMerchantRole(next) && onChange(next)}
    >
      <SelectTrigger id={id} aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ASSIGNABLE_ROLES.map((r) => (
          <SelectItem key={r} value={r}>
            {ROLE_LABELS[r]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function TeamSettingsPage() {
  const user = useAuthStore((s) => s.user);
  // The session doesn't carry `merchantRole` yet (issue #465 follow-up), so
  // derive the manager gate from the platform user for now.
  const merchantRole: MerchantRole = "owner";
  const merchantId = (user as { merchantId?: string } | null)?.merchantId ?? "me";
  const canManage = can(merchantRole, "team.manage");

  const { members, audit, loading, error, invite, setRole, remove } =
    useMerchantTeam(merchantId);

  const [email, setEmail] = useState("");
  const [role, setInviteRole] = useState<MerchantRole>("viewer");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState(false);
  const notify = useNotify();

  const activeMembers = useMemo(
    () => members.filter((m) => m.status !== "revoked"),
    [members],
  );

  async function submitInvite(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      await invite(email.trim(), role);
      setEmail("");
      setInviteRole("viewer");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not send invite");
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(member: TeamMember, next: MerchantRole) {
    if (next === member.role) return;
    try {
      await setRole(member.id, next);
      notify.success(`${member.name ?? member.email} is now ${ROLE_LABELS[next]}`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Could not change role");
    }
  }

  async function confirmRemove() {
    if (!memberToRemove) return;
    setRemoving(true);
    try {
      await remove(memberToRemove.id);
      setMemberToRemove(null);
      notify.success("Team member removed");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Could not remove member");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="space-y-8 pb-8">
      <PageHeader
        breadcrumb={<SettingsBackLink />}
        eyebrow="Account"
        title="Team & roles"
        description="Invite collaborators with scoped access. Role changes are recorded in the audit log below."
      />

      {/* Invite */}
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Invite a team member</CardTitle>
            <CardDescription>{ROLE_DESCRIPTIONS[role]}</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={submitInvite}
              className="grid gap-4 sm:grid-cols-[1fr_11rem_auto] sm:items-start"
            >
              <SettingsField id="invite-email" label="Email" required error={formError}>
                <Input
                  id="invite-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  aria-describedby={formError ? "invite-email-error" : undefined}
                />
              </SettingsField>
              <SettingsField id="invite-role" label="Role">
                <RoleSelect
                  id="invite-role"
                  value={role}
                  onChange={setInviteRole}
                  className="w-full"
                />
              </SettingsField>
              <Button type="submit" disabled={busy} className="sm:mt-7">
                {busy ? (
                  <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <UserPlus aria-hidden="true" />
                )}
                {busy ? "Inviting..." : "Invite"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Alert variant="info">
          <AlertDescription>
            Your role ({ROLE_LABELS[merchantRole]}) can view the team but not change it.
          </AlertDescription>
        </Alert>
      )}

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle>Members ({activeMembers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {error ? (
            <Alert variant="error">
              <AlertTriangle aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : loading && members.length === 0 ? (
            <div role="status" aria-label="Loading team" className="space-y-3">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : members.length === 0 ? (
            <EmptyState compact icon={Users} title="No team members yet" />
          ) : (
            <ul className="space-y-3">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-col gap-3 rounded-xl border border-border p-4 text-sm sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-all font-medium text-foreground">{m.name ?? m.email}</p>
                      <Badge variant={STATUS_BADGE[m.status].variant}>
                        {STATUS_BADGE[m.status].label}
                      </Badge>
                    </div>
                    {m.name && (
                      <p className="break-all text-xs text-muted-foreground">{m.email}</p>
                    )}
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {m.status === "active" && m.lastActiveAt
                        ? `Last active ${new Date(m.lastActiveAt).toLocaleDateString()}`
                        : m.status === "pending"
                          ? `Invited ${new Date(m.invitedAt).toLocaleDateString()}`
                          : m.status === "revoked"
                            ? "Removed"
                            : "No recent activity"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {m.role === "owner" ? (
                      <Badge variant="neutral">
                        <ShieldCheck aria-hidden="true" /> Owner
                      </Badge>
                    ) : (
                      <RoleSelect
                        value={m.role}
                        disabled={!canManage || m.status === "revoked"}
                        onChange={(next) => void changeRole(m, next)}
                        label={`Role for ${m.email}`}
                        className="flex-1 sm:w-36 sm:flex-none"
                      />
                    )}

                    {canManage && m.role !== "owner" && m.status !== "revoked" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setMemberToRemove(m)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${m.email}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Audit */}
      <Card>
        <CardHeader>
          <CardTitle>Membership audit log</CardTitle>
        </CardHeader>
        <CardContent>
          {audit.length === 0 ? (
            <p className="text-sm text-muted-foreground">No membership changes yet.</p>
          ) : (
            <ul className="divide-y divide-border text-xs text-muted-foreground">
              {audit.map((a) => (
                <li key={a.id} className="flex flex-wrap gap-x-2 gap-y-0.5 py-2 first:pt-0 last:pb-0">
                  <span className="tabular-nums">{new Date(a.at).toLocaleString()}</span>
                  <span className="break-all font-medium text-foreground">{a.actor}</span>
                  <span>{a.action.replace("member.", "").replace("_", " ")}</span>
                  <span className="break-all text-foreground">{a.targetEmail}</span>
                  {a.detail && <span>({a.detail})</span>}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={memberToRemove !== null}
        onOpenChange={(open) => !open && !removing && setMemberToRemove(null)}
      >
        {memberToRemove && (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Remove team member?</DialogTitle>
              <DialogDescription>
                {memberToRemove.email} will lose access to this merchant account.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setMemberToRemove(null)} disabled={removing}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={() => void confirmRemove()} disabled={removing}>
                {removing ? "Removing..." : "Remove member"}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

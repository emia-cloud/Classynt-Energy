import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, MessageCircle, Shield, UserPlus } from 'lucide-react';
import type { StaffProfile } from '../../types';
import { fetchStaffTeam, manageStaffMember } from '../../lib/dataService';
import { isSupabaseConfigured } from '../../lib/supabase';

interface TeamPanelProps {
  currentStaff: StaffProfile;
  onToast: (message: string) => void;
  onAudit: (action: string, ref: string, details: string) => void;
}

export function TeamPanel({ currentStaff, onToast, onAudit }: TeamPanelProps) {
  const [team, setTeam] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [saving, setSaving] = useState(false);

  const isAdmin = currentStaff.role === 'admin';

  useEffect(() => {
    setLoading(true);
    fetchStaffTeam()
      .then((list) => {
        setTeam(list);
        setError(null);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : 'Deploy the manage-staff Edge Function in Supabase to load the full team list.',
        );
        setTeam([currentStaff]);
      })
      .finally(() => setLoading(false));
  }, [currentStaff]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !fullName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await manageStaffMember({
        action: 'create',
        email: email.trim(),
        fullName: fullName.trim(),
        role,
        password: password.trim() || undefined,
      });
      setTeam(updated);
      onAudit('Added staff account', email.trim().toLowerCase(), `${fullName.trim()} (${role})`);
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('staff');
      onToast(
        isSupabaseConfigured
          ? 'Staff member added! If no password was entered, an invite email was sent.'
          : 'Staff member added in preview workspace.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add staff member.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (member: StaffProfile) => {
    try {
      const updated = await manageStaffMember({
        action: 'update',
        staffId: member.id,
        active: !member.active,
      });
      setTeam(updated);
      onAudit(
        member.active ? 'Deactivated staff' : 'Reactivated staff',
        member.email,
        member.fullName,
      );
      onToast(`${member.fullName} is now ${member.active ? 'inactive' : 'active'}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update staff member.');
    }
  };

  const handleRoleChange = async (member: StaffProfile, nextRole: 'admin' | 'staff') => {
    try {
      const updated = await manageStaffMember({
        action: 'update',
        staffId: member.id,
        role: nextRole,
      });
      setTeam(updated);
      onAudit('Updated staff role', member.email, nextRole);
      onToast(`Updated ${member.fullName} to ${nextRole}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update role.');
    }
  };

  const handleReset = async (member: StaffProfile) => {
    try {
      await manageStaffMember({ action: 'reset_password', email: member.email });
      onToast(`Password reset email sent to ${member.email}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not send password reset email.');
    }
  };

  return (
    <div className="mt-6 space-y-6 animate-fade-rise">
      {error && (
        <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E] dark:border-[#78350F] dark:bg-[#261B07] dark:text-[#FDE68A]">
          {error}
        </div>
      )}

      {/* Add / Invite Staff */}
      {isAdmin ? (
        <form onSubmit={handleAdd} className="rounded-2xl border border-line bg-surface p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-accent" />
            <div>
              <h2 className="font-display text-base font-semibold text-ink">
                Add or Invite Staff Member
              </h2>
              <p className="text-xs text-muted">
                Leave password blank to send a Supabase email invite, or set a temporary password for instant login.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
              className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@classynt.com"
              className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Temp password (8+ chars, optional)"
              minLength={8}
              className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'staff' | 'admin')}
              className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            >
              <option value="staff">Staff (orders, catalog, inbox)</option>
              <option value="admin">Admin (full access + team)</option>
            </select>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-ink px-6 text-xs font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>{saving ? 'Adding...' : 'Add Staff Account'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-line bg-well p-4 text-xs text-muted">
          You are signed in as <strong className="text-ink">Staff</strong>. Only an{' '}
          <strong className="text-ink">Admin</strong> can add, deactivate, or change roles for team
          members.
        </div>
      )}

      {/* Team Directory */}
      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-ink">
            Active &amp; Inactive Staff ({team.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-muted">Loading team...</div>
        ) : (
          <div className="divide-y divide-line">
            {team.map((member) => {
              const isSelf = member.id === currentStaff.id;
              return (
                <div
                  key={member.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{member.fullName}</p>
                      {isSelf && (
                        <span className="rounded-full bg-well px-2 py-0.5 text-[10px] font-medium text-muted">
                          You
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          member.active
                            ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#0B2918] dark:text-[#4ADE80]'
                            : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-[#2A1215] dark:text-[#FCA5A5]'
                        }`}
                      >
                        {member.active ? 'Active' : 'Disabled'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{member.email}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin ? (
                      <>
                        <select
                          value={member.role}
                          onChange={(e) =>
                            void handleRoleChange(member, e.target.value as 'admin' | 'staff')
                          }
                          aria-label={`Role for ${member.fullName}`}
                          className="min-h-[36px] rounded-full border border-line bg-canvas px-3 text-xs text-ink"
                        >
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleReset(member)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-line bg-canvas px-3 text-xs text-ink hover:border-ink cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>Reset pwd</span>
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(member)}
                            className="min-h-[36px] rounded-full border border-line px-3 text-xs font-medium text-ink-secondary hover:border-ink cursor-pointer"
                          >
                            {member.active ? 'Disable' : 'Enable'}
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-muted">
                        <Shield className="h-3.5 w-3.5" /> {member.role}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Automated WhatsApp Order Alerts Guide */}
      <section className="rounded-2xl border border-line bg-surface p-6 space-y-3">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-[#16A34A]" />
          <h2 className="font-display text-base font-semibold text-ink">
            Automatic WhatsApp Order Alerts
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          Your storefront already includes instant <strong className="text-ink">Send order on WhatsApp</strong>{' '}
          buttons on the Bag Drawer and Order Confirmation page. To also receive{' '}
          <strong className="text-ink">automatic server-side WhatsApp messages</strong> the second a
          Flutterwave payment clears, deploy <code className="rounded bg-well px-1.5 py-0.5">verify-flutterwave-payment</code>{' '}
          and <code className="rounded bg-well px-1.5 py-0.5">flutterwave-webhook</code> with either:
        </p>
        <div className="grid gap-3 pt-1 sm:grid-cols-2 text-xs">
          <div className="rounded-xl bg-well p-4 space-y-1">
            <p className="font-semibold text-ink">Option 1: Meta WhatsApp Cloud API (Official)</p>
            <p className="text-muted">Set in Supabase → Edge Function Secrets:</p>
            <ul className="font-mono text-[11px] text-ink-secondary space-y-0.5 pt-1">
              <li>WHATSAPP_CLOUD_TOKEN</li>
              <li>WHATSAPP_PHONE_NUMBER_ID</li>
              <li>ADMIN_WHATSAPP_NUMBER</li>
            </ul>
          </div>
          <div className="rounded-xl bg-well p-4 space-y-1">
            <p className="font-semibold text-ink">Option 2: CallMeBot (Free Personal Alert)</p>
            <p className="text-muted">Set in Supabase → Edge Function Secrets:</p>
            <ul className="font-mono text-[11px] text-ink-secondary space-y-0.5 pt-1">
              <li>CALLMEBOT_PHONE (e.g. +234...)</li>
              <li>CALLMEBOT_API_KEY</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

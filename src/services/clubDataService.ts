import {
  ARCHIVE_YEARS,
  BLOG_POSTS,
  CORE_TEAM_SEED,
  JOURNAL_CLUB_ARCHIVE,
  PUBLISHED_TUTORIALS,
  UPCOMING_EVENTS,
  getBadgeForCount,
  type ArchiveYear,
  type BadgeMeta,
  type BlogPost,
  type ClubEvent,
  type CoreTeamMember,
  type JournalEntry,
  type TutorialItem,
} from '../data/clubData';
import {
  clearPendingPasswordRecovery,
  createEphemeralAuthClient,
  hasPendingPasswordRecovery,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';

export type MemberStatus = 'pending' | 'approved' | 'declined';
export type MemberRole = 'member' | 'core' | 'admin';

export interface MembershipRequest {
  id: string;
  fullName: string;
  email: string;
  whatsappNumber: string;
  department: string;
  yearOfStudy: string;
  trackInterest: string;
  goals: string;
  status: MemberStatus;
  assignedRole?: 'member' | 'core';
  coreTitle?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface ClubMember {
  id: string;
  fullName: string;
  email: string;
  whatsappNumber: string;
  department: string;
  yearOfStudy: string;
  trackInterest: string;
  goals: string;
  status: MemberStatus;
  role: MemberRole;
  coreTitle?: string;
  submittedAt: string;
  approvedAt?: string;
}

export interface ClubSession {
  id: string;
  title: string;
  dateLabel: string;
  location: string;
  qrToken: string;
  active: boolean;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  sessionTitle: string;
  memberId: string;
  memberEmail: string;
  memberName: string;
  memberWhatsapp?: string;
  memberDepartment?: string;
  memberYear?: string;
  memberTrack?: string;
  checkedInAt: string;
}

export interface AttendanceDriveExportResult {
  ok: boolean;
  uploadedToDrive: boolean;
  downloadedLocally: boolean;
  filename: string;
  fileUrl?: string;
  folderUrl: string;
  message: string;
}

export interface CheckInResult {
  ok: boolean;
  message: string;
  sessionTitle?: string;
  newCount?: number;
  badge?: BadgeMeta;
}

export function extractQrToken(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const param = url.searchParams.get('code');
      if (param) return param.trim().toUpperCase();
    }
  } catch {
    // Fall back to regex/raw
  }
  const match = trimmed.match(/code=([A-Za-z0-9_-]+)/i);
  if (match?.[1]) return match[1].trim().toUpperCase();
  return trimmed.toUpperCase();
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function mapProfileRow(row: Record<string, unknown>): ClubMember {
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? ''),
    email: String(row.email ?? ''),
    whatsappNumber: String(row.whatsapp_number ?? ''),
    department: String(row.department ?? ''),
    yearOfStudy: String(row.year_of_study ?? ''),
    trackInterest: String(row.track_interest ?? ''),
    goals: String(row.goals ?? ''),
    status: (row.status as MemberStatus) ?? 'pending',
    role: (row.role as MemberRole) ?? 'member',
    coreTitle: row.core_title ? String(row.core_title) : undefined,
    submittedAt: String(row.submitted_at ?? new Date().toISOString()),
    approvedAt: row.approved_at ? String(row.approved_at) : undefined,
  };
}

function mapRequestRow(row: Record<string, unknown>): MembershipRequest {
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? ''),
    email: String(row.email ?? ''),
    whatsappNumber: String(row.whatsapp_number ?? ''),
    department: String(row.department ?? ''),
    yearOfStudy: String(row.year_of_study ?? ''),
    trackInterest: String(row.track_interest ?? ''),
    goals: String(row.goals ?? ''),
    status: (row.status as MemberStatus) ?? 'pending',
    assignedRole: row.assigned_role ? (String(row.assigned_role) as 'member' | 'core') : undefined,
    coreTitle: row.core_title ? String(row.core_title) : undefined,
    submittedAt: String(row.submitted_at ?? new Date().toISOString()),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
  };
}

function generateSecureTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function getPortalUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}/portal/`;
}

function getPortalSetPasswordUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}/portal/?mode=set-password`;
}

function formatAuthError(error: { message: string; status?: number }): string {
  const lower = error.message.toLowerCase();
  if (
    error.status === 429 ||
    lower.includes('rate limit') ||
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('for security purposes, you can only request this after')
  ) {
    return 'Email cooldown is active for this address right now. Please wait about 60 seconds before sending another email.';
  }
  return error.message;
}

/**
 * Club data & auth service layer.
 */
export const clubDataService = {
  isBackendConnected(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  // ---------- Static Reference Archives ----------
  getArchiveYears(): ArchiveYear[] {
    return ARCHIVE_YEARS;
  },

  getArchiveBySlug(yearSlug: string): ArchiveYear | undefined {
    return ARCHIVE_YEARS.find((y) => y.slug === yearSlug);
  },

  // ---------- Member Sign-Up Request (With Chosen Password) ----------
  async signUpMember(payload: {
    fullName: string;
    email: string;
    whatsappNumber: string;
    password: string;
    department: string;
    yearOfStudy: string;
    trackInterest: string;
    goals: string;
  }): Promise<{ ok: boolean; message: string; emailSent: boolean }> {
    const eph = createEphemeralAuthClient();
    if (!eph) {
      return {
        ok: false,
        emailSent: false,
        message: 'Registration services are temporarily unavailable.',
      };
    }

    const cleanName = payload.fullName.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanWhatsapp = payload.whatsappNumber.trim();
    if (cleanName.length < 2) {
      return { ok: false, emailSent: false, message: 'Please enter your full name.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, emailSent: false, message: 'Please enter a valid email address.' };
    }
    if (cleanWhatsapp.replace(/\D/g, '').length < 8) {
      return {
        ok: false,
        emailSent: false,
        message: 'Please enter a valid WhatsApp phone number.',
      };
    }
    if (payload.password.length < 6) {
      return {
        ok: false,
        emailSent: false,
        message: 'Please choose a password of at least 6 characters.',
      };
    }

    const redirectTo = getPortalUrl();
    const { data, error } = await eph.auth.signUp({
      email: cleanEmail,
      password: payload.password,
      options: {
        ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
        data: {
          full_name: cleanName,
          whatsapp_number: cleanWhatsapp,
          department: payload.department,
          year_of_study: payload.yearOfStudy,
          track_interest: payload.trackInterest,
          goals: payload.goals.trim(),
        },
      },
    });

    if (error) {
      return { ok: false, emailSent: false, message: formatAuthError(error) };
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        emailSent: false,
        message:
          'An account with this email already exists. If your request is awaiting admin approval, please wait for confirmation; otherwise sign in on your Member Portal.',
      };
    }

    return {
      ok: true,
      emailSent: !data.session,
      message: `Your membership request has been sent and is currently being processed by an administrator. An email has also been sent to ${cleanEmail}.`,
    };
  },

  // ---------- Membership Request (Before Auth Account Exists) ----------
  async submitMembershipRequest(payload: {
    fullName: string;
    email: string;
    department: string;
    yearOfStudy: string;
    trackInterest: string;
    goals: string;
  }): Promise<{ ok: boolean; message: string }> {
    if (!supabase) {
      return {
        ok: false,
        message: 'Registration services are temporarily unavailable.',
      };
    }

    const cleanName = payload.fullName.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (cleanName.length < 2) {
      return { ok: false, message: 'Please enter your full name.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Please enter a valid email address.' };
    }

    const { data, error } = await supabase.rpc('submit_membership_request', {
      p_full_name: cleanName,
      p_email: cleanEmail,
      p_department: payload.department,
      p_year_of_study: payload.yearOfStudy,
      p_track_interest: payload.trackInterest,
      p_goals: payload.goals.trim(),
    });

    if (error) {
      return {
        ok: false,
        message: 'Could not submit your request right now. Please try again shortly.',
      };
    }

    const res = data as { ok?: boolean; message?: string } | null;
    return {
      ok: Boolean(res?.ok),
      message:
        res?.message ??
        'Your request has been sent to the club administrator for confirmation.',
    };
  },

  // ---------- Auth, Password Setup & Current User Profile ----------
  isPasswordRecoveryActive(): boolean {
    return hasPendingPasswordRecovery;
  },

  clearPasswordRecoveryFlag(): void {
    clearPendingPasswordRecovery();
  },

  async sendApprovalConfirmationEmail(email: string): Promise<{ ok: boolean; message: string }> {
    const eph = createEphemeralAuthClient();
    if (!eph) {
      return { ok: false, message: 'Email service is temporarily unavailable.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    const redirectTo = getPortalUrl();

    const { error } = await eph.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: false,
        ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
      },
    });

    if (error) {
      return { ok: false, message: formatAuthError(error) };
    }

    return {
      ok: true,
      message: `Confirmation email sent to ${cleanEmail} (links straight to Member Portal).`,
    };
  },

  async sendPasswordSetupEmail(email: string): Promise<{ ok: boolean; message: string }> {
    const eph = createEphemeralAuthClient();
    if (!eph) {
      return { ok: false, message: 'Email service is temporarily unavailable.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    const redirectTo = getPortalSetPasswordUrl();

    const { error } = await eph.auth.resetPasswordForEmail(cleanEmail, {
      ...(redirectTo ? { redirectTo } : {}),
    });

    if (error) {
      return { ok: false, message: formatAuthError(error) };
    }

    return {
      ok: true,
      message: `Password reset link sent to ${cleanEmail}. It directs to the Member Portal.`,
    };
  },

  async updateOwnPassword(newPassword: string): Promise<{ ok: boolean; message: string }> {
    if (!supabase) {
      return { ok: false, message: 'Account services are temporarily unavailable.' };
    }
    if (newPassword.length < 6) {
      return { ok: false, message: 'Please choose a password of at least 6 characters.' };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, message: formatAuthError(error) };
    }

    clearPendingPasswordRecovery();
    return { ok: true, message: 'Password saved! Welcome to your FET AI Club Member Portal.' };
  },

  async updateOwnProfile(input: {
    fullName: string;
    whatsappNumber: string;
    department: string;
    yearOfStudy: string;
    trackInterest: string;
    goals: string;
  }): Promise<{ ok: boolean; message: string }> {
    if (!supabase) {
      return { ok: false, message: 'Profile services are temporarily unavailable.' };
    }

    const { data, error } = await supabase.rpc('update_own_profile', {
      p_full_name: input.fullName.trim(),
      p_whatsapp_number: input.whatsappNumber.trim(),
      p_department: input.department.trim(),
      p_year_of_study: input.yearOfStudy.trim(),
      p_track_interest: input.trackInterest.trim(),
      p_goals: input.goals.trim(),
    });

    if (error) {
      return { ok: false, message: error.message || 'Could not update your profile.' };
    }

    const res = data as { ok?: boolean; message?: string } | null;
    if (res?.ok) {
      void supabase.rpc('log_member_event', { p_action: 'profile_updated' });
    }
    return {
      ok: Boolean(res?.ok),
      message: res?.message ?? 'Your profile has been updated.',
    };
  },

  onAuthChange(callback: (event: string) => void): () => void {
    if (!supabase) return () => {};
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === 'SIGNED_IN' ||
        event === 'SIGNED_OUT' ||
        event === 'USER_UPDATED' ||
        event === 'PASSWORD_RECOVERY'
      ) {
        callback(event);
      }
    });
    return () => data.subscription.unsubscribe();
  },

  async signInWithPassword(
    email: string,
    password: string
  ): Promise<{ ok: boolean; message: string; member?: ClubMember }> {
    if (!supabase) {
      return { ok: false, message: 'Sign-in service is temporarily unavailable.' };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      return { ok: false, message: formatAuthError(error) };
    }

    const profile = await this.getCurrentProfile();
    if (!profile) {
      return {
        ok: false,
        message: 'Signed in, but your member profile could not be found.',
      };
    }

    void supabase.rpc('log_member_event', { p_action: 'login' });
    return { ok: true, message: 'Signed in.', member: profile };
  },

  async signOut(): Promise<void> {
    if (!supabase) return;
    await supabase.rpc('log_member_event', { p_action: 'logout' });
    await supabase.auth.signOut();
  },

  async getCurrentProfile(): Promise<ClubMember | null> {
    if (!supabase) return null;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (error || !data) return null;
    return mapProfileRow(data as Record<string, unknown>);
  },

  // ---------- Public Core Team ----------
  async getCoreTeam(): Promise<CoreTeamMember[]> {
    if (!supabase) return CORE_TEAM_SEED;

    const { data, error } = await supabase.rpc('get_public_core_team');
    if (error || !data) return CORE_TEAM_SEED;

    return (data as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      role: String(r.role),
      department: String(r.department),
      initials: String(r.initials),
    }));
  },

  async addCoreTeamMember(input: {
    name: string;
    role: string;
    department: string;
    initials?: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { error } = await supabase.from('core_team_entries').insert({
      name: input.name.trim(),
      role: input.role.trim(),
      department: input.department.trim(),
      initials: (input.initials?.trim() || makeInitials(input.name)).toUpperCase(),
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async updateCoreTeamMemberRole(
    id: string,
    newRoleTitle: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Database service unavailable.' };
    const cleanRole = newRoleTitle.trim();
    if (!cleanRole) return { ok: false, error: 'Role / title cannot be empty.' };

    if (id.startsWith('core-acc-')) {
      const userId = id.replace('core-acc-', '');
      const { error } = await supabase
        .from('profiles')
        .update({ core_title: cleanRole })
        .eq('id', userId);
      return error ? { ok: false, error: error.message } : { ok: true };
    }

    const { error } = await supabase
      .from('core_team_entries')
      .update({ role: cleanRole })
      .eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async removeCoreTeamMember(id: string): Promise<void> {
    if (!supabase) return;
    if (id.startsWith('core-acc-')) {
      const userId = id.replace('core-acc-', '');
      await this.updateMemberRole(userId, 'member');
      return;
    }
    await supabase.from('core_team_entries').delete().eq('id', id);
  },

  // ---------- Admin-Only Member & Request Management ----------
  async getMembershipRequestsForAdmin(): Promise<MembershipRequest[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('membership_requests')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (error || !data) return [];
    return (data as Array<Record<string, unknown>>).map(mapRequestRow);
  },

  async approveMembershipRequest(
    req: MembershipRequest,
    role: 'member' | 'core',
    coreTitle?: string
  ): Promise<{ ok: boolean; message: string }> {
    if (!supabase) return { ok: false, message: 'Admin services are unavailable.' };
    const eph = createEphemeralAuthClient();
    if (!eph) return { ok: false, message: 'Auth client unavailable.' };

    const cleanEmail = req.email.trim().toLowerCase();
    const resolvedCoreTitle =
      role === 'core' ? coreTitle?.trim() || 'Core Team Facilitator' : null;
    const nowIso = new Date().toISOString();

    // Check if a profile already exists (e.g. from earlier sign-up)
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();

    let signupEmailAlreadySent = false;

    if (existingProfile?.id) {
      const { error: upErr } = await supabase
        .from('profiles')
        .update({
          status: 'approved',
          role,
          core_title: resolvedCoreTitle,
          approved_at: nowIso,
        })
        .eq('id', existingProfile.id);

      if (upErr) {
        return { ok: false, message: `Could not approve member profile: ${upErr.message}` };
      }
    } else {
      const tempPassword = generateSecureTempPassword();
      const redirectTo = getPortalSetPasswordUrl();
      const { data, error } = await eph.auth.signUp({
        email: cleanEmail,
        password: tempPassword,
        options: {
          ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
          data: {
            full_name: req.fullName.trim(),
            department: req.department,
            year_of_study: req.yearOfStudy,
            track_interest: req.trackInterest,
            goals: req.goals,
          },
        },
      });

      if (error || !data.user) {
        return {
          ok: false,
          message: error ? formatAuthError(error) : 'Could not provision member account.',
        };
      }

      if (!data.session) {
        // Confirm email is enabled: signUp already sent the activation email to /portal/?mode=set-password
        signupEmailAlreadySent = true;
      }

      const { error: upErr } = await supabase
        .from('profiles')
        .update({
          status: 'approved',
          role,
          core_title: resolvedCoreTitle,
          approved_at: nowIso,
        })
        .eq('id', data.user.id);

      if (upErr) {
        return {
          ok: false,
          message: `Account provisioned, but profile approval failed: ${upErr.message}`,
        };
      }
    }

    await supabase
      .from('membership_requests')
      .update({
        status: 'approved',
        assigned_role: role,
        core_title: resolvedCoreTitle,
        reviewed_at: nowIso,
      })
      .eq('id', req.id);

    if (signupEmailAlreadySent) {
      return {
        ok: true,
        message: `${req.fullName} approved as ${
          role === 'core' ? 'Core Team' : 'Member'
        }! An activation email was sent to ${cleanEmail} linking directly to the Member Portal to set their password.`,
      };
    }

    const emailRes = await this.sendPasswordSetupEmail(cleanEmail);
    if (!emailRes.ok) {
      return {
        ok: true,
        message: `${req.fullName} approved as ${
          role === 'core' ? 'Core Team' : 'Member'
        }, but sending the password-setup email failed: ${emailRes.message}`,
      };
    }

    return {
      ok: true,
      message: `${req.fullName} approved as ${
        role === 'core' ? 'Core Team' : 'Member'
      }! A password-setup link pointing to the Member Portal was sent to ${cleanEmail}.`,
    };
  },

  async declineMembershipRequest(requestId: string): Promise<void> {
    if (!supabase) return;
    await supabase
      .from('membership_requests')
      .update({
        status: 'declined',
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', requestId);
  },

  async getAllMembersForAdmin(): Promise<ClubMember[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (error || !data) return [];
    return (data as Array<Record<string, unknown>>).map(mapProfileRow);
  },

  async getAllMemberAttendanceCountsForAdmin(): Promise<Record<string, number>> {
    if (!supabase) return {};
    const { data, error } = await supabase.from('attendance').select('member_id');
    if (error || !data) return {};
    const counts: Record<string, number> = {};
    for (const row of data as Array<{ member_id: string }>) {
      counts[row.member_id] = (counts[row.member_id] ?? 0) + 1;
    }
    return counts;
  },

  async approveMemberProfile(
    memberId: string,
    role: 'member' | 'core',
    coreTitle?: string
  ): Promise<{ ok: boolean; message: string }> {
    if (!supabase) return { ok: false, message: 'Admin services are unavailable.' };

    const { data, error } = await supabase.rpc('admin_approve_member', {
      p_member_id: memberId,
      p_role: role,
      p_core_title: role === 'core' ? coreTitle?.trim() || 'Core Team Facilitator' : null,
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    const res = data as {
      ok?: boolean;
      message?: string;
      email?: string;
      full_name?: string;
      role?: string;
    };

    if (!res?.ok || !res.email) {
      return { ok: false, message: res?.message ?? 'Could not approve member.' };
    }

    const emailRes = await this.sendApprovalConfirmationEmail(res.email);
    const roleLabel = res.role === 'core' ? 'Core Team' : 'Member';

    if (!emailRes.ok) {
      return {
        ok: true,
        message: `${res.full_name} approved as ${roleLabel}! They can now sign in to the Member Portal with their chosen password. (${emailRes.message})`,
      };
    }

    return {
      ok: true,
      message: `${res.full_name} approved as ${roleLabel}! A confirmation email has been sent to ${res.email} and they now have full ${roleLabel} access.`,
    };
  },

  async adminCreateAccount(payload: {
    fullName: string;
    email: string;
    whatsappNumber?: string;
    password: string;
    department: string;
    yearOfStudy: string;
    trackInterest: string;
    role: 'member' | 'core';
    coreTitle?: string;
  }): Promise<{ ok: boolean; message: string }> {
    if (!supabase) return { ok: false, message: 'Supabase not configured.' };
    const eph = createEphemeralAuthClient();
    if (!eph) return { ok: false, message: 'Supabase client unavailable.' };

    const cleanEmail = payload.email.trim().toLowerCase();
    const { data, error } = await eph.auth.signUp({
      email: cleanEmail,
      password: payload.password,
      options: {
        data: {
          full_name: payload.fullName.trim(),
          whatsapp_number: payload.whatsappNumber?.trim() ?? '',
          department: payload.department,
          year_of_study: payload.yearOfStudy,
          track_interest: payload.trackInterest,
          goals: 'Created by club administrator.',
        },
      },
    });

    if (error || !data.user) {
      return {
        ok: false,
        message: error ? formatAuthError(error) : 'Could not create user account.',
      };
    }

    // Confirm email + approve profile immediately with chosen role using Admin RPC
    const { data: rpcData, error: upErr } = await supabase.rpc('admin_approve_member', {
      p_member_id: data.user.id,
      p_role: payload.role,
      p_core_title:
        payload.role === 'core'
          ? payload.coreTitle?.trim() || 'Core Team Facilitator'
          : null,
    });

    if (upErr || !(rpcData as { ok?: boolean } | null)?.ok) {
      return {
        ok: false,
        message: `Auth user created, but approving profile failed: ${
          upErr?.message ?? (rpcData as { message?: string } | null)?.message ?? 'Unknown error'
        }`,
      };
    }

    return {
      ok: true,
      message: `Created and approved ${payload.fullName.trim()} as ${
        payload.role === 'core' ? 'Core Team' : 'Member'
      }.`,
    };
  },

  async updateMemberStatus(
    memberId: string,
    status: MemberStatus,
    role?: MemberRole,
    coreTitle?: string
  ): Promise<void> {
    if (!supabase) return;
    const updatePayload: Record<string, unknown> = { status };
    if (status === 'approved') {
      updatePayload.approved_at = new Date().toISOString();
    }
    if (role) {
      updatePayload.role = role;
      updatePayload.core_title =
        role === 'core' ? coreTitle?.trim() || 'Core Team Facilitator' : null;
    }
    await supabase.from('profiles').update(updatePayload).eq('id', memberId);
  },

  async updateMemberRole(memberId: string, role: MemberRole, coreTitle?: string): Promise<void> {
    if (!supabase) return;
    await supabase
      .from('profiles')
      .update({
        role,
        core_title: role === 'core' ? coreTitle?.trim() || 'Core Team Facilitator' : null,
      })
      .eq('id', memberId);
  },

  async removeMemberProfile(memberId: string): Promise<void> {
    if (!supabase) return;
    await supabase.rpc('admin_remove_member', { p_member_id: memberId });
  },

  // ---------- Sessions & QR Attendance ----------
  async getSessions(): Promise<ClubSession[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return (data as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      title: String(r.title),
      dateLabel: String(r.date_label),
      location: String(r.location),
      qrToken: String(r.qr_token),
      active: Boolean(r.active),
      createdAt: String(r.created_at),
    }));
  },

  async createSession(input: {
    title: string;
    dateLabel: string;
    location: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data: userData } = await supabase.auth.getUser();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const prefix =
      input.title
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 4)
        .toUpperCase() || 'SESS';

    const { error } = await supabase.from('sessions').insert({
      title: input.title.trim(),
      date_label: input.dateLabel.trim(),
      location: input.location.trim(),
      qr_token: `FET-${prefix}-${randomSuffix}`,
      active: true,
      created_by: userData.user?.id ?? null,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async deleteSession(session: { id: string; title?: string; dateLabel?: string }): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Database unavailable.' };
    const { error } = await supabase.from('sessions').delete().eq('id', session.id);
    if (error) return { ok: false, error: error.message };

    // Remove the matching auto-created event if it exists
    if (session.title && session.dateLabel) {
      await supabase
        .from('events')
        .delete()
        .eq('title', session.title.trim())
        .eq('date_label', session.dateLabel.trim());
    }
    return { ok: true };
  },

  async getApprovedMemberEmailsForTeam(): Promise<Array<{ email: string; fullName: string }>> {
    if (!supabase) return [];
    const { data, error } = await supabase.rpc('get_member_emails_for_session_notice');
    if (error || !Array.isArray(data)) return [];
    return (data as Array<Record<string, unknown>>).map((r) => ({
      email: String(r.email ?? ''),
      fullName: String(r.full_name ?? ''),
    }));
  },

  async sendSessionAnnouncementEmail(input: {
    title: string;
    dateLabel: string;
    location: string;
    qrToken: string;
  }): Promise<{ ok: boolean; mode: 'api' | 'mailto'; recipientCount: number; message: string }> {
    const members = await this.getApprovedMemberEmailsForTeam();
    const emails = members.map((m) => m.email).filter(Boolean);
    if (emails.length === 0) {
      return {
        ok: false,
        mode: 'mailto',
        recipientCount: 0,
        message: 'No approved member emails found yet.',
      };
    }

    const portalUrl = `${window.location.origin}/portal/?code=${encodeURIComponent(input.qrToken)}`;
    const subject = `FET AI Club Session: ${input.title} (${input.dateLabel})`;
    const bodyText = [
      `Hello FET AI Club Member,`,
      ``,
      `A new workshop session has been scheduled:`,
      `• Session: ${input.title}`,
      `• Date & Time: ${input.dateLabel}`,
      `• Location: ${input.location}`,
      `• Session Code: ${input.qrToken}`,
      ``,
      `Check in during the session at: ${portalUrl}`,
      ``,
      `See you there!`,
      `FET Artificial Intelligence Club · University of Buea`,
    ].join('\n');

    // Open pre-addressed BCC email draft in the organizer's mail client so it works reliably
    const mailtoUrl = `mailto:?bcc=${encodeURIComponent(emails.join(','))}&subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(bodyText)}`;
    window.open(mailtoUrl, '_blank', 'noopener,noreferrer');

    return {
      ok: true,
      mode: 'mailto',
      recipientCount: emails.length,
      message: `Prepared email to ${emails.length} approved member${emails.length === 1 ? '' : 's'} (BCC) in your email app.`,
    };
  },

  async toggleSessionActive(sessionId: string, currentActive: boolean): Promise<void> {
    if (!supabase) return;
    await supabase.from('sessions').update({ active: !currentActive }).eq('id', sessionId);
  },

  async regenerateSessionToken(sessionId: string, currentToken: string): Promise<void> {
    if (!supabase) return;
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const base = currentToken.split('-').slice(0, 2).join('-') || 'FET-SESS';
    await supabase
      .from('sessions')
      .update({ qr_token: `${base}-${randomSuffix}` })
      .eq('id', sessionId);
  },

  async getMyAttendance(): Promise<AttendanceRecord[]> {
    if (!supabase) return [];
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return [];

    const { data, error } = await supabase.rpc('get_my_attendance');

    if (error || !data) return [];
    return (data as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      sessionId: String(r.session_id),
      sessionTitle: String(r.session_title ?? 'Club Session'),
      memberId: userData.user?.id ?? '',
      memberEmail: userData.user?.email ?? '',
      memberName: '',
      checkedInAt: String(r.checked_in_at),
    }));
  },

  async getSessionAttendanceForAdmin(sessionId: string): Promise<AttendanceRecord[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('attendance')
      .select(
        'id, session_id, member_id, checked_in_at, profiles(full_name, email, whatsapp_number, department, year_of_study, track_interest)'
      )
      .eq('session_id', sessionId)
      .order('checked_in_at', { ascending: false });

    if (error || !data) return [];
    return (data as Array<Record<string, unknown>>).map((r) => {
      const prof = r.profiles as {
        full_name?: string;
        email?: string;
        whatsapp_number?: string;
        department?: string;
        year_of_study?: string;
        track_interest?: string;
      } | null;
      return {
        id: String(r.id),
        sessionId: String(r.session_id),
        sessionTitle: '',
        memberId: String(r.member_id),
        memberEmail: prof?.email ?? '',
        memberName: prof?.full_name ?? 'Member',
        memberWhatsapp: prof?.whatsapp_number ?? '',
        memberDepartment: prof?.department ?? '',
        memberYear: prof?.year_of_study ?? '',
        memberTrack: prof?.track_interest ?? '',
        checkedInAt: String(r.checked_in_at),
      };
    });
  },

  async exportSessionAttendanceToDrive(
    session: ClubSession,
    attendees: AttendanceRecord[],
    options?: { alsoDownloadLocally?: boolean }
  ): Promise<AttendanceDriveExportResult> {
    const DRIVE_FOLDER_ID = '1SicJs4uOgwVPpmBg1AlAKgqtIz6uLFYy';
    const folderUrl = `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`;
    const { buildSessionAttendanceExcel, triggerExcelDownload } = await import(
      '../utils/attendanceExcel'
    );
    const excel = buildSessionAttendanceExcel(session, attendees);
    let downloadedLocally = false;

    if (options?.alsoDownloadLocally) {
      triggerExcelDownload(excel.filename, excel.bytes);
      downloadedLocally = true;
    }

    const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
    const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
    const exportEndpoint =
      (import.meta.env.VITE_DRIVE_EXPORT_URL as string | undefined)?.trim() ||
      (supabaseUrl ? `${supabaseUrl.replace(/\/$/, '')}/functions/v1/export-attendance-drive` : '');

    if (!supabase || !exportEndpoint || !anonKey) {
      if (!downloadedLocally) {
        triggerExcelDownload(excel.filename, excel.bytes);
        downloadedLocally = true;
      }
      return {
        ok: true,
        uploadedToDrive: false,
        downloadedLocally,
        filename: excel.filename,
        folderUrl,
        message: `Exported "${excel.filename}" (${attendees.length} present) to your computer. Upload it to the Session Attendance 2026-2027 Drive folder.`,
      };
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) {
      if (!downloadedLocally) {
        triggerExcelDownload(excel.filename, excel.bytes);
        downloadedLocally = true;
      }
      return {
        ok: false,
        uploadedToDrive: false,
        downloadedLocally,
        filename: excel.filename,
        folderUrl,
        message: `Session expired for Drive upload; downloaded "${excel.filename}" locally instead.`,
      };
    }

    try {
      const res = await fetch(exportEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          filename: excel.filename,
          mimeType: excel.mimeType,
          base64: excel.base64,
          folderId: DRIVE_FOLDER_ID,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        fileUrl?: string;
        message?: string;
      };

      if (res.ok && body.ok) {
        return {
          ok: true,
          uploadedToDrive: true,
          downloadedLocally,
          filename: excel.filename,
          fileUrl: body.fileUrl || folderUrl,
          folderUrl,
          message: `Session closed & "${excel.filename}" (${attendees.length} participants) saved to Google Drive!`,
        };
      }

      if (!downloadedLocally) {
        triggerExcelDownload(excel.filename, excel.bytes);
        downloadedLocally = true;
      }
      return {
        ok: true,
        uploadedToDrive: false,
        downloadedLocally,
        filename: excel.filename,
        folderUrl,
        message: `${
          body.message || 'Google Drive connector is not finished yet'
        } — downloaded "${excel.filename}" (${attendees.length} participants) locally as backup.`,
      };
    } catch {
      if (!downloadedLocally) {
        triggerExcelDownload(excel.filename, excel.bytes);
        downloadedLocally = true;
      }
      return {
        ok: true,
        uploadedToDrive: false,
        downloadedLocally,
        filename: excel.filename,
        folderUrl,
        message: `Could not reach Google Drive uploader — downloaded "${excel.filename}" (${attendees.length} participants) locally as backup.`,
      };
    }
  },

  async checkInWithQrCode(rawCodeOrUrl: string): Promise<CheckInResult> {
    if (!supabase) {
      return { ok: false, message: 'Check-in services are temporarily unavailable.' };
    }
    const token = extractQrToken(rawCodeOrUrl);
    if (!token) {
      return { ok: false, message: 'Please scan or enter a valid session QR code.' };
    }

    const { data, error } = await supabase.rpc('check_in_with_qr', {
      raw_token: token,
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    const res = data as {
      ok?: boolean;
      message?: string;
      session_title?: string;
      total_count?: number;
    };
    const count = res.total_count ?? 0;
    return {
      ok: Boolean(res.ok),
      message: res.message ?? 'Check-in processed.',
      sessionTitle: res.session_title,
      newCount: count,
      badge: getBadgeForCount(count),
    };
  },

  getBadgeMeta(count: number): BadgeMeta {
    return getBadgeForCount(count);
  },

  // ---------- Content Catalogs (Supabase with fallback seed when unconfigured) ----------
  async getTutorials(): Promise<TutorialItem[]> {
    if (!supabase) return PUBLISHED_TUTORIALS;
    const { data, error } = await supabase
      .from('tutorials')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data || data.length === 0) return PUBLISHED_TUTORIALS;
    return (data as Array<Record<string, unknown>>).map((r) => ({
      slug: String(r.slug),
      title: String(r.title),
      metadata: String(r.metadata),
      category: r.category as TutorialItem['category'],
      series: String(r.series),
      sessionLabel: String(r.session_label),
      summary: String(r.summary),
      slides: (r.slides as TutorialItem['slides']) ?? [],
      conceptCheck: r.concept_check as TutorialItem['conceptCheck'],
    }));
  },

  async getTutorialBySlug(slug: string): Promise<TutorialItem | undefined> {
    const all = await this.getTutorials();
    return all.find((t) => t.slug === slug);
  },

  async addTutorial(input: {
    title: string;
    category: TutorialItem['category'];
    series: string;
    summary: string;
    slideHeading: string;
    slideBody: string;
    codeSnippet?: string;
    question: string;
    options: [string, string, string];
    correctIndex: number;
    explanation: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data: userData } = await supabase.auth.getUser();
    const slug = `${
      input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'tutorial'
    }-${Date.now().toString().slice(-4)}`;

    const { error } = await supabase.from('tutorials').insert({
      slug,
      title: input.title.trim(),
      metadata: `${input.series.trim() || '2026/27'} · Core Team Session`,
      category: input.category,
      series: input.series.trim() || 'FET AI Club Series',
      session_label: 'Workshop Module',
      summary: input.summary.trim(),
      slides: [
        {
          kicker: 'Slide 01 · Core Concepts',
          heading: input.slideHeading.trim() || input.title.trim(),
          paragraphs: input.slideBody
            .split('\n')
            .map((p) => p.trim())
            .filter(Boolean),
          code: input.codeSnippet?.trim() || undefined,
        },
      ],
      concept_check: {
        question: input.question.trim(),
        options: input.options,
        correctIndex: input.correctIndex,
        explanation: input.explanation.trim(),
      },
      created_by: userData.user?.id ?? null,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async getCompletedTutorialSlugs(): Promise<string[]> {
    if (!supabase) return [];
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return [];
    const { data, error } = await supabase
      .from('tutorial_progress')
      .select('tutorial_slug')
      .eq('user_id', userData.user.id);
    if (error || !data) return [];
    return (data as Array<{ tutorial_slug: string }>).map((r) => r.tutorial_slug);
  },

  async toggleTutorialCompleted(slug: string): Promise<string[]> {
    if (!supabase) return [];
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return [];

    const existing = await this.getCompletedTutorialSlugs();
    if (existing.includes(slug)) {
      await supabase
        .from('tutorial_progress')
        .delete()
        .eq('user_id', userData.user.id)
        .eq('tutorial_slug', slug);
      return existing.filter((s) => s !== slug);
    }

    await supabase.from('tutorial_progress').insert({
      user_id: userData.user.id,
      tutorial_slug: slug,
    });
    return [...existing, slug];
  },

  async getEvents(): Promise<ClubEvent[]> {
    if (!supabase) return UPCOMING_EVENTS;
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data || data.length === 0) return UPCOMING_EVENTS;
    return (data as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      title: String(r.title),
      date: String(r.date_label),
      location: String(r.location),
      track: String(r.track),
      description: String(r.description),
    }));
  },

  async addEvent(input: {
    title: string;
    date: string;
    location: string;
    track: string;
    description: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from('events').insert({
      title: input.title.trim(),
      date_label: input.date.trim(),
      location: input.location.trim(),
      track: input.track.trim() || 'Workshop',
      description: input.description.trim(),
      created_by: userData.user?.id ?? null,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async getJournalEntries(): Promise<JournalEntry[]> {
    if (!supabase) return JOURNAL_CLUB_ARCHIVE;
    const { data, error } = await supabase
      .from('journal_entries')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data || data.length === 0) return JOURNAL_CLUB_ARCHIVE;
    return (data as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      title: String(r.title),
      paper: String(r.paper),
      date: String(r.date_label),
      presenter: String(r.presenter),
      summary: String(r.summary),
    }));
  },

  async addJournalEntry(input: {
    title: string;
    paper: string;
    date: string;
    presenter: string;
    summary: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from('journal_entries').insert({
      title: input.title.trim(),
      paper: input.paper.trim(),
      date_label: input.date.trim(),
      presenter: input.presenter.trim(),
      summary: input.summary.trim(),
      created_by: userData.user?.id ?? null,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async getBlogPosts(): Promise<BlogPost[]> {
    if (!supabase) return BLOG_POSTS;
    const { data, error } = await supabase
      .from('blog_posts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data || data.length === 0) return BLOG_POSTS;
    return (data as Array<Record<string, unknown>>).map((r) => ({
      slug: String(r.slug),
      title: String(r.title),
      date: String(r.published_date),
      readTime: String(r.read_time),
      author: String(r.author),
      role: String(r.role),
      excerpt: String(r.excerpt),
      body: (r.body as string[]) ?? [],
    }));
  },

  async getBlogPostBySlug(slug: string): Promise<BlogPost | undefined> {
    const all = await this.getBlogPosts();
    return all.find((p) => p.slug === slug);
  },

  async addBlogPost(input: {
    title: string;
    author: string;
    role: string;
    readTime: string;
    excerpt: string;
    bodyText: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured.' };
    const { data: userData } = await supabase.auth.getUser();
    const baseSlug =
      input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'essay';
    const paragraphs = input.bodyText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const { error } = await supabase.from('blog_posts').insert({
      slug: `${baseSlug}-${Date.now().toString().slice(-4)}`,
      title: input.title.trim(),
      published_date: new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      read_time: input.readTime.trim() || '4 min read',
      author: input.author.trim(),
      role: input.role.trim() || 'Core Team, FET AI Club',
      excerpt: input.excerpt.trim(),
      body: paragraphs.length > 0 ? paragraphs : [input.excerpt.trim()],
      created_by: userData.user?.id ?? null,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async deleteBlogPost(slug: string): Promise<void> {
    if (!supabase) return;
    await supabase.from('blog_posts').delete().eq('slug', slug);
  },
};

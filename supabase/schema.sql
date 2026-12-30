-- =============================================================================
-- FET Artificial Intelligence Club — Complete Supabase PostgreSQL Schema & RLS
-- Synced with Supabase Project: FET AI CLUB (fnaoljdcqairhqnnkizv)
-- =============================================================================

create extension if not exists pgcrypto;
create schema if not exists private;

-- -----------------------------------------------------------------------------
-- 1. PROFILES (1-to-1 with auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  whatsapp_number text not null default '',
  department text not null default 'Computer Engineering',
  year_of_study text not null default 'Year 1',
  track_interest text not null default 'Tutorials & Workshops',
  goals text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  role text not null default 'member' check (role in ('member', 'core', 'admin')),
  core_title text,
  submitted_at timestamptz not null default now(),
  approved_at timestamptz
);

create index if not exists idx_profiles_role_status on public.profiles (role, status);

-- Internal security helpers placed in non-exposed `private` schema
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and status = 'approved'
      and role = 'admin'
  );
$$;

create or replace function private.is_core_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and status = 'approved'
      and role in ('core', 'admin')
  );
$$;

grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.is_core_or_admin() to anon, authenticated;

alter table public.profiles enable row level security;

drop policy if exists "Users view own profile or admin views all" on public.profiles;
create policy "Users view own profile or admin views all"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or private.is_admin());

drop policy if exists "Users insert own profile" on public.profiles;
drop policy if exists "Admins insert any profile" on public.profiles;
create policy "Admins insert any profile"
  on public.profiles for insert
  to authenticated
  with check (private.is_admin());

drop policy if exists "Admins update any profile" on public.profiles;
create policy "Admins update any profile"
  on public.profiles for update
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists "Admins delete any profile" on public.profiles;
create policy "Admins delete any profile"
  on public.profiles for delete
  to authenticated
  using (private.is_admin());

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    full_name,
    email,
    whatsapp_number,
    department,
    year_of_study,
    track_interest,
    goals,
    status,
    role
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'whatsapp_number', ''),
    coalesce(new.raw_user_meta_data->>'department', 'Computer Engineering'),
    coalesce(new.raw_user_meta_data->>'year_of_study', 'Year 1'),
    coalesce(new.raw_user_meta_data->>'track_interest', 'Tutorials & Workshops'),
    coalesce(new.raw_user_meta_data->>'goals', ''),
    'pending',
    'member'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function public.admin_approve_member(
  p_member_id uuid,
  p_role text default 'member',
  p_core_title text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_profile public.profiles%rowtype;
  v_role text := lower(trim(coalesce(p_role, 'member')));
  v_title text;
begin
  if not private.is_admin() then
    return jsonb_build_object('ok', false, 'message', 'Administrator privileges required.');
  end if;

  if v_role not in ('member', 'core') then
    return jsonb_build_object('ok', false, 'message', 'Invalid role specified.');
  end if;

  select * into v_profile from public.profiles where id = p_member_id;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Member profile not found.');
  end if;

  if v_profile.role = 'admin' then
    v_role := 'admin';
    v_title := v_profile.core_title;
  elsif v_role = 'core' then
    v_title := coalesce(nullif(trim(p_core_title), ''), 'Core Team Facilitator');
  else
    v_title := null;
  end if;

  update public.profiles
  set status = 'approved',
      role = v_role,
      core_title = v_title,
      approved_at = coalesce(approved_at, now())
  where id = p_member_id;

  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = p_member_id;

  return jsonb_build_object(
    'ok', true,
    'id', v_profile.id,
    'email', v_profile.email,
    'full_name', v_profile.full_name,
    'role', v_role
  );
end;
$$;

revoke all on function public.admin_approve_member(uuid, text, text) from public, anon;
grant execute on function public.admin_approve_member(uuid, text, text) to authenticated;

create or replace function public.admin_remove_member(p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_profile public.profiles%rowtype;
begin
  if not private.is_admin() then
    return jsonb_build_object('ok', false, 'message', 'Administrator privileges required.');
  end if;

  if p_member_id = (select auth.uid()) then
    return jsonb_build_object('ok', false, 'message', 'Cannot remove your own active administrator account.');
  end if;

  select * into v_profile from public.profiles where id = p_member_id;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Member profile not found.');
  end if;

  if v_profile.role = 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Administrator accounts cannot be removed here.');
  end if;

  delete from public.membership_requests where lower(email) = lower(v_profile.email);
  delete from auth.users where id = p_member_id;

  return jsonb_build_object('ok', true, 'message', format('Removed %s.', v_profile.full_name));
end;
$$;

revoke all on function public.admin_remove_member(uuid) from public, anon;
grant execute on function public.admin_remove_member(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 1B. MEMBERSHIP REQUESTS (Pending applications BEFORE auth account exists)
-- -----------------------------------------------------------------------------
create table if not exists public.membership_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  department text not null default 'Computer Engineering',
  year_of_study text not null default 'Year 1',
  track_interest text not null default 'Tutorials & Workshops',
  goals text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  assigned_role text check (assigned_role in ('member', 'core')),
  core_title text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index if not exists idx_membership_requests_active_email
  on public.membership_requests (lower(email))
  where status in ('pending', 'approved');

alter table public.membership_requests enable row level security;

drop policy if exists "Admins manage membership_requests" on public.membership_requests;
create policy "Admins manage membership_requests"
  on public.membership_requests for all
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

create or replace function public.submit_membership_request(
  p_full_name text,
  p_email text,
  p_department text,
  p_year_of_study text,
  p_track_interest text,
  p_goals text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_email));
  v_name text := trim(p_full_name);
  v_existing_profile text;
  v_existing_req text;
begin
  if length(v_name) < 2 then
    return jsonb_build_object('ok', false, 'message', 'Please provide your full name.');
  end if;

  if v_email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' then
    return jsonb_build_object('ok', false, 'message', 'Please enter a valid email address.');
  end if;

  select status into v_existing_profile
  from public.profiles
  where lower(email) = v_email
  limit 1;

  if v_existing_profile = 'approved' then
    return jsonb_build_object(
      'ok', false,
      'message', 'An approved account with this email already exists. Please sign in through the Member Portal.'
    );
  end if;

  if v_existing_profile = 'pending' then
    return jsonb_build_object(
      'ok', false,
      'message', 'A request with this email has already been submitted and is awaiting administrator confirmation.'
    );
  end if;

  select status into v_existing_req
  from public.membership_requests
  where lower(email) = v_email
  order by submitted_at desc
  limit 1;

  if v_existing_req = 'pending' then
    return jsonb_build_object(
      'ok', false,
      'message', 'Your membership request has already been sent and is waiting for administrator confirmation.'
    );
  end if;

  if v_existing_req = 'approved' then
    return jsonb_build_object(
      'ok', false,
      'message', 'Your membership request was already approved. Check your email to set your password or sign in via the Member Portal.'
    );
  end if;

  insert into public.membership_requests (
    full_name, email, department, year_of_study, track_interest, goals, status
  )
  values (
    v_name,
    v_email,
    coalesce(nullif(trim(p_department), ''), 'Computer Engineering'),
    coalesce(nullif(trim(p_year_of_study), ''), 'Year 1'),
    coalesce(nullif(trim(p_track_interest), ''), 'Tutorials & Workshops'),
    coalesce(trim(p_goals), ''),
    'pending'
  );

  return jsonb_build_object(
    'ok', true,
    'message', 'Your request has been sent to the club administrator for confirmation.'
  );
end;
$$;

revoke all on function public.submit_membership_request(text, text, text, text, text, text) from public;
grant execute on function public.submit_membership_request(text, text, text, text, text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. PUBLIC CORE TEAM ROSTER (Exposes ONLY Core Team publicly, never members)
-- -----------------------------------------------------------------------------
create table if not exists public.core_team_entries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  department text not null,
  initials text not null,
  created_at timestamptz not null default now()
);

alter table public.core_team_entries enable row level security;

drop policy if exists "Public can view core_team_entries" on public.core_team_entries;
create policy "Public can view core_team_entries"
  on public.core_team_entries for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins insert core_team_entries" on public.core_team_entries;
create policy "Admins insert core_team_entries"
  on public.core_team_entries for insert
  to authenticated
  with check (private.is_admin());

drop policy if exists "Admins update core_team_entries" on public.core_team_entries;
create policy "Admins update core_team_entries"
  on public.core_team_entries for update
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists "Admins delete core_team_entries" on public.core_team_entries;
create policy "Admins delete core_team_entries"
  on public.core_team_entries for delete
  to authenticated
  using (private.is_admin());

create or replace function public.get_public_core_team()
returns table (
  id text,
  name text,
  role text,
  department text,
  initials text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id::text,
    c.name,
    c.role,
    c.department,
    c.initials
  from public.core_team_entries c
  union all
  select
    'core-acc-' || p.id::text as id,
    p.full_name as name,
    coalesce(nullif(p.core_title, ''), 'Core Team Facilitator') as role,
    p.department,
    upper(left(p.full_name, 1) || coalesce(nullif(left(split_part(p.full_name, ' ', 2), 1), ''), left(p.full_name, 1))) as initials
  from public.profiles p
  where p.status = 'approved'
    and p.role = 'core'
    and not exists (
      select 1 from public.core_team_entries c2
      where lower(c2.name) = lower(p.full_name)
    );
$$;

revoke all on function public.get_public_core_team() from public;
grant execute on function public.get_public_core_team() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. SESSIONS & QR ATTENDANCE
-- -----------------------------------------------------------------------------
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  date_label text not null,
  location text not null,
  qr_token text not null unique,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  unique(session_id, member_id)
);

create index if not exists idx_attendance_member_id on public.attendance (member_id);
create index if not exists idx_attendance_session_id on public.attendance (session_id);

alter table public.sessions enable row level security;
alter table public.attendance enable row level security;

drop policy if exists "Approved users view sessions" on public.sessions;
drop policy if exists "Core or Admin view sessions" on public.sessions;
create policy "Core or Admin view sessions"
  on public.sessions for select
  to authenticated
  using (private.is_core_or_admin());

drop policy if exists "Core or Admin insert sessions" on public.sessions;
create policy "Core or Admin insert sessions"
  on public.sessions for insert
  to authenticated
  with check (private.is_core_or_admin());

drop policy if exists "Core or Admin update sessions" on public.sessions;
create policy "Core or Admin update sessions"
  on public.sessions for update
  to authenticated
  using (private.is_core_or_admin())
  with check (private.is_core_or_admin());

drop policy if exists "Core or Admin delete sessions" on public.sessions;
create policy "Core or Admin delete sessions"
  on public.sessions for delete
  to authenticated
  using (private.is_core_or_admin());

drop policy if exists "Members view own attendance or admin views all" on public.attendance;
create policy "Members view own attendance or admin views all"
  on public.attendance for select
  to authenticated
  using (member_id = (select auth.uid()) or private.is_admin());

create or replace function public.get_my_attendance()
returns table (
  id uuid,
  session_id uuid,
  session_title text,
  checked_in_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.id,
    a.session_id,
    coalesce(s.title, 'Club Session') as session_title,
    a.checked_in_at
  from public.attendance a
  left join public.sessions s on s.id = a.session_id
  where a.member_id = (select auth.uid())
  order by a.checked_in_at desc;
$$;

revoke all on function public.get_my_attendance() from public, anon;
grant execute on function public.get_my_attendance() to authenticated;

create or replace function public.check_in_with_qr(raw_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status text;
  v_session public.sessions%rowtype;
  v_clean text := upper(trim(raw_token));
  v_count int;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'message', 'Please sign in to your Member Portal first.');
  end if;

  select status into v_status from public.profiles where id = v_uid;
  if v_status is null then
    return jsonb_build_object('ok', false, 'message', 'Profile not found.');
  end if;
  if v_status <> 'approved' then
    return jsonb_build_object('ok', false, 'message', 'Your account is pending admin approval before you can check in.');
  end if;

  select * into v_session from public.sessions where upper(qr_token) = v_clean;
  if not found then
    return jsonb_build_object('ok', false, 'message', format('Unrecognised session QR code ("%s").', v_clean));
  end if;
  if not v_session.active then
    return jsonb_build_object('ok', false, 'message', format('Check-in for "%s" is currently closed.', v_session.title));
  end if;

  insert into public.attendance (session_id, member_id)
  values (v_session.id, v_uid)
  on conflict (session_id, member_id) do nothing;

  select count(*) into v_count from public.attendance where member_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'message', format('Marked present for "%s"! Total sessions attended: %s.', v_session.title, v_count),
    'session_id', v_session.id,
    'session_title', v_session.title,
    'total_count', v_count
  );
end;
$$;

revoke all on function public.check_in_with_qr(text) from public, anon;
grant execute on function public.check_in_with_qr(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. CONTENT TABLES (Blog, Tutorials, Events, Journal Club, Tutorial Progress)
-- -----------------------------------------------------------------------------
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  published_date text not null,
  read_time text not null default '4 min read',
  author text not null,
  role text not null,
  excerpt text not null,
  body jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.tutorials (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  metadata text not null,
  category text not null,
  series text not null,
  session_label text not null,
  summary text not null,
  slides jsonb not null default '[]'::jsonb,
  concept_check jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  date_label text not null,
  location text not null,
  track text not null,
  description text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  paper text not null,
  date_label text not null,
  presenter text not null,
  summary text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.tutorial_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  tutorial_slug text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, tutorial_slug)
);

alter table public.blog_posts enable row level security;
alter table public.tutorials enable row level security;
alter table public.events enable row level security;
alter table public.journal_entries enable row level security;
alter table public.tutorial_progress enable row level security;

create policy "Public read blog_posts" on public.blog_posts for select to anon, authenticated using (true);
create policy "Core/Admin insert blog_posts" on public.blog_posts for insert to authenticated with check (private.is_core_or_admin());
create policy "Core/Admin update blog_posts" on public.blog_posts for update to authenticated using (private.is_core_or_admin()) with check (private.is_core_or_admin());
create policy "Core/Admin delete blog_posts" on public.blog_posts for delete to authenticated using (private.is_core_or_admin());

create policy "Public read tutorials" on public.tutorials for select to anon, authenticated using (true);
create policy "Core/Admin insert tutorials" on public.tutorials for insert to authenticated with check (private.is_core_or_admin());
create policy "Core/Admin update tutorials" on public.tutorials for update to authenticated using (private.is_core_or_admin()) with check (private.is_core_or_admin());
create policy "Core/Admin delete tutorials" on public.tutorials for delete to authenticated using (private.is_core_or_admin());

create policy "Public read events" on public.events for select to anon, authenticated using (true);
create policy "Core/Admin insert events" on public.events for insert to authenticated with check (private.is_core_or_admin());
create policy "Core/Admin update events" on public.events for update to authenticated using (private.is_core_or_admin()) with check (private.is_core_or_admin());
create policy "Core/Admin delete events" on public.events for delete to authenticated using (private.is_core_or_admin());

create policy "Public read journal_entries" on public.journal_entries for select to anon, authenticated using (true);
create policy "Core/Admin insert journal_entries" on public.journal_entries for insert to authenticated with check (private.is_core_or_admin());
create policy "Core/Admin update journal_entries" on public.journal_entries for update to authenticated using (private.is_core_or_admin()) with check (private.is_core_or_admin());
create policy "Core/Admin delete journal_entries" on public.journal_entries for delete to authenticated using (private.is_core_or_admin());

create policy "Users select own tutorial_progress" on public.tutorial_progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own tutorial_progress" on public.tutorial_progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users delete own tutorial_progress" on public.tutorial_progress for delete to authenticated using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 5. LIVE QUIZ ARENA TABLES (Blooket-style Quizzes + Realtime)
-- -----------------------------------------------------------------------------
create table if not exists public.quiz_sets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  topic text not null,
  description text not null,
  questions jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_games (
  pin text primary key,
  set_id uuid references public.quiz_sets(id) on delete set null,
  set_title text not null,
  mode text not null check (mode in ('classic', 'gold-quest', 'crypto-hack')),
  duration_seconds int not null default 180,
  current_question_index int not null default 0,
  question_started_at timestamptz,
  question_count int not null default 0,
  question_durations jsonb not null default '[]'::jsonb,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  host_id uuid references auth.users(id),
  host_name text not null default 'FET Host',
  activity_feed jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz
);

create table if not exists public.quiz_players (
  id uuid primary key default gen_random_uuid(),
  pin text not null references public.quiz_games(pin) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  nickname text not null,
  avatar text not null,
  score int not null default 0,
  correct_count int not null default 0,
  answered_count int not null default 0,
  streak int not null default 0,
  shielded boolean not null default false,
  is_bot boolean not null default false,
  joined_at timestamptz not null default now(),
  unique(pin, nickname)
);

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  pin text not null references public.quiz_games(pin) on delete cascade,
  player_id uuid not null references public.quiz_players(id) on delete cascade,
  question_index int not null,
  is_correct boolean not null,
  elapsed_ms int not null,
  answer_order int not null default 1,
  points_awarded int not null default 0,
  bonus_claimed boolean not null default false,
  answered_at timestamptz not null default now(),
  unique(pin, player_id, question_index)
);

create table if not exists private.quiz_player_tokens (
  player_id uuid primary key references public.quiz_players(id) on delete cascade,
  secret uuid not null default gen_random_uuid()
);

create index if not exists idx_quiz_players_pin on public.quiz_players (pin);
create index if not exists idx_quiz_answers_pin_q on public.quiz_answers (pin, question_index);

alter table public.quiz_sets enable row level security;
alter table public.quiz_games enable row level security;
alter table public.quiz_players enable row level security;
alter table public.quiz_answers enable row level security;

create policy "Anyone reads quiz_answers" on public.quiz_answers for select to anon, authenticated using (true);

drop policy if exists "Anyone reads quiz_sets" on public.quiz_sets;
drop policy if exists "Core or Admin reads raw quiz_sets" on public.quiz_sets;
create policy "Core or Admin reads raw quiz_sets" on public.quiz_sets for select to authenticated using (private.is_core_or_admin());
create policy "Core/Admin insert quiz_sets" on public.quiz_sets for insert to authenticated with check (private.is_core_or_admin());
create policy "Core/Admin update quiz_sets" on public.quiz_sets for update to authenticated using (private.is_core_or_admin()) with check (private.is_core_or_admin());
create policy "Core/Admin delete quiz_sets" on public.quiz_sets for delete to authenticated using (private.is_core_or_admin());

create policy "Anyone reads quiz_games" on public.quiz_games for select to anon, authenticated using (true);
create policy "Core/Admin insert quiz_games" on public.quiz_games for insert to authenticated with check (private.is_core_or_admin());
drop policy if exists "Core/Admin or active game update quiz_games" on public.quiz_games;
create policy "Core/Admin update quiz_games" on public.quiz_games for update to authenticated
  using (private.is_core_or_admin())
  with check (private.is_core_or_admin());
create policy "Core/Admin delete quiz_games" on public.quiz_games for delete to authenticated using (private.is_core_or_admin());

create policy "Anyone reads quiz_players" on public.quiz_players for select to anon, authenticated using (true);
drop policy if exists "Join active quiz lobby" on public.quiz_players;
create policy "Core/Admin insert quiz_players" on public.quiz_players for insert to authenticated
  with check (private.is_core_or_admin());
drop policy if exists "Update score during live quiz" on public.quiz_players;
create policy "Core/Admin update quiz_players" on public.quiz_players for update to authenticated
  using (private.is_core_or_admin())
  with check (private.is_core_or_admin());
create policy "Core/Admin delete quiz_players" on public.quiz_players for delete to authenticated using (private.is_core_or_admin());

create or replace function public.get_public_quiz_sets()
returns table (
  id uuid,
  title text,
  topic text,
  description text,
  questions jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    qs.id,
    qs.title,
    qs.topic,
    qs.description,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', coalesce(q->>'id', ''),
          'prompt', coalesce(q->>'prompt', ''),
          'options', coalesce(q->'options', '[]'::jsonb),
          'timeLimitSeconds', greatest(5, coalesce((q->>'timeLimitSeconds')::int, 20))
        )
      )
      from jsonb_array_elements(qs.questions) as q
    ), '[]'::jsonb) as questions
  from public.quiz_sets qs
  order by qs.created_at desc;
$$;

revoke all on function public.get_public_quiz_sets() from public;
grant execute on function public.get_public_quiz_sets() to anon, authenticated;

create or replace function public.join_quiz_game(
  p_pin text,
  p_nickname text,
  p_avatar text,
  p_player_secret uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_pin text := trim(coalesce(p_pin, ''));
  v_nick text := left(trim(coalesce(p_nickname, '')), 20);
  v_avatar text := coalesce(nullif(trim(p_avatar), ''), '🤖');
  v_uid uuid := (select auth.uid());
  v_game public.quiz_games%rowtype;
  v_existing public.quiz_players%rowtype;
  v_existing_secret uuid;
  v_new_id uuid;
  v_new_secret uuid;
  v_feed_msg text;
begin
  if v_pin = '' then
    return jsonb_build_object('ok', false, 'message', 'Please enter a Game ID.');
  end if;

  if length(v_nick) = 0 then
    return jsonb_build_object('ok', false, 'message', 'Please enter a nickname to join.');
  end if;

  select * into v_game from public.quiz_games where pin = v_pin;
  if not found then
    return jsonb_build_object('ok', false, 'message', format('No live quiz game found with Game ID "%s".', v_pin));
  end if;

  if v_game.status = 'finished' then
    return jsonb_build_object('ok', false, 'message', format('Game #%s has already ended.', v_pin));
  end if;

  select * into v_existing
  from public.quiz_players
  where pin = v_pin and lower(nickname) = lower(v_nick)
  limit 1;

  if found then
    select secret into v_existing_secret from private.quiz_player_tokens where player_id = v_existing.id;
    if (v_existing.user_id is not null and v_existing.user_id = v_uid)
       or (p_player_secret is not null and v_existing_secret = p_player_secret) then
      return jsonb_build_object(
        'ok', true,
        'rejoined', true,
        'message', format('Rejoined Game #%s as %s.', v_pin, v_existing.nickname),
        'player_id', v_existing.id,
        'player_secret', v_existing_secret
      );
    else
      return jsonb_build_object(
        'ok', false,
        'message', format('Nickname "%s" is already taken in Game #%s. Please choose another nickname.', v_existing.nickname, v_pin)
      );
    end if;
  end if;

  insert into public.quiz_players (
    pin, user_id, nickname, avatar, score, correct_count, answered_count, streak, shielded, is_bot
  )
  values (
    v_pin, v_uid, v_nick, v_avatar, 0, 0, 0, 0, false, false
  )
  returning id into v_new_id;

  insert into private.quiz_player_tokens (player_id)
  values (v_new_id)
  returning secret into v_new_secret;

  v_feed_msg := format('%s %s joined the lobby', v_avatar, v_nick);
  update public.quiz_games
  set activity_feed = (
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    from (
      select elem from jsonb_array_elements(to_jsonb(v_feed_msg) || coalesce(activity_feed, '[]'::jsonb)) with ordinality as t(elem, ord)
      where ord <= 14
    ) sub
  )
  where pin = v_pin;

  return jsonb_build_object(
    'ok', true,
    'rejoined', false,
    'message', format('Joined Game #%s!', v_pin),
    'player_id', v_new_id,
    'player_secret', v_new_secret
  );
end;
$$;

revoke all on function public.join_quiz_game(text, text, text, uuid) from public;
grant execute on function public.join_quiz_game(text, text, text, uuid) to anon, authenticated;

create or replace function public.submit_quiz_answer(
  p_pin text,
  p_player_id uuid,
  p_question_index int,
  p_chosen_index int,
  p_player_secret uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_uid uuid := (select auth.uid());
  v_game public.quiz_games%rowtype;
  v_player public.quiz_players%rowtype;
  v_token_secret uuid;
  v_existing public.quiz_answers%rowtype;
  v_question jsonb;
  v_correct_idx int;
  v_explanation text;
  v_is_correct boolean;
  v_duration_sec int;
  v_duration_ms int;
  v_elapsed_ms int;
  v_answer_order int;
  v_correct_order int;
  v_total_players int;
  v_next_streak int;
  v_time_ratio numeric;
  v_speed_pts int;
  v_order_pts int;
  v_streak_bonus int;
  v_points int := 0;
  v_feed_msg text;
begin
  select * into v_game from public.quiz_games where pin = trim(p_pin);
  if not found or v_game.status <> 'playing' then
    return jsonb_build_object('ok', false, 'message', 'This quiz is not currently active.');
  end if;

  if v_game.current_question_index <> p_question_index then
    return jsonb_build_object(
      'ok', false,
      'stale', true,
      'message', 'Time expired for this question.'
    );
  end if;

  select * into v_player from public.quiz_players where id = p_player_id and pin = v_game.pin;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Player not found in this room.');
  end if;

  if v_player.is_bot then
    if not private.is_core_or_admin() then
      return jsonb_build_object('ok', false, 'message', 'Only the quiz host can submit bot answers.');
    end if;
  else
    select secret into v_token_secret from private.quiz_player_tokens where player_id = v_player.id;
    if not (
      (p_player_secret is not null and v_token_secret = p_player_secret)
      or (v_player.user_id is not null and v_player.user_id = v_uid)
    ) then
      return jsonb_build_object('ok', false, 'message', 'Unauthorised player session.');
    end if;
  end if;

  select (qs.questions->p_question_index) into v_question
  from public.quiz_sets qs
  where qs.id = v_game.set_id;

  if v_question is null then
    return jsonb_build_object('ok', false, 'message', 'Question not found in quiz set.');
  end if;

  v_correct_idx := coalesce((v_question->>'correctIndex')::int, 0);
  v_explanation := coalesce(v_question->>'explanation', '');

  select * into v_existing
  from public.quiz_answers
  where pin = v_game.pin and player_id = p_player_id and question_index = p_question_index;

  if v_existing.id is not null then
    return jsonb_build_object(
      'ok', true,
      'already_answered', true,
      'is_correct', v_existing.is_correct,
      'correct_index', v_correct_idx,
      'explanation', v_explanation,
      'points_awarded', v_existing.points_awarded,
      'answer_order', v_existing.answer_order,
      'elapsed_ms', v_existing.elapsed_ms
    );
  end if;

  v_is_correct := (p_chosen_index = v_correct_idx);

  v_duration_sec := greatest(5, coalesce((v_game.question_durations->>p_question_index)::int, 20));
  v_duration_ms := v_duration_sec * 1000;
  v_elapsed_ms := greatest(
    0,
    least(
      v_duration_ms,
      floor(extract(epoch from (now() - coalesce(v_game.question_started_at, v_game.started_at, now()))) * 1000)::int
    )
  );

  select count(*)::int + 1 into v_answer_order
  from public.quiz_answers
  where pin = v_game.pin and question_index = p_question_index;

  select greatest(count(*)::int, 1) into v_total_players
  from public.quiz_players
  where pin = v_game.pin;

  if v_is_correct then
    select count(*)::int + 1 into v_correct_order
    from public.quiz_answers
    where pin = v_game.pin and question_index = p_question_index and is_correct = true;

    v_next_streak := v_player.streak + 1;
    v_time_ratio := greatest(0::numeric, least(1::numeric, (v_duration_ms - v_elapsed_ms)::numeric / v_duration_ms::numeric));
    v_speed_pts := floor(500 * v_time_ratio)::int;
    v_order_pts := floor(
      500 * (1::numeric - (least(v_correct_order, v_total_players) - 1)::numeric / v_total_players::numeric)
    )::int;
    v_streak_bonus := case
      when v_game.mode = 'classic' and v_next_streak >= 2 then least((v_next_streak - 1) * 50, 150)
      else 0
    end;
    v_points := 200 + v_speed_pts + v_order_pts + v_streak_bonus;
  else
    v_correct_order := 0;
    v_next_streak := 0;
    v_points := 0;
  end if;

  insert into public.quiz_answers (
    pin, player_id, question_index, is_correct, elapsed_ms, answer_order, points_awarded
  )
  values (
    v_game.pin, p_player_id, p_question_index, v_is_correct, v_elapsed_ms, v_answer_order, v_points
  );

  update public.quiz_players
  set answered_count = answered_count + 1,
      correct_count = correct_count + case when v_is_correct then 1 else 0 end,
      streak = v_next_streak,
      score = score + v_points
  where id = p_player_id;

  if v_is_correct and v_correct_order = 1 then
    v_feed_msg := format('⚡ %s %s answered Q%s fastest (+%s)', v_player.avatar, v_player.nickname, p_question_index + 1, v_points);
    update public.quiz_games
    set activity_feed = (to_jsonb(v_feed_msg) || coalesce(activity_feed, '[]'::jsonb))
    where pin = v_game.pin;
  end if;

  return jsonb_build_object(
    'ok', true,
    'is_correct', v_is_correct,
    'correct_index', v_correct_idx,
    'explanation', v_explanation,
    'points_awarded', v_points,
    'answer_order', v_answer_order,
    'correct_order', v_correct_order,
    'elapsed_ms', v_elapsed_ms
  );
end;
$$;

revoke all on function public.submit_quiz_answer(text, uuid, int, int, uuid) from public;
grant execute on function public.submit_quiz_answer(text, uuid, int, int, uuid) to anon, authenticated;

create or replace function public.apply_quiz_bonus(
  p_pin text,
  p_player_id uuid,
  p_question_index int,
  p_action text,
  p_amount int default null,
  p_target_player_id uuid default null,
  p_player_secret uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_uid uuid := (select auth.uid());
  v_game public.quiz_games%rowtype;
  v_player public.quiz_players%rowtype;
  v_target public.quiz_players%rowtype;
  v_answer public.quiz_answers%rowtype;
  v_token_secret uuid;
  v_amt int;
  v_delta int := 0;
  v_summary text := '';
  v_feed_msg text := '';
begin
  select * into v_game from public.quiz_games where pin = trim(p_pin);
  if not found or v_game.status <> 'playing' then
    return jsonb_build_object('ok', false, 'summary', 'Game is not active.', 'delta', 0);
  end if;

  select * into v_player from public.quiz_players where id = p_player_id and pin = v_game.pin for update;
  if not found then
    return jsonb_build_object('ok', false, 'summary', 'Player not found.', 'delta', 0);
  end if;

  select secret into v_token_secret from private.quiz_player_tokens where player_id = v_player.id;
  if not (
    (p_player_secret is not null and v_token_secret = p_player_secret)
    or (v_player.user_id is not null and v_player.user_id = v_uid)
  ) then
    return jsonb_build_object('ok', false, 'summary', 'Unauthorised player session.', 'delta', 0);
  end if;

  select * into v_answer
  from public.quiz_answers
  where pin = v_game.pin
    and player_id = p_player_id
    and question_index = p_question_index
    and is_correct = true
    and bonus_claimed = false
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'summary', 'Bonus already claimed or answer was incorrect.', 'delta', 0);
  end if;

  update public.quiz_answers set bonus_claimed = true where id = v_answer.id;

  if v_game.mode = 'gold-quest' then
    if p_action = 'gain' then
      v_amt := case when p_amount in (120, 150, 180, 250) then p_amount else 150 end;
      update public.quiz_players set score = score + v_amt where id = v_player.id;
      v_delta := v_amt;
      v_summary := format('Found +%s gold!', v_amt);
      v_feed_msg := format('%s %s found +%s gold', v_player.avatar, v_player.nickname, v_amt);
    elsif p_action = 'double' then
      v_delta := greatest(200, v_player.score * 2) - v_player.score;
      update public.quiz_players set score = greatest(200, score * 2) where id = v_player.id;
      v_summary := 'Your gold stash doubled!';
      v_feed_msg := format('%s %s doubled their gold!', v_player.avatar, v_player.nickname);
    elsif p_action = 'steal' then
      select * into v_target
      from public.quiz_players
      where pin = v_game.pin and id <> v_player.id and score > 0
      order by score desc
      limit 1
      for update;

      if found then
        v_amt := greatest(50, round(v_target.score * 0.25)::int);
        update public.quiz_players set score = score + v_amt where id = v_player.id;
        update public.quiz_players set score = greatest(0, score - v_amt) where id = v_target.id;
        v_delta := v_amt;
        v_summary := format('Stole %s gold from %s!', v_amt, v_target.nickname);
        v_feed_msg := format('%s %s stole %s gold from %s', v_player.avatar, v_player.nickname, v_amt, v_target.nickname);
      else
        update public.quiz_players set score = score + 150 where id = v_player.id;
        v_delta := 150;
        v_summary := 'No rival gold to steal — found +150 gold instead!';
        v_feed_msg := format('%s %s found +150 gold', v_player.avatar, v_player.nickname);
      end if;
    elsif p_action = 'swap' then
      select * into v_target
      from public.quiz_players
      where pin = v_game.pin and id <> v_player.id
      order by score desc
      limit 1
      for update;

      if found then
        update public.quiz_players set score = v_target.score where id = v_player.id;
        update public.quiz_players set score = v_player.score where id = v_target.id;
        v_delta := v_target.score - v_player.score;
        v_summary := format('Swapped gold totals with %s!', v_target.nickname);
        v_feed_msg := format('%s %s swapped gold with %s!', v_player.avatar, v_player.nickname, v_target.nickname);
      else
        v_summary := 'No rival to swap with right now.';
      end if;
    else
      v_summary := 'Empty chest — keep answering!';
      v_feed_msg := format('%s %s opened an empty chest', v_player.avatar, v_player.nickname);
    end if;

  elsif v_game.mode = 'crypto-hack' then
    if p_action = 'mine' then
      v_delta := 180;
      update public.quiz_players set score = score + 180 where id = v_player.id;
      v_summary := 'Mined +180 FET-Coin!';
      v_feed_msg := format('%s %s mined +180 FET-Coin', v_player.avatar, v_player.nickname);
    elsif p_action = 'shield' then
      v_delta := 90;
      update public.quiz_players set score = score + 90, shielded = true where id = v_player.id;
      v_summary := 'Firewall Shield activated (+90 FET-Coin bonus)!';
      v_feed_msg := format('%s %s upgraded their Firewall', v_player.avatar, v_player.nickname);
    elsif p_action = 'hack' then
      if p_target_player_id is not null then
        select * into v_target
        from public.quiz_players
        where id = p_target_player_id and pin = v_game.pin and id <> v_player.id
        for update;
      end if;

      if v_target.id is null or v_target.score <= 0 then
        select * into v_target
        from public.quiz_players
        where pin = v_game.pin and id <> v_player.id and score > 0
        order by score desc
        limit 1
        for update;
      end if;

      if v_target.id is null or v_target.score <= 0 then
        v_delta := 140;
        update public.quiz_players set score = score + 140 where id = v_player.id;
        v_summary := 'No targets with coins yet — mined +140 FET-Coin instead!';
      elsif v_target.shielded then
        v_delta := 60;
        update public.quiz_players set shielded = false where id = v_target.id;
        update public.quiz_players set score = score + 60 where id = v_player.id;
        v_summary := format('%s''s Firewall blocked the full hack! Consolation +60 FET-Coin.', v_target.nickname);
        v_feed_msg := format('%s''s Firewall blocked %s''s hack', v_target.nickname, v_player.nickname);
      else
        v_delta := greatest(60, round(v_target.score * 0.3)::int);
        update public.quiz_players set score = score + v_delta where id = v_player.id;
        update public.quiz_players set score = greatest(0, score - v_delta) where id = v_target.id;
        v_summary := format('Hacked %s for +%s FET-Coin!', v_target.nickname, v_delta);
        v_feed_msg := format('%s %s hacked %s (+%s)', v_player.avatar, v_player.nickname, v_target.nickname, v_delta);
      end if;
    end if;
  end if;

  if v_feed_msg <> '' then
    update public.quiz_games
    set activity_feed = (
      select coalesce(jsonb_agg(elem), '[]'::jsonb)
      from (
        select elem from jsonb_array_elements(to_jsonb(v_feed_msg) || coalesce(activity_feed, '[]'::jsonb)) with ordinality as t(elem, ord)
        where ord <= 14
      ) sub
    )
    where pin = v_game.pin;
  end if;

  return jsonb_build_object('ok', true, 'summary', v_summary, 'delta', v_delta);
end;
$$;

revoke all on function public.apply_quiz_bonus(text, uuid, int, text, int, uuid, uuid) from public;
grant execute on function public.apply_quiz_bonus(text, uuid, int, text, int, uuid, uuid) to anon, authenticated;

create or replace function public.tick_quiz_bots(p_pin text)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_game public.quiz_games%rowtype;
  v_bot public.quiz_players%rowtype;
  v_question jsonb;
  v_correct_idx int;
  v_chosen_idx int;
begin
  if not private.is_core_or_admin() then
    return;
  end if;

  select * into v_game from public.quiz_games where pin = trim(p_pin);
  if not found or v_game.status <> 'playing' then
    return;
  end if;

  if now() < coalesce(v_game.question_started_at, v_game.started_at, now()) + interval '2 seconds' then
    return;
  end if;

  select p.* into v_bot
  from public.quiz_players p
  where p.pin = v_game.pin
    and p.is_bot = true
    and not exists (
      select 1 from public.quiz_answers a
      where a.pin = v_game.pin and a.player_id = p.id and a.question_index = v_game.current_question_index
    )
  order by random()
  limit 1;

  if not found then
    return;
  end if;

  select (qs.questions->v_game.current_question_index) into v_question
  from public.quiz_sets qs where qs.id = v_game.set_id;

  v_correct_idx := coalesce((v_question->>'correctIndex')::int, 0);
  if random() > 0.25 then
    v_chosen_idx := v_correct_idx;
  else
    v_chosen_idx := (v_correct_idx + 1) % 4;
  end if;

  perform public.submit_quiz_answer(v_game.pin, v_bot.id, v_game.current_question_index, v_chosen_idx, null);
end;
$$;

revoke all on function public.tick_quiz_bots(text) from public, anon;
grant execute on function public.tick_quiz_bots(text) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.quiz_games;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.quiz_players;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.quiz_answers;
exception when duplicate_object then null;
end $$;

-- -----------------------------------------------------------------------------
-- 6. PRIVATE DONATIONS & CONTRIBUTIONS (Admin-only reads; public pledge RPC)
-- -----------------------------------------------------------------------------
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_name text not null,
  email text,
  phone text,
  amount numeric(12,2) not null default 0 check (amount >= 0),
  currency text not null default 'XAF' check (currency in ('XAF', 'USD', 'EUR', 'GBP')),
  method text not null default 'orange_money' check (
    method in ('fapshi', 'mtn_momo', 'orange_money', 'international_remit', 'in_kind', 'other')
  ),
  contribution_type text not null default 'monetary' check (
    contribution_type in ('monetary', 'equipment', 'sponsorship', 'code_content')
  ),
  transaction_ref text,
  external_id text unique,
  message text,
  status text not null default 'pending' check (status in ('pending', 'verified', 'declined')),
  created_at timestamptz not null default now(),
  verified_at timestamptz
);

create index if not exists idx_donations_status_created on public.donations (status, created_at desc);

alter table public.donations enable row level security;

drop policy if exists "Admins select all donations" on public.donations;
create policy "Admins select all donations"
  on public.donations for select
  to authenticated
  using (private.is_admin());

drop policy if exists "Admins update donations" on public.donations;
create policy "Admins update donations"
  on public.donations for update
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists "Admins delete donations" on public.donations;
create policy "Admins delete donations"
  on public.donations for delete
  to authenticated
  using (private.is_admin());

create or replace function public.submit_donation_pledge(
  p_donor_name text,
  p_email text default null,
  p_phone text default null,
  p_amount numeric default 0,
  p_currency text default 'XAF',
  p_method text default 'orange_money',
  p_contribution_type text default 'monetary',
  p_transaction_ref text default null,
  p_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(trim(coalesce(p_donor_name, '')), 120);
  v_email text := nullif(left(lower(trim(coalesce(p_email, ''))), 160), '');
  v_phone text := nullif(left(trim(coalesce(p_phone, '')), 40), '');
  v_amount numeric := greatest(0, coalesce(p_amount, 0));
  v_currency text := upper(trim(coalesce(p_currency, 'XAF')));
  v_method text := lower(trim(coalesce(p_method, 'orange_money')));
  v_type text := lower(trim(coalesce(p_contribution_type, 'monetary')));
  v_ref text := nullif(left(trim(coalesce(p_transaction_ref, '')), 120), '');
  v_msg text := nullif(left(trim(coalesce(p_message, '')), 1000), '');
  v_id uuid;
begin
  if length(v_name) < 2 then
    return jsonb_build_object('ok', false, 'message', 'Please enter your name (or "Anonymous").');
  end if;

  if v_currency not in ('XAF', 'USD', 'EUR', 'GBP') then
    v_currency := 'XAF';
  end if;

  if v_method not in ('fapshi', 'mtn_momo', 'orange_money', 'international_remit', 'in_kind', 'other') then
    v_method := 'other';
  end if;

  if v_type not in ('monetary', 'equipment', 'sponsorship', 'code_content') then
    v_type := 'monetary';
  end if;

  if v_type = 'monetary' and v_amount <= 0 then
    return jsonb_build_object('ok', false, 'message', 'Please enter a valid contribution amount.');
  end if;

  insert into public.donations (
    donor_name, email, phone, amount, currency, method, contribution_type, transaction_ref, message, status
  )
  values (
    v_name, v_email, v_phone, v_amount, v_currency, v_method, v_type, v_ref, v_msg, 'pending'
  )
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'message', 'Thank you! Your contribution has been logged privately for our treasurer to verify.'
  );
end;
$$;

revoke all on function public.submit_donation_pledge(text, text, text, numeric, text, text, text, text, text) from public;
grant execute on function public.submit_donation_pledge(text, text, text, numeric, text, text, text, text, text) to anon, authenticated;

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
create policy "Users insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id or private.is_admin());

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
create policy "Approved users view sessions"
  on public.sessions for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.status = 'approved'
    )
    or private.is_admin()
  );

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
  answered_at timestamptz not null default now(),
  unique(pin, player_id, question_index)
);

create index if not exists idx_quiz_players_pin on public.quiz_players (pin);
create index if not exists idx_quiz_answers_pin_q on public.quiz_answers (pin, question_index);

alter table public.quiz_sets enable row level security;
alter table public.quiz_games enable row level security;
alter table public.quiz_players enable row level security;
alter table public.quiz_answers enable row level security;

create policy "Anyone reads quiz_answers" on public.quiz_answers for select to anon, authenticated using (true);

create policy "Anyone reads quiz_sets" on public.quiz_sets for select to anon, authenticated using (true);
create policy "Core/Admin insert quiz_sets" on public.quiz_sets for insert to authenticated with check (private.is_core_or_admin());
create policy "Core/Admin update quiz_sets" on public.quiz_sets for update to authenticated using (private.is_core_or_admin()) with check (private.is_core_or_admin());
create policy "Core/Admin delete quiz_sets" on public.quiz_sets for delete to authenticated using (private.is_core_or_admin());

create policy "Anyone reads quiz_games" on public.quiz_games for select to anon, authenticated using (true);
create policy "Core/Admin insert quiz_games" on public.quiz_games for insert to authenticated with check (private.is_core_or_admin());
create policy "Core/Admin or active game update quiz_games" on public.quiz_games for update to anon, authenticated
  using (private.is_core_or_admin() or status in ('waiting', 'playing'))
  with check (private.is_core_or_admin() or status in ('waiting', 'playing', 'finished'));
create policy "Core/Admin delete quiz_games" on public.quiz_games for delete to authenticated using (private.is_core_or_admin());

create policy "Anyone reads quiz_players" on public.quiz_players for select to anon, authenticated using (true);
create policy "Join active quiz lobby" on public.quiz_players for insert to anon, authenticated
  with check (
    length(trim(nickname)) > 0
    and exists (
      select 1 from public.quiz_games g
      where g.pin = quiz_players.pin and g.status in ('waiting', 'playing')
    )
  );
create policy "Update score during live quiz" on public.quiz_players for update to anon, authenticated
  using (
    exists (
      select 1 from public.quiz_games g
      where g.pin = quiz_players.pin and g.status = 'playing'
    )
  )
  with check (
    exists (
      select 1 from public.quiz_games g
      where g.pin = quiz_players.pin and g.status = 'playing'
    )
  );
create policy "Core/Admin delete quiz_players" on public.quiz_players for delete to authenticated using (private.is_core_or_admin());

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

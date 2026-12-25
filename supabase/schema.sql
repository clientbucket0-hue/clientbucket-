-- ============================================================================
-- ClientBucket Supabase Schema + Row Level Security (RLS) + Storage Policies
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function to keep updated_at fresh on every update
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (user preferences & account settings)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'ClientBucket Member',
  email text not null default '',
  role text not null default 'user'
    check (role in ('user', 'admin')),
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'ml', 'hi')),
  preferred_surface text not null default 'mix'
    check (preferred_surface in ('mix', 'sand', 'paper', 'lilac', 'custom')),
  age_confirmed_over_12 boolean not null default false,
  country text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists role text not null default 'user'
    check (role in ('user', 'admin'));

create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and coalesce(auth.role(), '') not in ('', 'service_role')
  then
    raise exception 'Only administrators can change account roles.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_profiles_protect_role on public.profiles;
create trigger trg_profiles_protect_role
  before update on public.profiles
  for each row execute function public.prevent_profile_role_change();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id and role = 'user');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

-- ----------------------------------------------------------------------------
-- 2. stores (seller storefronts on Shop Street)
-- ----------------------------------------------------------------------------
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  owner_name text not null default 'Seller',
  name text not null check (char_length(name) between 2 and 100),
  tagline text not null check (char_length(tagline) between 2 and 200),
  description text not null check (char_length(description) between 4 and 1500),
  category text not null,
  country text not null,
  region text,
  image_url text,
  accent_color text default '#5a432c',
  interior_theme text not null default 'sand'
    check (interior_theme in ('sand', 'paper', 'lilac')),
  contact_email text,
  contact_phone text,
  website_url text,
  social_handle text,
  has_offline_store boolean not null default false,
  location_address text,
  location_city text,
  location_lat double precision,
  location_lng double precision,
  items jsonb not null default '[]'::jsonb,
  category_clips text[] not null default '{}'::text[],
  status text not null default 'hold'
    check (status in ('approved', 'hold', 'removed', 'banned')),
  ai_risk_reason text,
  ai_matched_skill text,
  age_confirmed_over_12 boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_stores_user_id on public.stores(user_id);
create index if not exists idx_stores_status on public.stores(status);

drop trigger if exists trg_stores_updated_at on public.stores;
create trigger trg_stores_updated_at
  before update on public.stores
  for each row execute function public.handle_updated_at();

alter table public.stores enable row level security;

-- Public & authenticated users can browse approved stores; owners can also see their own
drop policy if exists "stores_select_approved_or_own" on public.stores;
create policy "stores_select_approved_or_own" on public.stores
  for select to anon, authenticated
  using (status = 'approved' or (select auth.uid()) = user_id);

-- Only signed-in users can create stores belonging to themselves (status set by autonomous AI)
drop policy if exists "stores_insert_own" on public.stores;
create policy "stores_insert_own" on public.stores
  for insert to authenticated
  with check ((select auth.uid()) = user_id and status in ('approved', 'hold', 'removed'));

-- Owners can update only their own stores
drop policy if exists "stores_update_own" on public.stores;
create policy "stores_update_own" on public.stores
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and status in ('approved', 'hold', 'removed'));

drop policy if exists "stores_delete_own" on public.stores;
create policy "stores_delete_own" on public.stores
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 3. reviews (visitor reviews for stores)
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  store_id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null default 'Visitor',
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 1 and 800),
  image_url text,
  status text not null default 'hold'
    check (status in ('approved', 'hold', 'removed')),
  ai_risk_reason text,
  ai_matched_skill text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reviews add column if not exists image_url text;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

create index if not exists idx_reviews_store_id on public.reviews(store_id);
create index if not exists idx_reviews_user_id on public.reviews(user_id);

drop trigger if exists trg_reviews_updated_at on public.reviews;
create trigger trg_reviews_updated_at
  before update on public.reviews
  for each row execute function public.handle_updated_at();

alter table public.reviews enable row level security;

drop policy if exists "reviews_select_approved_or_own" on public.reviews;
create policy "reviews_select_approved_or_own" on public.reviews
  for select to anon, authenticated
  using (status = 'approved' or (select auth.uid()) = user_id or public.is_admin());

drop policy if exists "reviews_insert_own" on public.reviews;
create policy "reviews_insert_own" on public.reviews
  for insert to authenticated
  with check ((select auth.uid()) = user_id and status in ('approved', 'hold', 'removed'));

drop policy if exists "reviews_update_own" on public.reviews;
create policy "reviews_update_own" on public.reviews
  for update to authenticated
  using ((select auth.uid()) = user_id or public.is_admin())
  with check (((select auth.uid()) = user_id and status in ('approved', 'hold', 'removed')) or public.is_admin());

drop policy if exists "reviews_delete_own" on public.reviews;
create policy "reviews_delete_own" on public.reviews
  for delete to authenticated
  using ((select auth.uid()) = user_id or public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. reports (user-submitted reports for stores or reviews)
-- ----------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('store', 'review')),
  target_id text not null,
  target_name text not null,
  reason text not null,
  details text default '',
  status text not null default 'open'
    check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reports_user_id on public.reports(user_id);

drop trigger if exists trg_reports_updated_at on public.reports;
create trigger trg_reports_updated_at
  before update on public.reports
  for each row execute function public.handle_updated_at();

alter table public.reports enable row level security;

drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "reports_delete_own" on public.reports;
create policy "reports_delete_own" on public.reports
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 5. user_files (private uploaded files & saved Shop Street filters)
-- ----------------------------------------------------------------------------
create table if not exists public.user_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 160),
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  file_kind text not null default 'document'
    check (file_kind in ('document', 'image', 'filter', 'export')),
  storage_path text,
  content_preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_files_user_id on public.user_files(user_id);

drop trigger if exists trg_user_files_updated_at on public.user_files;
create trigger trg_user_files_updated_at
  before update on public.user_files
  for each row execute function public.handle_updated_at();

alter table public.user_files enable row level security;

drop policy if exists "user_files_select_own" on public.user_files;
create policy "user_files_select_own" on public.user_files
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_files_insert_own" on public.user_files;
create policy "user_files_insert_own" on public.user_files
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_files_update_own" on public.user_files;
create policy "user_files_update_own" on public.user_files
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_files_delete_own" on public.user_files;
create policy "user_files_delete_own" on public.user_files
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. ai_skills (Hero Router Skill + per-category moderation skills)
-- ----------------------------------------------------------------------------
create table if not exists public.ai_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  category text not null,
  is_hero boolean not null default false,
  description text not null,
  playbook_rule text not null,
  default_action text not null default 'hold'
    check (default_action in ('approve', 'hold', 'remove', 'ask_admin')),
  keywords text[] not null default '{}'::text[],
  examples_count integer not null default 0,
  source text not null default 'core'
    check (source in ('core', 'learned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_ai_skills_updated_at on public.ai_skills;
create trigger trg_ai_skills_updated_at
  before update on public.ai_skills
  for each row execute function public.handle_updated_at();

alter table public.ai_skills enable row level security;

drop policy if exists "ai_skills_select_core_or_own" on public.ai_skills;
create policy "ai_skills_select_core_or_own" on public.ai_skills
  for select to anon, authenticated
  using (user_id is null or (select auth.uid()) = user_id);

drop policy if exists "ai_skills_insert_own" on public.ai_skills;
create policy "ai_skills_insert_own" on public.ai_skills
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_skills_update_own" on public.ai_skills;
create policy "ai_skills_update_own" on public.ai_skills
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_skills_delete_own" on public.ai_skills;
create policy "ai_skills_delete_own" on public.ai_skills
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. ai_decisions (moderation logs & pending "Ask Admin" questions)
-- ----------------------------------------------------------------------------
create table if not exists public.ai_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('store', 'review', 'question')),
  target_id text not null,
  target_name text not null,
  category text not null,
  content_snippet text,
  routed_skill_name text,
  ai_recommendation text,
  admin_question text,
  admin_decision text not null default 'pending'
    check (admin_decision in ('pending', 'approve', 'hold', 'remove', 'ban')),
  admin_note text,
  learned_skill_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_decisions_user_id on public.ai_decisions(user_id);

drop trigger if exists trg_ai_decisions_updated_at on public.ai_decisions;
create trigger trg_ai_decisions_updated_at
  before update on public.ai_decisions
  for each row execute function public.handle_updated_at();

alter table public.ai_decisions enable row level security;

drop policy if exists "ai_decisions_select_own" on public.ai_decisions;
create policy "ai_decisions_select_own" on public.ai_decisions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "ai_decisions_insert_own" on public.ai_decisions;
create policy "ai_decisions_insert_own" on public.ai_decisions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_decisions_update_own" on public.ai_decisions;
create policy "ai_decisions_update_own" on public.ai_decisions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_decisions_delete_own" on public.ai_decisions;
create policy "ai_decisions_delete_own" on public.ai_decisions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 8. Storage Policies consolidated under 'vendora-media' (see section 10 below)
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- 9. Admin Moderation RLS Policies (uses public.is_admin() from profiles.role)
-- ----------------------------------------------------------------------------
drop policy if exists "stores_admin_select" on public.stores;
create policy "stores_admin_select" on public.stores
  for select to authenticated
  using (public.is_admin());

drop policy if exists "stores_admin_update" on public.stores;
create policy "stores_admin_update" on public.stores
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "reports_admin_select" on public.reports;
create policy "reports_admin_select" on public.reports
  for select to authenticated
  using (public.is_admin());

drop policy if exists "reports_admin_update" on public.reports;
create policy "reports_admin_update" on public.reports
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "ai_decisions_admin_select" on public.ai_decisions;
create policy "ai_decisions_admin_select" on public.ai_decisions
  for select to authenticated
  using (public.is_admin());

drop policy if exists "ai_decisions_admin_update" on public.ai_decisions;
create policy "ai_decisions_admin_update" on public.ai_decisions
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 10. Public Media Storage Bucket Policies ('vendora-media')
--     (Create a public bucket named "vendora-media" under Storage)
-- ----------------------------------------------------------------------------
drop policy if exists "vendora_media_public_read" on storage.objects;
drop policy if exists "vendora_media_insert_own" on storage.objects;
drop policy if exists "vendora_media_update_own" on storage.objects;
drop policy if exists "vendora_media_delete_own" on storage.objects;

create policy "vendora_media_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'vendora-media');

create policy "vendora_media_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'vendora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "vendora_media_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'vendora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'vendora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "vendora_media_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'vendora-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );


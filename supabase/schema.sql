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

-- ----------------------------------------------------------------------------
-- 11. public_sales_stores + store_products + bargains + bargain_messages + RPC
-- ----------------------------------------------------------------------------
create table if not exists public.public_sales_stores (
  id text primary key check (char_length(id) between 1 and 128),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  store_name text not null check (char_length(store_name) between 1 and 140),
  slug text unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_public_sales_stores_owner_id on public.public_sales_stores(owner_id);
create index if not exists idx_public_sales_stores_is_active on public.public_sales_stores(is_active);

drop trigger if exists trg_public_sales_stores_updated_at on public.public_sales_stores;
create trigger trg_public_sales_stores_updated_at
  before update on public.public_sales_stores
  for each row execute function public.handle_updated_at();

alter table public.public_sales_stores enable row level security;

drop policy if exists "public_sales_stores_select_active_or_own" on public.public_sales_stores;
create policy "public_sales_stores_select_active_or_own" on public.public_sales_stores
  for select to anon, authenticated
  using (is_active = true or (select auth.uid()) = owner_id or public.is_admin());

drop policy if exists "public_sales_stores_insert_own" on public.public_sales_stores;
create policy "public_sales_stores_insert_own" on public.public_sales_stores
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "public_sales_stores_update_own" on public.public_sales_stores;
create policy "public_sales_stores_update_own" on public.public_sales_stores
  for update to authenticated
  using ((select auth.uid()) = owner_id or public.is_admin())
  with check ((select auth.uid()) = owner_id or public.is_admin());

drop policy if exists "public_sales_stores_delete_own" on public.public_sales_stores;
create policy "public_sales_stores_delete_own" on public.public_sales_stores
  for delete to authenticated
  using ((select auth.uid()) = owner_id or public.is_admin());

create table if not exists public.store_products (
  id text primary key check (char_length(id) between 1 and 128),
  store_id text not null references public.public_sales_stores(id) on delete cascade,
  seller_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  price numeric(12, 2) not null default 0 check (price >= 0),
  currency text not null default 'USD' check (char_length(currency) between 1 and 10),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_store_products_store_id on public.store_products(store_id);
create index if not exists idx_store_products_seller_id on public.store_products(seller_id);

drop trigger if exists trg_store_products_updated_at on public.store_products;
create trigger trg_store_products_updated_at
  before update on public.store_products
  for each row execute function public.handle_updated_at();

alter table public.store_products enable row level security;

drop policy if exists "store_products_select_active_or_own" on public.store_products;
create policy "store_products_select_active_or_own" on public.store_products
  for select to anon, authenticated
  using (is_active = true or (select auth.uid()) = seller_id or public.is_admin());

drop policy if exists "store_products_insert_own" on public.store_products;
create policy "store_products_insert_own" on public.store_products
  for insert to authenticated
  with check (
    (select auth.uid()) = seller_id
    and exists (
      select 1 from public.public_sales_stores ps
      where ps.id = store_id and ps.owner_id = (select auth.uid())
    )
  );

drop policy if exists "store_products_update_own" on public.store_products;
create policy "store_products_update_own" on public.store_products
  for update to authenticated
  using ((select auth.uid()) = seller_id or public.is_admin())
  with check ((select auth.uid()) = seller_id or public.is_admin());

drop policy if exists "store_products_delete_own" on public.store_products;
create policy "store_products_delete_own" on public.store_products
  for delete to authenticated
  using ((select auth.uid()) = seller_id or public.is_admin());

create table if not exists public.bargains (
  id uuid primary key default gen_random_uuid(),
  store_id text not null references public.public_sales_stores(id) on delete cascade check (char_length(store_id) between 1 and 128),
  product_id text not null references public.store_products(id) on delete cascade check (char_length(product_id) between 1 and 128),
  buyer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  original_price numeric(12, 2) not null check (original_price > 0),
  offered_price numeric(12, 2) not null check (offered_price > 0),
  currency text not null default 'USD' check (char_length(currency) between 1 and 10),
  counter_price numeric(12, 2) check (counter_price is null or counter_price > 0),
  seller_note text check (seller_note is null or char_length(seller_note) <= 400),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'countered', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bargains
  add column if not exists currency text not null default 'USD';

create index if not exists idx_bargains_buyer_id on public.bargains(buyer_id);
create index if not exists idx_bargains_seller_id on public.bargains(seller_id);
create index if not exists idx_bargains_store_id on public.bargains(store_id);
create index if not exists idx_bargains_status on public.bargains(status);

drop trigger if exists trg_bargains_updated_at on public.bargains;
create trigger trg_bargains_updated_at
  before update on public.bargains
  for each row execute function public.handle_updated_at();

create or replace function public.protect_bargain_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
begin
  if coalesce(auth.role(), '') in ('', 'service_role') then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.store_id is distinct from old.store_id
     or new.product_id is distinct from old.product_id
     or new.buyer_id is distinct from old.buyer_id
     or new.seller_id is distinct from old.seller_id
     or new.original_price is distinct from old.original_price
     or new.offered_price is distinct from old.offered_price
     or new.currency is distinct from old.currency
  then
    raise exception 'Bargain identity and original terms cannot be modified.';
  end if;

  if actor = old.seller_id then
    if old.status <> 'pending' then
      raise exception 'Only pending offers can be responded to by the seller.';
    end if;
    if new.status not in ('approved', 'rejected', 'countered') then
      raise exception 'Invalid seller response status.';
    end if;
    if new.status = 'countered' and (new.counter_price is null or new.counter_price <= 0) then
      raise exception 'A valid positive counter price is required.';
    end if;
    if new.status <> 'countered' then
      new.counter_price := null;
    end if;
    return new;
  end if;

  if actor = old.buyer_id then
    if old.status <> 'countered' then
      raise exception 'Buyers can only respond to counter offers.';
    end if;
    if new.status not in ('accepted', 'declined') then
      raise exception 'Invalid buyer response status.';
    end if;
    new.counter_price := old.counter_price;
    new.seller_note := old.seller_note;
    return new;
  end if;

  raise exception 'Only the buyer or seller can update this bargain.';
end;
$$;

drop trigger if exists trg_bargains_protect_update on public.bargains;
create trigger trg_bargains_protect_update
  before update on public.bargains
  for each row execute function public.protect_bargain_update();

alter table public.bargains enable row level security;

drop policy if exists "bargains_select_party" on public.bargains;
create policy "bargains_select_party" on public.bargains
  for select to authenticated
  using (
    (select auth.uid()) = buyer_id
    or (select auth.uid()) = seller_id
    or public.is_admin()
  );

drop policy if exists "bargains_insert_buyer" on public.bargains;
create policy "bargains_insert_buyer" on public.bargains
  for insert to authenticated
  with check (
    (select auth.uid()) = buyer_id
    and buyer_id <> seller_id
    and status = 'pending'
    and counter_price is null
    and offered_price < original_price
    and (
      exists (
        select 1
        from public.public_sales_stores ps
        where ps.id = store_id
          and ps.owner_id = seller_id
          and ps.is_active = true
      )
      or exists (
        select 1
        from public.stores s
        where s.id::text = store_id
          and s.user_id = seller_id
          and s.status = 'approved'
      )
    )
  );

drop policy if exists "bargains_update_party" on public.bargains;
create policy "bargains_update_party" on public.bargains
  for update to authenticated
  using (
    (select auth.uid()) = buyer_id
    or (select auth.uid()) = seller_id
  )
  with check (
    (select auth.uid()) = buyer_id
    or (select auth.uid()) = seller_id
  );

drop policy if exists "bargains_delete_party" on public.bargains;
create policy "bargains_delete_party" on public.bargains
  for delete to authenticated
  using (
    (select auth.uid()) = buyer_id
    or (select auth.uid()) = seller_id
    or public.is_admin()
  );

create table if not exists public.bargain_messages (
  id uuid primary key default gen_random_uuid(),
  bargain_id uuid not null references public.bargains(id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  message_type text not null default 'offer'
    check (message_type in ('offer', 'counter', 'accept', 'reject', 'decline', 'note')),
  price numeric(12, 2) check (price is null or price > 0),
  body text not null default '' check (char_length(body) <= 600),
  created_at timestamptz not null default now()
);

create index if not exists idx_bargain_messages_bargain_id on public.bargain_messages(bargain_id);
create index if not exists idx_bargain_messages_sender_id on public.bargain_messages(sender_id);

alter table public.bargain_messages enable row level security;

drop policy if exists "bargain_messages_select_party" on public.bargain_messages;
create policy "bargain_messages_select_party" on public.bargain_messages
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.bargains b
      where b.id = bargain_id
        and (b.buyer_id = (select auth.uid()) or b.seller_id = (select auth.uid()))
    )
  );

drop policy if exists "bargain_messages_insert_party" on public.bargain_messages;
create policy "bargain_messages_insert_party" on public.bargain_messages
  for insert to authenticated
  with check (
    (select auth.uid()) = sender_id
    and exists (
      select 1 from public.bargains b
      where b.id = bargain_id
        and (b.buyer_id = (select auth.uid()) or b.seller_id = (select auth.uid()))
    )
  );

create or replace function public.accept_bargain(p_bargain_id uuid)
returns public.bargains
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.bargains%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required to accept a bargain.';
  end if;

  select * into v_row
  from public.bargains
  where id = p_bargain_id
  for update;

  if not found then
    raise exception 'Bargain offer not found.';
  end if;

  if v_uid = v_row.seller_id and v_row.status = 'pending' then
    update public.bargains
    set status = 'approved',
        counter_price = null,
        updated_at = now()
    where id = p_bargain_id
    returning * into v_row;
    return v_row;
  end if;

  if v_uid = v_row.buyer_id and v_row.status = 'countered' then
    update public.bargains
    set status = 'accepted',
        updated_at = now()
    where id = p_bargain_id
    returning * into v_row;
    return v_row;
  end if;

  raise exception 'You are not permitted to accept this bargain in its current state.';
end;
$$;

revoke all on function public.accept_bargain(uuid) from public;
grant execute on function public.accept_bargain(uuid) to authenticated;

grant select on public.public_sales_stores, public.store_products to anon, authenticated;
grant insert, update, delete on public.public_sales_stores, public.store_products to authenticated;

revoke all on public.bargains, public.bargain_messages from anon;
grant select, insert, update, delete on public.bargains to authenticated;
grant select, insert on public.bargain_messages to authenticated;

-- ----------------------------------------------------------------------------
-- 12. Auto-sync public.stores -> public_sales_stores & store_products
--     (Keeps buyer RLS locked down so buyers never write to store/product tables)
-- ----------------------------------------------------------------------------
create or replace function public.sync_one_approved_store(p_store_row public.stores)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_item_id text;
  v_item_title text;
  v_item_price numeric(12, 2);
  v_item_currency text;
  v_slug text;
begin
  v_slug := trim(both '-' from lower(regexp_replace(coalesce(p_store_row.name, 'store'), '[^a-zA-Z0-9]+', '-', 'g')))
            || '-' || left(p_store_row.id::text, 8);

  insert into public.public_sales_stores (id, owner_id, store_name, slug, is_active)
  values (
    p_store_row.id::text,
    p_store_row.user_id,
    left(coalesce(nullif(trim(p_store_row.name), ''), 'ClientBucket Store'), 140),
    v_slug,
    (p_store_row.status = 'approved')
  )
  on conflict (id) do update
    set store_name = excluded.store_name,
        owner_id   = excluded.owner_id,
        is_active  = excluded.is_active,
        updated_at = now();

  if jsonb_typeof(coalesce(p_store_row.items, '[]'::jsonb)) = 'array' then
    for v_item in select value from jsonb_array_elements(coalesce(p_store_row.items, '[]'::jsonb))
    loop
      v_item_id := left(coalesce(nullif(trim(v_item->>'id'), ''), ''), 128);
      if v_item_id = '' then
        continue;
      end if;

      v_item_title := left(coalesce(nullif(trim(v_item->>'name'), ''), 'Item'), 160);
      v_item_currency := left(coalesce(nullif(trim(v_item->>'currency'), ''), 'USD'), 10);
      begin
        v_item_price := greatest(0, round(coalesce((v_item->>'price')::numeric, 0), 2));
      exception when others then
        v_item_price := 0;
      end;

      insert into public.store_products (id, store_id, seller_id, title, price, currency, is_active)
      values (
        v_item_id,
        p_store_row.id::text,
        p_store_row.user_id,
        v_item_title,
        v_item_price,
        v_item_currency,
        (p_store_row.status = 'approved')
      )
      on conflict (id) do update
        set title      = excluded.title,
            price      = excluded.price,
            currency   = excluded.currency,
            is_active  = excluded.is_active,
            updated_at = now();
    end loop;
  end if;
end;
$$;

create or replace function public.trg_sync_store_to_sales_catalog()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.sync_one_approved_store(new);
  return new;
end;
$$;

drop trigger if exists trg_stores_sync_sales_catalog on public.stores;
create trigger trg_stores_sync_sales_catalog
  after insert or update on public.stores
  for each row execute function public.trg_sync_store_to_sales_catalog();

-- Safe RPC callable by authenticated buyers if a legacy store hasn't synced yet.
-- Always reads authoritative owner_id and product prices from public.stores.
create or replace function public.sync_approved_store_for_bargain(p_store_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store public.stores%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_store
  from public.stores
  where id::text = p_store_id
    and status = 'approved'
  limit 1;

  if not found then
    return false;
  end if;

  perform public.sync_one_approved_store(v_store);
  return true;
end;
$$;

revoke all on function public.sync_approved_store_for_bargain(text) from public;
grant execute on function public.sync_approved_store_for_bargain(text) to authenticated;

-- One-time backfill for all existing stores already in public.stores
do $$
declare
  v_store public.stores%rowtype;
begin
  for v_store in select * from public.stores loop
    perform public.sync_one_approved_store(v_store);
  end loop;
end;
$$;


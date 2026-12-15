-- Oblivion Alchemy IRL — initial schema
-- Run with: node scripts/seed.mjs   (or paste into the Supabase SQL editor)

-- ─────────────────────────────────────────────────────────────
-- plants: read-only reference data seeded from data/plants.json
-- ─────────────────────────────────────────────────────────────
create table if not exists public.plants (
  slug                  text primary key,
  name                  text not null,
  effects               text[] not null default '{}',
  weight                numeric,
  value                 numeric,
  description           text not null default '',
  uesp_url              text not null,
  icon_path             text not null,
  real_common_name      text not null,
  real_scientific_name  text not null,
  wikipedia_url         text not null,
  real_image_path       text not null,
  created_at            timestamptz not null default now()
);

alter table public.plants enable row level security;

drop policy if exists "Plants are publicly readable" on public.plants;
create policy "Plants are publicly readable"
  on public.plants for select
  to anon, authenticated
  using (true);

revoke all on table public.plants from anon, authenticated;
grant select on table public.plants to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- favorites: one row per (user, plant); users only touch their own
-- ─────────────────────────────────────────────────────────────
create table if not exists public.favorites (
  user_id     uuid not null references auth.users (id) on delete cascade,
  plant_slug  text not null references public.plants (slug) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, plant_slug)
);

create index if not exists favorites_user_created_idx
  on public.favorites (user_id, created_at desc);

alter table public.favorites enable row level security;

drop policy if exists "Users read their own favorites" on public.favorites;
create policy "Users read their own favorites"
  on public.favorites for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users insert their own favorites" on public.favorites;
create policy "Users insert their own favorites"
  on public.favorites for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users delete their own favorites" on public.favorites;
create policy "Users delete their own favorites"
  on public.favorites for delete
  to authenticated
  using (auth.uid() = user_id);

-- No UPDATE policy: favorites are immutable (insert / delete only).
revoke all on table public.favorites from anon, authenticated;
grant select, insert, delete on table public.favorites to authenticated;

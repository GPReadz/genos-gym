-- Geno's Gym: database setup.
-- Uses the same Supabase project as Geno's Library; every table starts with gym_ so nothing clashes.
-- Paste this whole file into Supabase → SQL Editor → New query, then click Run.
-- It is safe to run more than once.

-- Everything a person saves: exercises, routines and workouts (kind says which).
create table if not exists public.gym_items (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  kind       text not null check (kind in ('exercise', 'routine', 'workout')),
  item_id    text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);

-- Each person's settings: units, weekly goal, rest timer, widget code.
create table if not exists public.gym_settings (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Only the signed-in person can read or change their own rows.
alter table public.gym_items    enable row level security;
alter table public.gym_settings enable row level security;

drop policy if exists "own gym items"    on public.gym_items;
drop policy if exists "own gym settings" on public.gym_settings;

create policy "own gym items"    on public.gym_items    for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own gym settings" on public.gym_settings for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.gym_items, public.gym_settings to authenticated;

-- iPhone widget: a small summary (this week, streak, today's plan) the widget reads with a private code.
create table if not exists public.gym_widget (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  secret     text not null unique,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.gym_widget enable row level security;
drop policy if exists "own gym widget" on public.gym_widget;
create policy "own gym widget" on public.gym_widget for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.gym_widget to authenticated;

-- The widget calls this with its code and gets back only that summary.
create or replace function public.get_gym_widget(p_secret text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select data from public.gym_widget
  where secret = p_secret and length(p_secret) >= 32
$$;

revoke all on function public.get_gym_widget(text) from public;
grant execute on function public.get_gym_widget(text) to anon, authenticated;

-- ============================================================
-- ARTES STUDIO — commission tracking schema
-- Paste this whole file into the Supabase SQL Editor and run it.
-- ============================================================

-- Status values a commission can move through
create type commission_status as enum (
  'received',
  'in_progress',
  'awaiting_approval',
  'complete',
  'on_hold'
);

-- The main table. One row per brief/commission.
create table commissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,

  -- contact (mirrors the brief form)
  client_name text not null,
  studio_name text,
  client_email text not null,
  client_phone text not null,
  vat_number text,

  -- the piece
  piece_type text,
  metal text,
  ring_size text,
  center_stone text,
  accent_stones text,

  -- the brief
  description text not null,
  notes text,
  deadline date,

  -- tracking
  status commission_status not null default 'received',
  admin_notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep updated_at current on every change
create function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger commissions_set_updated_at
before update on commissions
for each row execute function set_updated_at();

-- ============================================================
-- Row Level Security
-- ============================================================
alter table commissions enable row level security;

-- Clients can see and create only their own commissions
create policy "clients read own commissions"
on commissions for select
using (auth.uid() = user_id);

create policy "clients insert own commissions"
on commissions for insert
with check (auth.uid() = user_id);

-- ============================================================
-- Admin access
-- Replace the email below with your real login email, then run
-- just this last section (or the whole file again is fine too).
-- ============================================================
create policy "admin reads everything"
on commissions for select
using (
  auth.jwt() ->> 'email' = 'you@yourstudio.com'
);

create policy "admin updates everything"
on commissions for update
using (
  auth.jwt() ->> 'email' = 'you@yourstudio.com'
);

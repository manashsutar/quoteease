-- QuoteEase (Markanda Interiors) - initial schema
-- Run this first in Supabase > SQL Editor, then run ../seed.sql.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- enums
create type user_role      as enum ('owner', 'father', 'sales');
create type client_tier    as enum ('family', 'family_friend', 'friend', 'standard');
create type project_status as enum ('enquiry', 'estimate_sent', 'approved', 'in_progress', 'handover', 'closed');
create type estimate_status as enum ('draft', 'sent', 'approved', 'rejected', 'superseded');
create type discount_mode  as enum ('flat', 'percent');

-- ---------------------------------------------------------------- people
create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null,
  role       user_role not null default 'sales',
  created_at timestamptz not null default now()
);

-- helper: role of the signed-in user (null if not a QuoteEase user)
create or replace function current_role_name() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid())
$$;

create or replace function is_manager() returns boolean   -- owner or father
language sql stable security definer set search_path = public as $$
  select coalesce(current_role_name() in ('owner', 'father'), false)
$$;

-- ---------------------------------------------------------------- clients & projects
create table clients (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text,
  email      text,
  address    text,
  tier       client_tier not null default 'standard',
  notes      text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table projects (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references clients(id) on delete restrict,
  name         text not null,
  site_address text,
  status       project_status not null default 'enquiry',
  created_by   uuid references profiles(id),
  created_at   timestamptz not null default now()
);
create index on projects (client_id);

-- ---------------------------------------------------------------- rate card
create table plywoods (
  id             uuid primary key default gen_random_uuid(),
  slug           text unique not null,
  name           text not null,
  warranty_years int,
  sort           int not null default 0
);

create table rate_cards (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  effective_from date not null,
  active         boolean not null default false,
  created_at     timestamptz not null default now()
);

-- item_type: cabinet, loft, puja_regular, puja_designed, tv_regular, tv_designed
-- laminate:  regular, acrylic
create table rates (
  rate_card_id uuid not null references rate_cards(id) on delete cascade,
  plywood_id   uuid not null references plywoods(id),
  item_type    text not null,
  laminate     text not null check (laminate in ('regular', 'acrylic')),
  rate         int  not null check (rate >= 0),
  primary key (rate_card_id, plywood_id, item_type, laminate)
);

create table discount_tiers (
  tier  client_tier primary key,
  mode  discount_mode not null default 'flat',
  value numeric not null default 0 check (value >= 0)
);

-- ---------------------------------------------------------------- estimates
create table estimates (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references projects(id) on delete cascade,
  number          text unique not null,            -- e.g. MI/EST/20261201-01
  status          estimate_status not null default 'draft',
  current_version int not null default 1,
  rate_card_id    uuid references rate_cards(id),
  created_by      uuid references profiles(id),
  created_at      timestamptz not null default now()
);
create index on estimates (project_id);

-- every save creates a new version; `data` holds lines, discount, terms, schedule
create table estimate_versions (
  id          uuid primary key default gen_random_uuid(),
  estimate_id uuid not null references estimates(id) on delete cascade,
  version     int  not null,
  data        jsonb not null,
  total       int  not null,
  note        text,                                 -- why this version was made
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  unique (estimate_id, version)
);

create table change_log (
  id         bigint generated always as identity primary key,
  project_id uuid references projects(id) on delete cascade,
  entity     text not null,                         -- 'estimate', 'rate', 'client' ...
  entity_id  uuid,
  action     text not null,
  detail     jsonb,
  actor      uuid references profiles(id),
  at         timestamptz not null default now()
);
create index on change_log (project_id, at desc);

-- ---------------------------------------------------------------- row level security
alter table profiles          enable row level security;
alter table clients           enable row level security;
alter table projects          enable row level security;
alter table plywoods          enable row level security;
alter table rate_cards        enable row level security;
alter table rates             enable row level security;
alter table discount_tiers    enable row level security;
alter table estimates         enable row level security;
alter table estimate_versions enable row level security;
alter table change_log        enable row level security;

-- profiles: everyone signed in sees the team; only the owner changes roles
create policy profiles_read  on profiles for select using (is_member());
create policy profiles_owner on profiles for all
  using (current_role_name() = 'owner') with check (current_role_name() = 'owner');

-- clients, projects, estimates: all three users work with them
create policy clients_all  on clients  for all using (is_member()) with check (is_member());
create policy projects_all on projects for all using (is_member()) with check (is_member());
create policy est_all      on estimates for all using (is_member()) with check (is_member());
create policy estv_all     on estimate_versions for all using (is_member()) with check (is_member());

-- rate card: everyone reads; only owner and father change it
create policy plywoods_read on plywoods for select using (is_member());
create policy plywoods_edit on plywoods for all using (is_manager()) with check (is_manager());
create policy rc_read   on rate_cards for select using (is_member());
create policy rc_edit   on rate_cards for all using (is_manager()) with check (is_manager());
create policy rates_read on rates for select using (is_member());
create policy rates_edit on rates for all using (is_manager()) with check (is_manager());
create policy tiers_read on discount_tiers for select using (is_member());
create policy tiers_edit on discount_tiers for all using (is_manager()) with check (is_manager());

-- change log: everyone can add and read; nobody edits or deletes
create policy log_read   on change_log for select using (is_member());
create policy log_insert on change_log for insert with check (is_member() and actor = auth.uid());

-- ---------------------------------------------------------------- first user becomes the owner
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when (select count(*) from profiles) = 0 then 'owner'::user_role else 'sales'::user_role end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

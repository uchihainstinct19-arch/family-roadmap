create table family (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  name text not null default '',
  name_is_auto boolean not null default true,
  pending_partner_name text not null default '',
  description text not null default '',
  starting_year int not null check (starting_year between 1950 and 2150),
  listed_in_gallery boolean not null default true,
  created_by text references "user"(id) on delete set null,
  created_name text not null default '',
  other_start_of text references "user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index family_gallery on family (created_at desc, id desc) where listed_in_gallery;

create table family_member (
  family_id uuid not null references family(id) on delete cascade,
  user_id text not null unique references "user"(id) on delete cascade,
  role text not null check (role in ('wife','husband')),
  name text not null check (length(btrim(name)) between 1 and 30),
  joined_at timestamptz not null default now(),
  primary key (family_id, role)
);

create table family_value (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references family(id) on delete cascade,
  owner_user_id text references "user"(id) on delete cascade,
  preset_key text,
  name text not null,
  note text not null default '',
  quadrant text check (quadrant in ('do','plan','share','later')),
  position int not null default 0,
  check (family_id is not null or owner_user_id is not null)
);

create table family_vision (
  family_id uuid primary key references family(id) on delete cascade,
  title text not null default '',
  statement text not null default '',
  horizon_year int,
  value_ids uuid[] not null default '{}'
);

create table mission (
  id uuid primary key default gen_random_uuid(),
  owner_user_id text not null references "user"(id) on delete cascade,
  family_id uuid references family(id) on delete cascade,
  shared boolean not null default false,
  title text not null default '',
  description text not null default '',
  category text not null default 'family',
  start_year int not null,
  years int not null default 3 check (years between 0 and 80),
  classification text not null default 'want' check (classification in ('must','want','can')),
  value_must int not null default 5 check (value_must between 0 and 10),
  value_want int not null default 7 check (value_want between 0 and 10),
  value_can int not null default 5 check (value_can between 0 and 10),
  importance int not null default 3 check (importance between 1 and 5),
  expected_outcome text not null default '',
  priority_column text not null default 'want' check (priority_column in ('must','want','could','later')),
  position int not null default 0,
  planned boolean not null default false,
  status text not null default 'planned' check (status in ('planned','active','done','paused')),
  depends_on uuid references mission(id) on delete set null,
  submitted_at timestamptz,
  moved_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);
create table mission_value (
  mission_id uuid references mission(id) on delete cascade,
  family_value_id uuid references family_value(id) on delete cascade,
  primary key (mission_id, family_value_id)
);
create table mission_milestone (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references mission(id) on delete cascade,
  title text not null default '',
  years_after_start int not null default 0 check (years_after_start between 0 and 80),
  done boolean not null default false
);
create table roadmap_version (
  family_id uuid references family(id) on delete cascade,
  number int not null,
  published_by text references "user"(id) on delete set null,
  published_at timestamptz not null default now(),
  confirmed_by_wife boolean not null,
  confirmed_by_husband boolean not null,
  snapshot jsonb not null,
  primary key (family_id, number)
);

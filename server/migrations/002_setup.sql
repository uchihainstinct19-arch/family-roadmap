-- The invited role is not stored: it is always the one nobody holds.
create table invitation (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references family(id) on delete cascade,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending','accepted','declined','revoked')),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create unique index one_live_invitation on invitation (family_id) where status = 'pending';

create table notification (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user"(id) on delete cascade,
  family_id uuid not null references family(id) on delete cascade,
  type text not null,
  params jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notification_newest on notification (user_id, created_at desc);

-- A note without a mission belongs to the vision.
create table note (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references family(id) on delete cascade,
  mission_id uuid references mission(id) on delete cascade,
  author_id text references "user"(id) on delete set null,
  author_name text not null,
  author_role text not null check (author_role in ('wife','husband')),
  text text not null,
  created_at timestamptz not null default now()
);
create index note_of_family on note (family_id, created_at);

alter table family_vision
  add skipped boolean not null default false,
  add agreed_by_wife boolean not null default false,
  add agreed_by_husband boolean not null default false,
  add image bytea,
  add image_type text,
  add image_version int not null default 0;

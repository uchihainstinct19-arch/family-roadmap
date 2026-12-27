-- Steps 04 to 07: the review both partners do together, their confirmations, and what changed lately.
alter table family
  add review_state text not null default 'before' check (review_state in ('before','open','finished','skipped')),
  add confirmed_by_wife boolean not null default false,
  add confirmed_by_husband boolean not null default false,
  -- Whether the plan differs from the version published last.
  add plan_changed boolean not null default true;
update family f set review_state = 'finished', plan_changed = false where exists (select 1 from roadmap_version v where v.family_id = f.id);

create table activity (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references family(id) on delete cascade,
  actor_name text not null,
  actor_role text not null check (actor_role in ('wife','husband')),
  type text not null,
  params jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_newest on activity (family_id, created_at desc);

-- The month of a year, where someone knows it.
alter table mission add start_month smallint check (start_month between 1 and 12);
alter table mission_milestone add month smallint check (month between 1 and 12);

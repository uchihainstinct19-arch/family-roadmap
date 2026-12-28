-- How often the site is used, without who. `visitor` is a hash made with a key that is gone the next day.
create table insight (
  day date not null,
  kind text not null check (kind in ('visit','open','copy')),
  visitor text not null,
  -- The public id of a family or an example, for opens and copies.
  family text not null default '',
  -- The host a visitor came from. Empty when the browser does not say.
  source text not null default '',
  hour timestamptz not null default date_trunc('hour', now()),
  primary key (day, kind, visitor, family)
);
create table insight_key (day date primary key, key text not null);

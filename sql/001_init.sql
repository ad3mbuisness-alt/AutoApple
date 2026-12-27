create table if not exists runs (
  id uuid primary key default gen_random_uuid(),
  postulation_id text not null,
  msisdn text not null,
  operator text,
  status text not null default 'queued',
  reason text,
  attempts int not null default 0,
  shot_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists runs_active_msisdn
  on runs (msisdn) where status in ('queued', 'running', 'added');

create table if not exists run_events (
  id bigserial primary key,
  run_id uuid references runs(id) on delete cascade,
  step text not null,
  created_at timestamptz not null default now()
);
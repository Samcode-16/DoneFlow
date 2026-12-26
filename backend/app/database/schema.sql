create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'pending' check (status in ('pending','completed')),
  due_date date,
  created_at timestamptz default now()
);
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz default now()
);
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  conversation_id uuid not null references conversations on delete cascade,
  role text not null,
  content text not null,
  created_at timestamptz default now()
);
create table if not exists action_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tool text not null,
  input jsonb not null default '{}',
  result text,
  status text not null check (status in ('planned','awaiting_approval','approved','running','completed','failed','rejected')),
  created_at timestamptz default now()
);
create table if not exists approvals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  action_id uuid not null unique references action_runs on delete cascade,
  decision text not null check (decision in ('approved','rejected')),
  created_at timestamptz default now()
);
create table if not exists email_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  gmail_id text not null,
  recipient text not null,
  subject text not null,
  body text not null,
  status text not null default 'draft' check (status in ('draft','sending','sent','failed','uncertain','rejected')),
  created_at timestamptz default now()
);
create table if not exists calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  google_id text,
  title text,
  starts_at timestamptz
);
create table if not exists preferences (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}'
);
create table if not exists integrations (
  user_id uuid primary key references auth.users on delete cascade,
  encrypted_token text not null
);

create index if not exists idx_tasks_user_status on tasks (user_id, status);
create index if not exists idx_action_runs_user_created on action_runs (user_id, created_at desc);
create index if not exists idx_email_drafts_user_created on email_drafts (user_id, created_at desc);

do $$ declare t text; begin
  foreach t in array array['tasks','conversations','messages','action_runs','approvals','email_drafts','calendar_events','preferences'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists own_rows on %I', t);
    execute format('create policy own_rows on %I using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
alter table integrations enable row level security; -- no policy: backend service key only

-- Automatic API grants are off, so grant explicitly. Row security still limits rows.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on tasks, conversations, messages, action_runs,
  approvals, email_drafts, calendar_events, preferences to authenticated;
grant select, insert, update, delete on integrations to service_role;

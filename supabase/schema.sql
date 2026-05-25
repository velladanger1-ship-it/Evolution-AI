-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Projects table
create table projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null default 'Untitled Project',
  description text,
  files jsonb not null default '[]',
  deployed_url text,
  deployment_status text default 'draft',
  version integer default 1,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Project version history
create table project_versions (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references projects(id) on delete cascade,
  version integer not null,
  files jsonb not null,
  message text,
  created_at timestamptz default now()
);

-- API usage tracking
create table api_usage (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  model text,
  tokens_used integer,
  prompt_tokens integer,
  completion_tokens integer,
  created_at timestamptz default now()
);

-- RLS policies
alter table projects enable row level security;
alter table project_versions enable row level security;
alter table api_usage enable row level security;

create policy "Users own their projects" on projects
  for all using (auth.uid() = user_id);

create policy "Users own their versions" on project_versions
  for all using (project_id in (select id from projects where user_id = auth.uid()));

create policy "Users see their usage" on api_usage
  for all using (auth.uid() = user_id);

-- Storage bucket for deployments
insert into storage.buckets (id, name, public)
values ('deployments', 'deployments', true);

create policy "Public access" on storage.objects
  for select using (bucket_id = 'deployments');

create policy "Users upload" on storage.objects
  for insert with check (bucket_id = 'deployments' and auth.role() = 'authenticated');

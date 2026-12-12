-- AI Lead Assistant schema. Run once in Supabase → SQL Editor.
-- Safe to re-run: drops and recreates functions, keeps tables if they exist.

create extension if not exists vector;

-- Knowledge base chunks -------------------------------------------------------
create table if not exists public.documents (
  id bigserial primary key,
  source text not null,
  chunk_index int not null,
  content text not null,
  embedding vector(1536) not null
);

create index if not exists documents_embedding_idx
  on public.documents using hnsw (embedding vector_cosine_ops);

-- Leads -----------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  session_id uuid not null,
  source text not null check (source in ('chat', 'voice')),
  vapi_call_id text,
  name text,
  contact text,
  service text,
  urgency text check (urgency in ('emergency', 'soon', 'flexible')),
  preferred_time text,
  summary text,
  consent boolean not null,
  score int check (score between 0 and 100),
  label text check (label in ('hot', 'warm', 'cold')),
  reason text,
  followup_draft text,
  transcript jsonb not null default '[]'::jsonb,
  unique (session_id, source)
);

create index if not exists leads_created_at_idx on public.leads (created_at desc);

-- Daily usage caps ------------------------------------------------------------
create table if not exists public.usage_daily (
  day date primary key,
  chat_messages int not null default 0,
  voice_calls int not null default 0
);

-- RLS: enabled, no policies → anon/authenticated cannot read or write.
-- The server uses the service-role key, which bypasses RLS.
alter table public.documents enable row level security;
alter table public.leads enable row level security;
alter table public.usage_daily enable row level security;

-- Vector search ---------------------------------------------------------------
drop function if exists public.match_documents(vector, int, float);
create function public.match_documents(
  query_embedding vector(1536),
  match_count int,
  min_similarity float
)
returns table (id bigint, source text, content text, similarity float)
language sql stable
as $$
  select d.id, d.source, d.content, 1 - (d.embedding <=> query_embedding) as similarity
  from public.documents d
  where 1 - (d.embedding <=> query_embedding) >= min_similarity
  order by d.embedding <=> query_embedding
  limit match_count;
$$;

-- Atomic daily counter: increments today's (UTC) counter only if below max_count.
drop function if exists public.increment_usage(text, int);
create function public.increment_usage(kind text, max_count int)
returns boolean
language plpgsql
as $$
declare
  today date := (now() at time zone 'utc')::date;
  updated int;
begin
  if kind not in ('chat', 'voice') then
    raise exception 'invalid kind %', kind;
  end if;

  insert into public.usage_daily (day) values (today) on conflict (day) do nothing;

  if kind = 'chat' then
    update public.usage_daily set chat_messages = chat_messages + 1
      where day = today and chat_messages < max_count;
  else
    update public.usage_daily set voice_calls = voice_calls + 1
      where day = today and voice_calls < max_count;
  end if;

  get diagnostics updated = row_count;
  return updated = 1;
end;
$$;

-- Only the service role may call these functions.
revoke execute on function public.match_documents(vector, int, float) from public, anon, authenticated;
revoke execute on function public.increment_usage(text, int) from public, anon, authenticated;

-- Server privileges (service_role). Newer Supabase projects don't grant these by default.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.documents, public.leads, public.usage_daily to service_role;
grant usage, select on sequence public.documents_id_seq to service_role;
grant execute on function public.match_documents(vector, int, float) to service_role;
grant execute on function public.increment_usage(text, int) to service_role;

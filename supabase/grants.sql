-- Privileges for the server (service_role). Newer Supabase projects don't grant these by default.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.documents, public.leads, public.usage_daily to service_role;
grant usage, select on sequence public.documents_id_seq to service_role;
grant execute on function public.match_documents(vector, int, float) to service_role;
grant execute on function public.increment_usage(text, int) to service_role;

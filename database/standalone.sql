-- Only used in the app's private PostgreSQL cluster. The handover schema
-- references Supabase Auth. There are no Supabase users in the local demo.
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;

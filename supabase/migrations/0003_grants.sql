-- Newer Supabase projects no longer expose tables created in the SQL editor to
-- the Data API automatically. Grant table access to logged-in users explicitly;
-- Row Level Security still restricts every row to its owner.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

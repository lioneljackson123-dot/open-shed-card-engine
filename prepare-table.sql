-- Run once in the dedicated classroom project. Anyone using its publishable
-- key can read this table's fictional questions. Only the owner imports rows.
-- CREATE TABLE deliberately stops on an existing table; the transaction then
-- rolls back without changing that table, its data, grants, or policies.
begin;
create table public.session6_questions (
  id text primary key check (length(trim(id)) between 1 and 80),
  question text not null check (length(trim(question)) between 1 and 300),
  answer text not null check (length(trim(answer)) between 1 and 800)
);
alter table public.session6_questions enable row level security;
revoke all privileges on table public.session6_questions from public, anon, authenticated;
grant select on table public.session6_questions to anon, authenticated;
create policy "Read the fictional classroom questions"
  on public.session6_questions for select to anon, authenticated using (true);
notify pgrst, 'reload schema';
commit;

-- Run only against the confirmed classroom table. These values match questions.csv.
-- Repeating the upload preserves existing rows, including a previously edited answer.
with added as (
  insert into public.session6_questions (id, question, answer)
  values
    ('stationery', 'Where can I find stationery?', 'In the supply cupboard.'),
    ('badge', 'Where do I collect my badge?', 'At reception.')
  on conflict (id) do nothing
  returning id
)
select count(*)::integer as rows_added
from added;

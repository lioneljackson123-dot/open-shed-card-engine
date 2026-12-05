-- Change the one sample answer. Preserve any other answer a learner already wrote.
update public.session6_questions
set answer = 'At the front desk.'
where id = 'stationery'
  and question = 'Where can I find stationery?'
  and answer = 'In the supply cupboard.'
returning id, answer;

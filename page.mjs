const search = document.querySelector('#query');
const clearButton = document.querySelector('#clear');
const refresh = document.querySelector('#refresh');
const records = document.querySelector('#records');
const status = document.querySelector('#status');
const heading = document.querySelector('#results-title');
let rows;
let revision = 0;

function showQuestions() {
  const word = search.value.trim().toLowerCase();
  clearButton.hidden = !search.value;
  heading.textContent = word ? 'Search results' : 'All questions';
  if (!rows) return;
  records.replaceChildren();
  const filtered = rows.filter(row => row.question.toLowerCase().includes(word) || row.answer.toLowerCase().includes(word));
  for (const row of filtered) {
    const card = document.createElement('article');
    const wrapper = document.createElement('div');
    const question = document.createElement('h3');
    const answer = document.createElement('p');
    question.textContent = row.question;
    answer.textContent = row.answer;
    wrapper.append(question, answer);
    card.append(wrapper);
    records.append(card);
  }
  if (!rows.length) {
    status.textContent = 'The table is empty. Run the upload prompt in Codex, then select Refresh questions.';
  } else if (!filtered.length) {
    status.textContent = 'No matching answer. Ask your team.';
  } else {
    status.textContent = filtered.length + ' of ' + rows.length + ' questions shown.';
  }
}

async function loadQuestions() {
  const current = ++revision;
  rows = undefined;
  records.replaceChildren();
  status.textContent = 'Reading the classroom table…';
  try {
    const response = await fetch('/api/questions', { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw Error(data.message || 'The classroom table could not be read.');
    if (current !== revision) return;
    rows = data;
    showQuestions();
  } catch (error) {
    if (current === revision) status.textContent = error.message;
  }
}

search.addEventListener('input', showQuestions);
refresh.addEventListener('click', loadQuestions);
clearButton.addEventListener('click', () => {
  search.value = '';
  showQuestions();
  search.focus();
});
loadQuestions();

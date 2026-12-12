const form = document.querySelector('#chatbot-form');
const result = document.querySelector('#chatbot-result');
const ask = form.querySelector('button');

function line(message) {
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  result.append(paragraph);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  ask.disabled = true;
  result.textContent = 'Checking…';
  try {
    const response = await fetch('/api/chatbot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await response.json();
    result.replaceChildren();
    line(data.answer);
    if (data.source) line('Source: ' + data.source);
    line('Mode: ' + data.mode);
    line((data.mode === 'local-model' ? 'Requested model: ' : 'OPENAI_MODEL: ') + (data.selectedModel ?? 'not configured'));
    line('Reported model: ' + (data.reportedModel ?? 'none'));
    line('Local trace: ' + data.trace.id);
    for (const { step, outcome } of data.trace.steps) line(step + ' · ' + outcome);
  } catch {
    result.textContent = 'The chatbot is temporarily unavailable. Please try again.';
  } finally {
    ask.disabled = false;
  }
});

import { requireEvidenceFile } from './evidence-files.mjs';

const selectedSession = new URLSearchParams(location.search).get('session') === '8' ? '8' : '7';
document.querySelector(selectedSession === '8' ? '#evidence' : '#chat').hidden = false;
const localPractice = location.pathname.startsWith('/practice/');
const courseLink = document.querySelector('#course-link');
if (localPractice) {
  document.querySelector('#chatbot-link').hidden = false;
  document.querySelector('#local-review-link').hidden = false;
  courseLink.href = '/';
  courseLink.textContent = 'First-day questions';
  document.querySelector('#data-mode').textContent = 'Live Session 6 Supabase questions';
} else {
  courseLink.href = '/course/open-shed?session=' + selectedSession;
}
document.querySelector('[data-session="' + selectedSession + '"]').setAttribute('aria-current', 'page');

const question = document.querySelector('#question');
const chatResult = document.querySelector('#chat-result');
const evidenceResult = document.querySelector('#evidence-result');

const titles = {
  answer: 'Answer',
  draft: 'Draft for human review',
  needs_review: 'Needs review',
  unknown: 'No matching question',
  unsupported: 'Question outside this practice',
  write_denied: 'Change stopped',
  unavailable: 'Practice database unavailable',
  model_unavailable: 'Optional model unavailable',
};
const stepNames = {
  app_chat: 'Chat run',
  app_evidence: 'Evidence run',
  route_question: 'Choose a path',
  interpret_question: 'Check what the question means',
  check_evidence: 'Compare sources',
  read_question: 'Read the question',
  reply: 'Return the result',
};

function append(parent, tag, content = '') {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

function render(result, container, locations) {
  container.replaceChildren();
  container.dataset.kind = result.kind;
  append(container, 'h3', titles[result.kind] ?? 'Practice result');
  if (result.question) append(container, 'p', result.question).className = 'result-note';
  append(container, 'p', result.answer);
  if (result.evidenceMode) {
    const mode = result.evidenceMode === 'replay'
      ? 'Saved fictional example'
      : 'Facts you entered after checking the sources';
    append(container, 'p', mode).className = 'result-note';
  }
  if (result.observations?.length) {
    const sources = append(container, 'ul');
    for (const [index, observation] of result.observations.entries()) {
      append(sources, 'li', [
        locations?.[index] ?? observation.source,
        observation.id ?? 'Topic ID unknown',
        observation.answer ?? 'Answer hidden or missing',
      ].join(' · '));
    }
  }
  if (result.source) {
    append(container, 'p', 'Source · ' + result.source).className = 'result-note';
  }
  if (result.draft) {
    const { id, from, to } = result.draft;
    append(container, 'p', 'Proposed update · ' + id + ' · ' + from + ' → ' + to);
    if (localPractice && locations && result.kind === 'draft') {
      const button = append(container, 'button', 'Send draft to local review');
      button.type = 'button';
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          const response = await fetch('/api/practice-review', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              operation: 'propose', action: 'update_stationery_answer', target: id,
              from, answer: to, evidence: locations,
            }),
          });
          if (!response.ok) throw Error('The local review could not receive the draft.');
          const handoff = await response.json();
          if (!handoff.proposal) throw Error('Review could not open this draft (' + handoff.reason + '). Check the saved local record.');
          location.assign('./review.html?proposal=' + encodeURIComponent(handoff.proposal.id));
        } catch (error) {
          append(container, 'p', error.message);
          button.disabled = false;
        }
      });
    }
  }
  if (result.trace?.steps?.length) {
    const trace = append(container, 'details');
    append(trace, 'summary', 'Trace this run');
    append(trace, 'p', 'Local Langfuse SDK trace for this browser run.').className = 'result-note';
    if (result.trace.id) append(trace, 'code', result.trace.id);
    const steps = append(trace, 'ol');
    for (const step of result.trace.steps) {
      const outcome = step.outcome?.replaceAll('_', ' ');
      const milliseconds = Number.isFinite(step.milliseconds) ? step.milliseconds + ' ms' : '';
      append(steps, 'li', [stepNames[step.name] ?? step.name, outcome, milliseconds].filter(Boolean).join(' · '));
    }
  }
}

let runtime;
const latest = new WeakMap();

async function readClassroomQuestions() {
  try {
    const response = await fetch('/api/questions', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error();
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error();
    return rows;
  } catch {
    throw new Error('The classroom questions could not be read. Check the Session 6 app connection and try again.');
  }
}

async function run(kind, input, container, evidenceFiles) {
  const request = Symbol();
  latest.set(container, request);
  container.replaceChildren();
  container.removeAttribute('data-kind');
  append(container, 'p', 'Checking…');
  try {
    if (evidenceFiles) {
      await requireEvidenceFile(evidenceFiles.document, 'pdf');
      await requireEvidenceFile(evidenceFiles.image, 'png');
    }
    runtime ??= import('./runtime.mjs');
    const { runChat, runEvidence } = await runtime;
    const readQuestions = localPractice ? readClassroomQuestions : undefined;
    const result = kind === 'chat' ? await runChat(input, readQuestions) : await runEvidence(input, readQuestions);
    if (latest.get(container) === request) render(result, container, evidenceFiles?.locations);
  } catch (error) {
    if (latest.get(container) !== request) return;
    container.replaceChildren();
    append(container, 'h3', 'Could not finish this run');
    append(container, 'p', error instanceof TypeError
      ? 'Reload the practice page and try again.'
      : error.message || 'Try the practice case again.');
  }
}

document.querySelector('#chat-form').addEventListener('submit', (event) => {
  event.preventDefault();
  void run('chat', question.value, chatResult);
});
for (const button of document.querySelectorAll('[data-question]')) {
  button.addEventListener('click', () => {
    question.value = button.dataset.question;
    void run('chat', question.value, chatResult);
  });
}
for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => void run('evidence', button.dataset.example, evidenceResult));
}
document.querySelector('#evidence-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  void run('evidence', {
    document: {
      id: form.get('doc-id')?.trim() || null,
      answer: form.get('doc-answer')?.trim() || null,
    },
    image: {
      id: form.get('image-id')?.trim() || null,
      answer: form.get('image-answer')?.trim() || null,
    },
    confirmed: form.has('confirmed'),
  }, evidenceResult, {
    document: form.get('doc-file'),
    image: form.get('image-file'),
    locations: [
      form.get('doc-file').name + ' · ' + form.get('doc-location').trim(),
      form.get('image-file').name + ' · ' + form.get('image-location').trim(),
    ],
  });
});

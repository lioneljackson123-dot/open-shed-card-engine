const endpoint = '/api/practice-review';
const record = document.querySelector('#record');
const feedback = document.querySelector('#decision');
const proposals = document.querySelector('#proposals');
const code = document.querySelector('#reviewer-code');

function showRecord(result) {
  record.textContent = `Saved answer: ${result.record.answer} · Version ${result.record.version} · Writes ${result.writes}`;
}

async function request(payload, proposalId) {
  const options = payload ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Reviewer-Code': code.value },
    body: JSON.stringify(payload),
  } : {};
  const url = proposalId ? endpoint + '?proposal=' + encodeURIComponent(proposalId) : endpoint;
  const response = await fetch(url, options);
  if (!response.ok) throw Error(await response.text());
  const result = await response.json();
  showRecord(result);
  return result;
}

function showError(error) {
  feedback.textContent = error.message;
}

function showProposal(proposal) {
  const card = document.createElement('article');
  const details = document.createElement('p');
  details.textContent = `Proposal ${proposal.id} · ${proposal.action} · ${proposal.target} · “${proposal.from}” → “${proposal.to}” · Expires ${new Date(proposal.expiresAt).toLocaleString()}`;
  card.append(details);
  if (proposal.evidence) {
    const sources = document.createElement('ul');
    for (const source of proposal.evidence) {
      const item = document.createElement('li');
      item.textContent = source;
      sources.append(item);
    }
    card.append(sources);
  }
  for (const decision of ['approve', 'decline']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = decision === 'approve' ? 'Approve' : 'Decline';
    button.addEventListener('click', async () => {
      try {
        const { decisionRecord } = await request({ operation: 'decide', id: proposal.id, decision });
        feedback.textContent = JSON.stringify(decisionRecord);
      } catch (error) {
        showError(error);
      }
    });
    card.append(button);
  }
  proposals.prepend(card);
}

document.querySelector('#propose').addEventListener('click', async () => {
  try {
    const result = await request({
      operation: 'propose', action: 'update_stationery_answer', target: 'stationery', answer: 'At the front desk.',
    });
    if (result.proposal) showProposal(result.proposal);
    else feedback.textContent = result.reason;
  } catch (error) {
    showError(error);
  }
});

const proposalId = new URLSearchParams(location.search).get('proposal');
void request(undefined, proposalId).then(result => {
  if (result.proposal) showProposal(result.proposal);
  else if (proposalId) feedback.textContent = 'This local proposal is unavailable. Return to the evidence preview and prepare it again.';
}).catch(showError);

import { randomUUID } from 'node:crypto';

const action = 'update_stationery_answer';
const target = 'stationery';
const proposedAnswer = 'At the front desk.';

export function createPracticeReview({ now = Date.now, ttlMs = 300_000 } = {}) {
  const record = { id: target, answer: 'In the supply cupboard.', version: 1 };
  const proposals = new Map();
  let writes = 0;
  const snapshot = () => ({ record: { ...record }, writes });

  function propose(input) {
    if (input.action !== action || input.target !== target || input.answer !== proposedAnswer) {
      return { reason: 'unsupported_action_or_target', ...snapshot() };
    }
    if ('evidence' in input) {
      if (input.from !== record.answer) return { reason: 'stale_evidence_draft', ...snapshot() };
      if (!Array.isArray(input.evidence) || input.evidence.length !== 2 ||
          input.evidence.some(source => typeof source !== 'string' || !source.trim() || source.length > 400)) {
        return { reason: 'invalid_evidence_references', ...snapshot() };
      }
    }
    const proposal = {
      id: randomUUID(), action, target, from: record.answer, to: proposedAnswer,
      version: record.version, expiresAt: now() + ttlMs, status: 'pending',
    };
    if (proposal.from === proposal.to) return { reason: 'already_current', ...snapshot() };
    if (input.evidence) proposal.evidence = [...input.evidence];
    proposals.set(proposal.id, proposal);
    return { proposal: { ...proposal }, ...snapshot() };
  }

  function decide(input, reviewer) {
    const { id, decision } = input;
    const finish = (reason) => ({
      decisionRecord: { proposalId: id, action, decision, reason },
      ...snapshot(),
    });
    if (!reviewer) return finish('reviewer_required');
    if (Object.keys(input).length !== 2 || !['approve', 'decline'].includes(decision)) {
      return finish('invalid_decision');
    }
    const proposal = proposals.get(id);
    if (!proposal) return finish('unknown_proposal');
    if (proposal.status === 'applied') return finish('already_applied');
    if (proposal.status === 'declined') return finish('already_declined');
    if (now() >= proposal.expiresAt) return finish('expired');
    if (decision === 'decline') {
      proposal.status = 'declined';
      return finish('declined');
    }
    if (proposal.target !== target || proposal.action !== action || proposal.to !== proposedAnswer) {
      return finish('unsupported_action_or_target');
    }
    if (record.version !== proposal.version || record.answer !== proposal.from) return finish('stale');

    // This local store checks and applies the decision synchronously in one process.
    record.answer = proposal.to;
    record.version += 1;
    writes += 1;
    proposal.status = 'applied';
    return finish('applied');
  }

  function getProposal(id) {
    const proposal = proposals.get(id);
    return { proposal: proposal ? structuredClone(proposal) : null, ...snapshot() };
  }

  return { snapshot, propose, decide, getProposal };
}

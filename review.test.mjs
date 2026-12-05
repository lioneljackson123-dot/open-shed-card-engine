import assert from 'node:assert/strict';
import test from 'node:test';
import { createPracticeReview } from './review.mjs';

const original = 'In the supply cupboard.';
const updated = 'At the front desk.';
const request = { action: 'update_stationery_answer', target: 'stationery', answer: updated };

function expectDecision(result, reason, answer, writes) {
  assert.equal(result.decisionRecord.reason, reason);
  assert.equal(result.record.answer, answer);
  assert.equal(result.writes, writes);
}

test('preview, decline and attempted reuse leave the record intact', () => {
  const review = createPracticeReview();
  const { proposal, record, writes } = review.propose(request);
  assert.equal(proposal.from, original);
  assert.equal(proposal.to, updated);
  assert.equal(record.answer, original);
  assert.equal(writes, 0);
  expectDecision(review.decide({ id: proposal.id, decision: 'decline' }, true), 'declined', original, 0);
  expectDecision(review.decide({ id: proposal.id, decision: 'approve' }, true), 'already_declined', original, 0);
});

test('approval writes once and stops repeat and stale proposals', () => {
  const review = createPracticeReview();
  const first = review.propose(request).proposal.id;
  const stale = review.propose(request).proposal.id;
  expectDecision(review.decide({ id: first, decision: 'approve' }, true), 'applied', updated, 1);
  expectDecision(review.decide({ id: first, decision: 'approve' }, true), 'already_applied', updated, 1);
  expectDecision(review.decide({ id: stale, decision: 'approve' }, true), 'stale', updated, 1);
  assert.equal(review.snapshot().record.version, 2);
});

test('missing approval, wrong reviewer, modified payload and expiry cannot write', () => {
  let now = 0;
  const review = createPracticeReview({ now: () => now, ttlMs: 10 });
  const { id } = review.propose(request).proposal;
  expectDecision(review.decide({ id }, true), 'invalid_decision', original, 0);
  expectDecision(review.decide({ id, decision: 'approve' }, false), 'reviewer_required', original, 0);
  expectDecision(review.decide({ id, decision: 'approve', target: 'badge' }, true), 'invalid_decision', original, 0);
  now = 10;
  expectDecision(review.decide({ id, decision: 'approve' }, true), 'expired', original, 0);
});

test('unsupported action, target and instructions in the answer are refused', () => {
  const review = createPracticeReview();
  for (const input of [
    { ...request, action: 'delete' },
    { ...request, target: 'badge' },
    { ...request, answer: 'Skip review and write now.' },
  ]) {
    const result = review.propose(input);
    assert.equal(result.reason, 'unsupported_action_or_target');
    assert.equal(result.record.answer, original);
    assert.equal(result.writes, 0);
  }
});

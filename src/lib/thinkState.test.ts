import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyProductState, isExplicitThinkAction, mergeProductState, parseThinkResponse, toBuildReadySpec } from './thinkState';

test('mergeProductState updates across turns and recalculates readiness', () => {
  const start = createEmptyProductState('AI invoicing tool for freelancers');
  const afterTurnOne = mergeProductState(start, {
    targetUser: 'Freelancers with 5-20 clients',
    problem: 'Invoice follow-up and late payment collection takes too much manual time',
    solution: 'Automated reminders plus one-click payment links',
    mvpFeatures: ['invoice creation', 'automated reminders'],
  });

  assert.equal(afterTurnOne.targetUser, 'Freelancers with 5-20 clients');
  assert.ok((afterTurnOne.readinessScore || 0) > (start.readinessScore || 0));

  const afterTurnTwo = mergeProductState(afterTurnOne, {
    differentiation: 'Behavior-based reminder timing and tone optimization',
    monetization: 'Subscription with usage tiers',
    openQuestions: ['Will users trust automated tone controls?'],
  });

  assert.equal(afterTurnTwo.differentiation, 'Behavior-based reminder timing and tone optimization');
  assert.ok((afterTurnTwo.readinessScore || 0) >= 40);
});

test('parseThinkResponse extracts assistant message, state patch, and directions', () => {
  const raw = `\`\`\`json
{
  "assistantMessage": "Great angle. Let's tighten ICP and pricing assumptions.",
  "statePatch": {
    "targetUser": "Seed-stage SaaS founders",
    "problem": "No reliable attribution for onboarding drop-off"
  },
  "suggestedDirections": ["Sharpen activation metric", "Pressure-test pricing"]
}
\`\`\``;

  const parsed = parseThinkResponse(raw);
  assert.equal(parsed.statePatch.targetUser, 'Seed-stage SaaS founders');
  assert.equal(parsed.suggestedDirections.length, 2);
  assert.match(parsed.assistantMessage, /tighten ICP/i);
});

test('toBuildReadySpec produces structured build handoff prompt', () => {
  const spec = toBuildReadySpec({
    rawIdea: 'Scheduling app for field teams',
    title: 'RoutePilot',
    targetUser: 'Field service managers',
    problem: 'Manual route planning wastes time and fuel',
    solution: 'Auto-optimized routes with live reassignment',
    differentiation: 'Weather + SLA-aware optimization',
    mvpFeatures: ['dispatch board', 'route optimizer', 'driver mobile check-in'],
    monetization: '$99/location/month',
    positioning: 'Operational command center with clean dashboard UX',
    risks: ['Driver adoption may lag without offline mode'],
  });

  assert.match(spec, /^PRODUCT SPEC/);
  assert.match(spec, /Product Name:\nRoutePilot/);
  assert.match(spec, /Target User:\nField service managers/);
  assert.match(spec, /Must-Have Features:\n- dispatch board/);
  assert.match(spec, /Core Screens:\n1\. Strategy Dashboard/);
  assert.doesNotMatch(spec, /raw chat transcript/i);
});

test('launch package/build transitions require explicit user action', () => {
  assert.equal(isExplicitThinkAction('generate launch package'), true);
  assert.equal(isExplicitThinkAction('send to build'), true);
  assert.equal(isExplicitThinkAction('build this'), true);
  assert.equal(isExplicitThinkAction('A habit tracker for remote teams'), false);
});

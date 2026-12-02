import assert from 'node:assert/strict';
import test from 'node:test';
import { investmentOutcomes, nextInvestmentOutcome } from '../public/investment-outcomes.js';

for (const company of ['a', 'b']) {
  test(`Company ${company.toUpperCase()} cycles through six outcomes before repeating`, () => {
    let seen = [];
    for (let turn = 0; turn < 6; turn++) {
      const next = nextInvestmentOutcome(company, seen, () => .5);
      assert.ok(!seen.includes(next.index));
      assert.equal(typeof investmentOutcomes[company][next.index], 'string');
      seen = next.seen;
    }
    assert.equal(seen.length, 6);
    const next = nextInvestmentOutcome(company, seen, () => .5);
    assert.notEqual(next.index, seen.at(-1));
    assert.deepEqual(next.seen, [next.index]);
  });
}

test('old or duplicated saved outcomes leave the next draw usable', () => {
  const next = nextInvestmentOutcome('a', [0, 0, 99, -1, null], () => 0);
  assert.equal(next.index, 1);
  assert.deepEqual(next.seen, [0, 1]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { marketSurprises, pickSurprise, nextSurpriseRound } from '../public/market-surprises.js';

test('each fictional company has five distinct stories and replay excludes the previous story', () => {
  const titles = Object.values(marketSurprises).flat().map(event => event.title);
  assert.equal(new Set(titles).size, 10);
  for (const choice of ['a', 'b']) {
    assert.equal(marketSurprises[choice].length, 5);
    assert.equal(pickSurprise(choice, null, () => 0.999), 4);
    for (let previous = 0; previous < 5; previous++) {
      const results = Array.from({length: 4}, (_, slot) => pickSurprise(choice, previous, () => slot / 4));
      assert.equal(new Set(results).size, 4);
      assert.ok(!results.includes(previous));
    }
  }
});

test('a randomized round plays all ten stories before repeating any', () => {
  let round = [];
  for (let i = 0; i < 10; i++) round = nextSurpriseRound(round, () => 0.999);
  assert.equal(new Set(round.map(event => event.choice + event.index)).size, 10);
  const restarted = nextSurpriseRound(round, () => 0);
  assert.equal(restarted.length, 1);
  assert.notDeepEqual(restarted[0], round.at(-1));
});

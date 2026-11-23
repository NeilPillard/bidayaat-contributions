import assert from 'node:assert/strict';
import test from 'node:test';
import { comparisonChange, createMarketChart } from '../public/market-chart.js';

test('the preview normalizes every company and keeps its series selectable', () => {
  const markup = createMarketChart([
    { name: 'Dune Materials', chart: [20, 10, 40] },
    { name: 'Harbor Bank', chart: [40, 60] },
    { name: 'Sail & Co', chart: [5, 6, 7] },
  ]);
  const encodedData = markup.match(/data-chart-data='([^']+)'/)[1];
  const data = JSON.parse(encodedData.replaceAll('&quot;', '"').replaceAll('&amp;', '&'));

  assert.equal(data.days, 3);
  assert.deepEqual(data.series.map(company => company.values), [
    [100, 50, 200],
    [100, 125, 150],
    [100, 120, 140],
  ]);
  assert.equal((markup.match(/aria-pressed="true"/g) || []).length, 3);
  assert.match(markup, /Sail &amp; Co/);
  assert.match(markup, /type="range" min="1" max="3"/);
});

test('a comparison uses the selected starting value and supports rewinding', () => {
  assert.equal(comparisonChange(125, 100), 0.25);
  assert.equal(comparisonChange(100, 125), -0.2);
  assert.equal(comparisonChange(30, 0), null);
});

test('an invalid series is omitted and high price multiples stay readable', () => {
  const markup = createMarketChart([
    {name: 'Invalid series', chart: [0, 20]},
    {name: 'Valid series', chart: [1, 999999]},
  ]);
  assert.doesNotMatch(markup, /Invalid series|Infinity|NaN/);
  assert.match(markup, /Valid series/);
  assert.ok(markup.length < 10000);
});

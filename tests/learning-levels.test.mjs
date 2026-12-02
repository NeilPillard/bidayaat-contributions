import assert from 'node:assert/strict';
import test from 'node:test';
import {learningLevels,clampLevel,difficultyFor,learningLevelLabel} from '../public/learning-levels.js';
import {curriculumCases} from '../public/curriculum.js';
import {historicalStockData} from '../public/historical-stock-data.js';
import {renderStockLessonChart} from '../public/stock-lesson-chart.js';
test('ten distinct levels map to valid backend categories and disjoint case sets',()=>{
 assert.equal(learningLevels.length,10);assert.equal(clampLevel(0),1);assert.equal(clampLevel(11),10);
 const slugs=new Set();
 for(let n=1;n<=10;n++){
  const cases=curriculumCases.filter(c=>c.learningLevel===n);assert.equal(cases.length,15);
  assert.equal(difficultyFor(n),n<=3?'beginner':n<=6?'intermediate':'advanced');
  assert.match(learningLevelLabel(n),new RegExp(`Level ${n} ·`));
  for(const c of cases){assert.ok(!slugs.has(c.slug));slugs.add(c.slug);assert.equal(c.difficulty,difficultyFor(n));}
 }
 assert.equal(slugs.size,150);
});
test('real historical charts contain dated OHLCV with consistent candle ranges',()=>{
 for(const symbol of ['AAPL','NFLX','NVDA']){
  const bars=historicalStockData[symbol];assert.ok(bars.length>=15);
  for(const [i,b]of bars.entries()){assert.ok(b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close));assert.ok(b.volume>0);if(i)assert.ok(b.date>bars[i-1].date);}
  const html=renderStockLessonChart(symbol);assert.match(html,/Real market history/);assert.match(html,/Twelve Data/);assert.match(html,/adjusted historical/);assert.doesNotMatch(html,/NaN|undefined/);
 }
 assert.ok(curriculumCases.filter(c=>c.content.stockSymbol).length>=8);
});

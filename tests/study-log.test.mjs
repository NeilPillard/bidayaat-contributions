import test from 'node:test';
import assert from 'node:assert/strict';
import {studyLog} from '../public/study-log.js';
import {breakdown} from '../public/portfolio-guide.js';
import {challengeResult} from '../public/landing-market.js';
test('study records separate students, keep first responses and count distinct cases',()=>{
 const m=new Map(),storage={getItem:key=>m.get(key),setItem:(k,v)=>m.set(k,v)};
 const cases=[{slug:'a',topic:'Risk'}];
 const log=studyLog('test',storage,1);
 log.toggle('a');log.record('a',false);log.record('a',true);
 const current=studyLog('test',storage,100).report(cases);
 assert.equal(current.saved.length,1);assert.equal(current.review.length,0);
 const later=studyLog('test',storage,86400001);
 assert.equal(later.report(cases).review.length,1);
 later.record('a',true);
 assert.equal(studyLog('test',storage,3*86400000).report(cases).review.length,0);
 assert.equal(studyLog('test',storage,4*86400000+1).report(cases).review.length,1);
 assert.deepEqual(current.topics.get('Risk'),{right:0,total:1});assert.equal(current.week,1);
 assert.equal(studyLog('other',storage).saved('a'),false);
 assert.equal(studyLog('test',storage,9*86400000).report(cases).week,0);
});
test('portfolio weights include cash and distinguish unrealised losses',()=>{
 const p=breakdown({companies:[{symbol:'A',price:100}],holdings:{A:{quantity:3,cost:345}},cash:700,realized:10});
 assert.equal(p.open,-45);assert.equal(p.realized,10);assert.equal(p.total,1000);
 assert.deepEqual(p.weights.map(w=>w.pct),[30,70]);
});
test('each investment result has one next step',()=>{
 for(const id of ['a','b'])for(let day=1;day<=20;day++){
  const result=challengeResult(id,day);
  assert.equal(result.match(/<button/g).length,1);
  assert.match(result,/continue-onboarding/);
  assert.doesNotMatch(result,/What happened|What can you learn/);
 }
});

import {reflection} from '../lib/scenario.mjs';
import {resultsCSV} from '../public/results-csv.js';
test('cash, single positions and a token second sector have distinct learning feedback',()=>{
 const m={index:10500,companies:['A','B'].map(symbol=>({symbol,sector:symbol,price:100}))};
 const p={startingCash:10000,cash:10000,holdings:{}};
 assert.equal(reflection(m,p).effectiveSectors,0);
 p.cash=0;p.holdings.A={quantity:100,cost:10000};
 assert.equal(reflection(m,p).worst,null);
 assert.ok(Math.abs(reflection(m,p).benchmarkPct-5)<.001);
 p.holdings.A.quantity=99;p.holdings.B={quantity:1,cost:100};
 assert.equal(reflection(m,p).concentration,99);
 assert.ok(reflection(m,p).effectiveSectors<1.1);
 p.holdings.A.quantity=p.holdings.B.quantity=50;
 assert.equal(reflection(m,p).effectiveSectors,2);
});
test('CSV quotes text, neutralizes spreadsheet formulas and converts minor units to QAR',()=>{
 const text=resultsCSV([{id:'id',mode:'market',finishedAt:1,rows:[{name:' =SUM(1,2)"',score:10025,returnPct:-3}]}]);
 assert.ok(text.includes("' =SUM(1,2)"+'"""'));
 assert.ok(text.includes('"100.25","-3"'));
});
